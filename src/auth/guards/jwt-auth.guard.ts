import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { Request } from 'express';
import type { UsuarioAutenticado } from '../interfaces/usuario-autenticado.interface.js';
import { PrismaService } from '../../database/prisma.service.js';

type RequestWithUser = Request & { user?: UsuarioAutenticado };

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly jwt: JwtService,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestWithUser>();
    const authorization = request.headers.authorization;
    if (!authorization || !authorization.startsWith('Bearer ')) {
      throw new UnauthorizedException('Debes enviar un token Bearer válido.');
    }
    const token = authorization.slice('Bearer '.length).trim();
    if (!token) throw new UnauthorizedException('El token Bearer está vacío.');

    let payload: UsuarioAutenticado;
    try {
      payload = await this.jwt.verifyAsync<UsuarioAutenticado>(token);
    } catch {
      throw new UnauthorizedException('El token es inválido o ha expirado.');
    }

    if (
      !Number.isInteger(payload.sub) ||
      payload.sub <= 0 ||
      typeof payload.email !== 'string' ||
      typeof payload.rol !== 'string' ||
      typeof payload.jti !== 'string'
    ) {
      throw new UnauthorizedException(
        'El token no contiene una identidad válida.',
      );
    }

    const [revoked, user] = await Promise.all([
      this.prisma.tokenRevocado.findUnique({
        where: { id: payload.jti },
        select: { id: true },
      }),
      this.prisma.usuario.findUnique({
        where: { id: payload.sub },
        select: {
          estadoCuenta: true,
          rol: { select: { nombre: true } },
        },
      }),
    ]);
    if (revoked || !user) {
      throw new UnauthorizedException(
        'El token ha sido revocado o la cuenta no existe.',
      );
    }
    if (user.rol?.nombre !== payload.rol) {
      throw new UnauthorizedException(
        'El rol de la cuenta cambió; inicia sesión nuevamente.',
      );
    }
    if (user.estadoCuenta === 'SUSPENDIDA') {
      throw new ForbiddenException('La cuenta está suspendida.');
    }

    request.user = payload;
    return true;
  }
}
