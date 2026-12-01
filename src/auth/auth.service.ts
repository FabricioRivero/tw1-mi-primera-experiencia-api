import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
  InternalServerErrorException,
  UnauthorizedException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../database/prisma.service.js';
import type { UsuarioAutenticado } from './interfaces/usuario-autenticado.interface.js';
import { LoginDto } from './dto/login.dto.js';
import { RegistrarCandidatoDto } from './dto/registrar-candidato.dto.js';
import { RegistrarOrganizacionDto } from './dto/registrar-organizacion.dto.js';
import { PasswordService } from './password.service.js';
import { AuthRateLimitService } from './auth-rate-limit.service.js';
import { DOCUMENTOS_REQUERIDOS_ORGANIZACION } from '../organizaciones/documentos-requeridos.constants.js';

const MAX_INTENTOS_LOGIN = 5;
const VENTANA_INTENTOS_MS = 15 * 60 * 1000;

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly passwords: PasswordService,
    private readonly jwt: JwtService,
    private readonly authRateLimit: AuthRateLimitService,
  ) {}

  async registrarCandidato(dto: RegistrarCandidatoDto, ip: string) {
    await this.authRateLimit.consumir('REGISTRO', ip);
    const email = dto.correo.trim().toLowerCase();
    const rolId = await this.obtenerRolId('CANDIDATO');
    const passwordHash = await this.passwords.hash(dto.password);

    try {
      const user = await this.prisma.usuario.create({
        data: {
          email,
          passwordHash,
          rolId,
          candidato: {
            create: {
              nombres: dto.nombres.trim(),
              apellidos: dto.apellidos.trim(),
              telefono: dto.telefono?.trim(),
            },
          },
        },
        select: {
          publicId: true,
          email: true,
          estadoCuenta: true,
          rol: { select: { nombre: true } },
        },
      });

      return {
        id: user.publicId,
        correo: user.email,
        rol: user.rol?.nombre,
        estadoCuenta: user.estadoCuenta,
      };
    } catch (error: unknown) {
      this.lanzarConflictoCorreo(error);
      throw error;
    }
  }

  async registrarOrganizacion(dto: RegistrarOrganizacionDto, ip: string) {
    await this.authRateLimit.consumir('REGISTRO', ip);
    const email = dto.correo.trim().toLowerCase();
    const rolId = await this.obtenerRolId('ORGANIZACION');
    const passwordHash = await this.passwords.hash(dto.password);

    try {
      const user = await this.prisma.$transaction(async (transaction) => {
        const created = await transaction.usuario.create({
          data: {
            email,
            passwordHash,
            rolId,
            organizacion: {
              create: {
                razonSocial: dto.razonSocial.trim(),
                tipoOrganizacionId: dto.tipoOrganizacionId,
                rubroId: dto.rubroId,
                nit: dto.nit.trim(),
                correoInstitucional: dto.correoInstitucional
                  .trim()
                  .toLowerCase(),
                telefono: dto.telefono.trim(),
                ciudadId: dto.ciudadId,
                representante: dto.representante.trim(),
                estadoVerificacion: 'PENDIENTE_DE_VERIFICACION',
              },
            },
          },
          select: {
            publicId: true,
            email: true,
            estadoCuenta: true,
            organizacion: {
              select: { id: true, estadoVerificacion: true },
            },
            rol: { select: { nombre: true } },
          },
        });
        const organization = created.organizacion;
        if (!organization) {
          throw new InternalServerErrorException(
            'No se pudo crear el perfil de organización.',
          );
        }
        const documents = dto.documentos;
        const documentTypeIds = new Set(
          documents.map((document) => document.tipoDocumentoId),
        );
        if (documentTypeIds.size !== documents.length) {
          throw new BadRequestException(
            'Solo se permite un documento por tipo.',
          );
        }
        if (
          DOCUMENTOS_REQUERIDOS_ORGANIZACION.some(
            ({ tipoDocumentoId }) => !documentTypeIds.has(tipoDocumentoId),
          )
        ) {
          throw new BadRequestException(
            'Debes incluir un documento de cada tipo requerido: registro legal, representación legal y constancia del NIT.',
          );
        }
        const validTypes = await transaction.catalogo.findMany({
          where: {
            id: { in: documents.map((document) => document.tipoDocumentoId) },
            tipo: 'TIPO_DOCUMENTO',
            activo: true,
          },
          select: { id: true },
        });
        if (
          validTypes.length !==
          new Set(documents.map((document) => document.tipoDocumentoId)).size
        ) {
          throw new BadRequestException(
            'Uno o más tipos de documento no existen o están inactivos.',
          );
        }
        const createdDocuments: { id: string }[] = [];
        for (const document of documents) {
          const createdDocument = await transaction.documento.create({
            data: {
              tipoDocumentoId: document.tipoDocumentoId,
              nombreArchivo: document.nombreArchivo.trim(),
              rutaAlmacenamiento: `simulado://organizaciones/${organization.id}/${Date.now()}-${document.nombreArchivo.trim()}`,
              tamanioBytes: 120_000,
              formato: 'pdf',
              organizacionId: organization.id,
            },
            select: { id: true },
          });
          createdDocuments.push(createdDocument);
        }
        await transaction.solicitudVerificacion.create({
          data: {
            organizacionId: organization.id,
            estado: 'PENDIENTE_DE_VERIFICACION',
            documentos: {
              create: createdDocuments.map(({ id }) => ({
                documentoId: id,
              })),
            },
          },
        });
        return created;
      });

      return {
        id: user.publicId,
        correo: user.email,
        rol: user.rol?.nombre,
        estadoCuenta: user.estadoCuenta,
        estadoVerificacion: user.organizacion?.estadoVerificacion,
      };
    } catch (error: unknown) {
      this.lanzarConflictoCorreo(error);
      throw error;
    }
  }

  async login(dto: LoginDto, ip: string) {
    await this.authRateLimit.consumir('LOGIN', ip);
    const email = dto.correo.trim().toLowerCase();
    const desde = new Date(Date.now() - VENTANA_INTENTOS_MS);
    const intentosPrevios = await this.prisma.intentoLogin.count({
      where: { email, correcto: false, fecha: { gte: desde } },
    });

    if (intentosPrevios >= MAX_INTENTOS_LOGIN) {
      throw new HttpException(
        'Demasiados intentos fallidos. Intenta nuevamente más tarde.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const usuario = await this.prisma.usuario.findUnique({
      where: { email },
      include: {
        rol: { select: { nombre: true } },
        organizacion: {
          select: {
            estadoVerificacion: true,
            solicitudes: {
              where: { estado: 'RECHAZADA' },
              orderBy: { fechaRevision: 'desc' },
              take: 1,
              select: { observaciones: true },
            },
          },
        },
      },
    });
    const valido = usuario
      ? await this.passwords.verify(dto.password, usuario.passwordHash)
      : false;

    await this.prisma.intentoLogin.create({
      data: { email, correcto: Boolean(usuario && valido) },
    });

    if (!usuario || !valido) {
      if (intentosPrevios + 1 >= MAX_INTENTOS_LOGIN) {
        throw new HttpException(
          'Demasiados intentos fallidos. Intenta nuevamente más tarde.',
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }
      throw new UnauthorizedException('Correo o contraseña incorrectos.');
    }

    if (!usuario.rol) {
      throw new ForbiddenException(
        'La cuenta no tiene un rol asignado. Contacta al administrador.',
      );
    }

    if (usuario.estadoCuenta === 'SUSPENDIDA') {
      const rechazo =
        usuario.organizacion?.estadoVerificacion === 'RECHAZADA'
          ? usuario.organizacion.solicitudes[0]
          : undefined;
      if (rechazo) {
        throw new ForbiddenException(
          `La cuenta fue suspendida porque la verificación de la organización fue rechazada. Motivo: ${rechazo.observaciones ?? 'No se proporcionaron observaciones.'}`,
        );
      }
      throw new ForbiddenException('La cuenta está suspendida.');
    }

    const jti = randomUUID();
    const accessToken = await this.jwt.signAsync(
      { sub: usuario.id, email: usuario.email, rol: usuario.rol.nombre },
      { jwtid: jti },
    );
    const user = {
      id: usuario.publicId,
      correo: usuario.email,
      rol: usuario.rol?.nombre,
      estadoCuenta: usuario.estadoCuenta,
    };

    return {
      access_token: accessToken,
      token_type: 'Bearer',
      expires_in: 3600,
      usuario: user,
    };
  }

  async obtenerSesion(usuarioId: number) {
    const usuario = await this.prisma.usuario.findUnique({
      where: { id: usuarioId },
      select: {
        publicId: true,
        email: true,
        estadoCuenta: true,
        rol: { select: { nombre: true } },
        organizacion: { select: { estadoVerificacion: true } },
      },
    });
    if (!usuario) {
      throw new UnauthorizedException(
        'La cuenta asociada al token ya no existe.',
      );
    }

    return {
      id: usuario.publicId,
      correo: usuario.email,
      rol: usuario.rol?.nombre,
      estadoCuenta: usuario.estadoCuenta,
      ...(usuario.organizacion
        ? { estadoVerificacion: usuario.organizacion.estadoVerificacion }
        : {}),
    };
  }

  async cerrarSesion(usuario: UsuarioAutenticado): Promise<void> {
    if (!usuario.jti || !usuario.exp) {
      throw new UnauthorizedException('El token no puede revocarse.');
    }

    await this.prisma.tokenRevocado.create({
      data: {
        id: usuario.jti,
        usuarioId: usuario.sub,
        expira: new Date(usuario.exp * 1000),
      },
    });
  }

  private async obtenerRolId(nombre: string): Promise<number> {
    const rol = await this.prisma.rol.findUnique({
      where: { nombre },
      select: { id: true },
    });
    if (!rol) {
      throw new InternalServerErrorException(
        `No existe el rol ${nombre}. Ejecuta el seed de la base de datos.`,
      );
    }
    return rol.id;
  }

  private lanzarConflictoCorreo(error: unknown): void {
    if (this.esErrorPrisma(error, 'P2002')) {
      throw new ConflictException('Ya existe una cuenta con ese correo o NIT.');
    }
  }

  private esErrorPrisma(error: unknown, codigo: string): boolean {
    return (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      error.code === codigo
    );
  }
}
