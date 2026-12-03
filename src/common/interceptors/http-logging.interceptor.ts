import {
  CallHandler,
  ExecutionContext,
  HttpException,
  Injectable,
  Logger,
  NestInterceptor,
} from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import { Observable, tap } from 'rxjs';
import type { UsuarioAutenticado } from '../../auth/interfaces/usuario-autenticado.interface.js';

type RequestConUsuario = Request & { user?: UsuarioAutenticado };

const VALOR_OCULTO = '[OCULTO]';
const LONGITUD_MAXIMA_CUERPO = 1000;
const PROFUNDIDAD_MAXIMA = 5;
/** Claves cuyo valor nunca debe aparecer en los logs. */
const CLAVES_SENSIBLES =
  /pass(word)?|contrase(n|ñ)a|token|authorization|secret/i;

interface SeguimientoPeticion {
  inicio: number;
  fecha: string;
  interceptada: boolean;
}

const seguimientoPorPeticion = new WeakMap<Request, SeguimientoPeticion>();
const logger = new Logger('HTTP');

function iniciarSeguimiento(request: Request): SeguimientoPeticion {
  let seguimiento = seguimientoPorPeticion.get(request);
  if (!seguimiento) {
    seguimiento = {
      inicio: performance.now(),
      fecha: new Date().toISOString(),
      interceptada: false,
    };
    seguimientoPorPeticion.set(request, seguimiento);
  }
  return seguimiento;
}

/**
 * Registra cada petición HTTP que llega a un controlador: fecha/hora, método,
 * URL, código de estado, duración y, si existe, el usuario autenticado.
 *
 * Nunca registra el header Authorization ni el cuerpo de las rutas de
 * autenticación. En el resto de rutas, el cuerpo solo se incluye cuando la
 * respuesta es un error y con los campos sensibles enmascarados.
 *
 * No modifica la respuesta ni las excepciones: solo las observa. Como todo
 * interceptor de NestJS se ejecuta después de los guards; las peticiones que
 * un guard rechaza las registra {@link registrarPeticionesNoInterceptadas}.
 */
@Injectable()
export class HttpLoggingInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== 'http') return next.handle();

    const http = context.switchToHttp();
    const request = http.getRequest<RequestConUsuario>();
    const response = http.getResponse<Response>();
    const seguimiento = iniciarSeguimiento(request);
    seguimiento.interceptada = true;
    let errorCapturado: unknown;

    response.once('finish', () => {
      registrarPeticion(request, response.statusCode, seguimiento, () =>
        describirError(errorCapturado),
      );
    });

    return next.handle().pipe(
      tap({
        error: (error: unknown) => {
          errorCapturado = error;
          if (error instanceof Error && !(error instanceof HttpException)) {
            pilasPorPeticion.set(request, error.stack);
          }
        },
      }),
    );
  }
}

const pilasPorPeticion = new WeakMap<Request, string | undefined>();

/**
 * Middleware complementario: registra las peticiones que terminan sin pasar por
 * el interceptor (rechazadas por JwtAuthGuard o PermissionsGuard, o rutas
 * inexistentes). No altera la petición ni la respuesta.
 */
export function registrarPeticionesNoInterceptadas(
  request: Request,
  response: Response,
  next: NextFunction,
): void {
  const seguimiento = iniciarSeguimiento(request);
  response.once('finish', () => {
    if (seguimiento.interceptada) return;
    registrarPeticion(
      request,
      response.statusCode,
      seguimiento,
      () =>
        'rechazada antes de llegar al controlador (guard o ruta inexistente)',
    );
  });
  next();
}

function registrarPeticion(
  request: RequestConUsuario,
  status: number,
  seguimiento: SeguimientoPeticion,
  motivo: () => string,
): void {
  const url = request.originalUrl ?? request.url;
  const duracionMs = performance.now() - seguimiento.inicio;
  const usuario = request.user
    ? `usuario=${request.user.sub} rol=${request.user.rol}`
    : 'usuario=anónimo';
  const resumen = `[${seguimiento.fecha}] ${request.method} ${url} ${status} ${duracionMs.toFixed(1)}ms ${usuario}`;

  if (status < 400) {
    logger.log(resumen);
    return;
  }

  const detalle = [resumen, `motivo=${motivo()}`];
  const cuerpo = esRutaDeAutenticacion(url)
    ? undefined
    : serializarCuerpo(request.body);
  if (cuerpo) detalle.push(`cuerpo=${cuerpo}`);

  if (status >= 500) {
    logger.error(detalle.join(' '), pilasPorPeticion.get(request));
  } else {
    logger.warn(detalle.join(' '));
  }
}

export function esRutaDeAutenticacion(url: string): boolean {
  const ruta = url.split('?')[0] ?? '';
  return /\/auth(\/|$)/i.test(ruta);
}

export function enmascararDatosSensibles(
  valor: unknown,
  profundidad = 0,
): unknown {
  if (valor === null || typeof valor !== 'object') return valor;
  if (profundidad >= PROFUNDIDAD_MAXIMA) return '[…]';
  if (Array.isArray(valor)) {
    return valor.map((item) => enmascararDatosSensibles(item, profundidad + 1));
  }
  return Object.fromEntries(
    Object.entries(valor as Record<string, unknown>).map(([clave, v]) => [
      clave,
      CLAVES_SENSIBLES.test(clave)
        ? VALOR_OCULTO
        : enmascararDatosSensibles(v, profundidad + 1),
    ]),
  );
}

function serializarCuerpo(cuerpo: unknown): string | undefined {
  if (
    cuerpo === undefined ||
    cuerpo === null ||
    (typeof cuerpo === 'object' && Object.keys(cuerpo).length === 0)
  ) {
    return undefined;
  }
  const texto = JSON.stringify(enmascararDatosSensibles(cuerpo));
  return texto.length > LONGITUD_MAXIMA_CUERPO
    ? `${texto.slice(0, LONGITUD_MAXIMA_CUERPO)}…`
    : texto;
}

function describirError(error: unknown): string {
  if (error instanceof HttpException) {
    const respuesta = error.getResponse();
    const mensaje =
      typeof respuesta === 'object' &&
      respuesta !== null &&
      'message' in respuesta
        ? (respuesta as { message: unknown }).message
        : respuesta;
    return JSON.stringify(mensaje);
  }
  if (error instanceof Error) return `${error.name}: ${error.message}`;
  return 'sin detalle';
}
