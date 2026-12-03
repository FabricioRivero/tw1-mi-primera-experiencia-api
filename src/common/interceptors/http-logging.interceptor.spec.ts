import { EventEmitter } from 'node:events';
import {
  BadRequestException,
  type CallHandler,
  type ExecutionContext,
  Logger,
} from '@nestjs/common';
import { lastValueFrom, of, throwError } from 'rxjs';
import {
  enmascararDatosSensibles,
  esRutaDeAutenticacion,
  HttpLoggingInterceptor,
  registrarPeticionesNoInterceptadas,
} from './http-logging.interceptor.js';

function crearContexto(
  request: Record<string, unknown>,
  response: EventEmitter & { statusCode: number },
): ExecutionContext {
  return {
    getType: () => 'http',
    switchToHttp: () => ({
      getRequest: () => request,
      getResponse: () => response,
    }),
  } as unknown as ExecutionContext;
}

function crearRespuesta(statusCode: number) {
  return Object.assign(new EventEmitter(), { statusCode });
}

describe('HttpLoggingInterceptor', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('registra método, URL, estado, duración y usuario al terminar la respuesta', async () => {
    const log = vi.spyOn(Logger.prototype, 'log').mockImplementation(() => {});
    const response = crearRespuesta(200);
    const request = {
      method: 'GET',
      originalUrl: '/api/v1/auth/me',
      headers: { authorization: 'Bearer secreto.jwt.valor' },
      user: { sub: 7, email: 'persona@ejemplo.com', rol: 'CANDIDATO' },
    };
    const handler: CallHandler = { handle: () => of({ ok: true }) };

    await lastValueFrom(
      new HttpLoggingInterceptor().intercept(
        crearContexto(request, response),
        handler,
      ),
    );
    response.emit('finish');

    expect(log).toHaveBeenCalledTimes(1);
    const mensaje = String(log.mock.calls[0]?.[0]);
    expect(mensaje).toMatch(
      /^\[\d{4}-\d{2}-\d{2}T.+Z\] GET \/api\/v1\/auth\/me 200 \d+\.\dms usuario=7 rol=CANDIDATO$/,
    );
    expect(mensaje).not.toContain('secreto');
  });

  it('registra errores 4xx como warn con el cuerpo enmascarado', async () => {
    const warn = vi
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => {});
    const response = crearRespuesta(400);
    const request = {
      method: 'POST',
      originalUrl: '/api/v1/admin/administradores',
      headers: {},
      body: { correo: 'a@b.com', password: 'Clave-super-secreta' },
    };
    const handler: CallHandler = {
      handle: () => throwError(() => new BadRequestException('Dato inválido')),
    };

    await expect(
      lastValueFrom(
        new HttpLoggingInterceptor().intercept(
          crearContexto(request, response),
          handler,
        ),
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    response.emit('finish');

    const mensaje = String(warn.mock.calls[0]?.[0]);
    expect(mensaje).toContain('POST /api/v1/admin/administradores 400');
    expect(mensaje).toContain('motivo="Dato inválido"');
    expect(mensaje).toContain('"password":"[OCULTO]"');
    expect(mensaje).not.toContain('Clave-super-secreta');
  });

  it('no registra el cuerpo de las rutas de autenticación', async () => {
    const warn = vi
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => {});
    const response = crearRespuesta(401);
    const request = {
      method: 'POST',
      originalUrl: '/api/v1/auth/login',
      headers: {},
      body: { correo: 'persona@ejemplo.com', password: 'Clave-incorrecta' },
    };
    const handler: CallHandler = { handle: () => of(undefined) };

    await lastValueFrom(
      new HttpLoggingInterceptor().intercept(
        crearContexto(request, response),
        handler,
      ),
    );
    response.emit('finish');

    const mensaje = String(warn.mock.calls[0]?.[0]);
    expect(mensaje).toContain('POST /api/v1/auth/login 401');
    expect(mensaje).not.toContain('cuerpo=');
    expect(mensaje).not.toContain('persona@ejemplo.com');
  });
});

describe('registrarPeticionesNoInterceptadas', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('registra las peticiones rechazadas por un guard antes del interceptor', () => {
    const warn = vi
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => {});
    const response = crearRespuesta(401);
    const request = {
      method: 'GET',
      originalUrl: '/api/v1/postulaciones/me',
      headers: { authorization: 'Bearer token.invalido' },
    };
    const next = vi.fn();

    registrarPeticionesNoInterceptadas(
      request as never,
      response as never,
      next,
    );
    response.emit('finish');

    expect(next).toHaveBeenCalledTimes(1);
    const mensaje = String(warn.mock.calls[0]?.[0]);
    expect(mensaje).toContain('GET /api/v1/postulaciones/me 401');
    expect(mensaje).toContain('rechazada antes de llegar al controlador');
    expect(mensaje).not.toContain('token.invalido');
  });

  it('no duplica el registro cuando la petición pasó por el interceptor', async () => {
    const log = vi.spyOn(Logger.prototype, 'log').mockImplementation(() => {});
    const response = crearRespuesta(200);
    const request = { method: 'GET', originalUrl: '/api/v1', headers: {} };

    registrarPeticionesNoInterceptadas(
      request as never,
      response as never,
      vi.fn(),
    );
    await lastValueFrom(
      new HttpLoggingInterceptor().intercept(crearContexto(request, response), {
        handle: () => of('ok'),
      }),
    );
    response.emit('finish');

    expect(log).toHaveBeenCalledTimes(1);
  });
});

describe('enmascararDatosSensibles', () => {
  it('oculta password y contrasena en cualquier nivel', () => {
    expect(
      enmascararDatosSensibles({
        nombre: 'Ana',
        contrasena: 'x',
        datos: [{ password: 'y', valor: 1 }],
      }),
    ).toEqual({
      nombre: 'Ana',
      contrasena: '[OCULTO]',
      datos: [{ password: '[OCULTO]', valor: 1 }],
    });
  });
});

describe('esRutaDeAutenticacion', () => {
  it('detecta solo las rutas bajo /auth', () => {
    expect(esRutaDeAutenticacion('/api/v1/auth/login')).toBe(true);
    expect(esRutaDeAutenticacion('/api/v1/auth/registro/candidato?x=1')).toBe(
      true,
    );
    expect(esRutaDeAutenticacion('/api/v1/ofertas?q=auth')).toBe(false);
  });
});
