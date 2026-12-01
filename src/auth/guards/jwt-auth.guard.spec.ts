import {
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { JwtAuthGuard } from './jwt-auth.guard.js';

function context(authorization?: string) {
  const request: Record<string, unknown> = {
    headers: authorization ? { authorization } : {},
  };
  return {
    request,
    execution: {
      switchToHttp: () => ({ getRequest: () => request }),
    } as never,
  };
}

describe('JwtAuthGuard', () => {
  it.each([undefined, 'Basic token', 'Bearer   '])(
    'rechaza encabezado de autorización inválido: %s',
    async (authorization) => {
      const guard = new JwtAuthGuard({} as never, {} as never);

      await expect(
        guard.canActivate(context(authorization).execution),
      ).rejects.toBeInstanceOf(UnauthorizedException);
    },
  );

  it('rechaza un JWT inválido o expirado', async () => {
    const jwt = { verifyAsync: vi.fn().mockRejectedValue(new Error('expired')) };
    const guard = new JwtAuthGuard(jwt as never, {} as never);

    await expect(
      guard.canActivate(context('Bearer token').execution),
    ).rejects.toThrow('El token es inválido o ha expirado.');
  });

  it.each([
    { sub: 0, email: 'user@example.invalid', rol: 'CANDIDATO', jti: 'id' },
    { sub: 12, email: null, rol: 'CANDIDATO', jti: 'id' },
    { sub: 12, email: 'user@example.invalid', rol: null, jti: 'id' },
    { sub: 12, email: 'user@example.invalid', rol: 'CANDIDATO', jti: null },
  ])('rechaza identidad inválida en el token', async (payload) => {
    const jwt = { verifyAsync: vi.fn().mockResolvedValue(payload) };
    const prisma = {
      tokenRevocado: { findUnique: vi.fn() },
      usuario: { findUnique: vi.fn() },
    };
    const guard = new JwtAuthGuard(jwt as never, prisma as never);

    await expect(
      guard.canActivate(context('Bearer token').execution),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(prisma.usuario.findUnique).not.toHaveBeenCalled();
  });

  it('rechaza un token revocado o cuya cuenta ya no existe', async () => {
    const payload = {
      sub: 12,
      email: 'user@example.invalid',
      rol: 'CANDIDATO',
      jti: 'token-id',
    };
    const jwt = { verifyAsync: vi.fn().mockResolvedValue(payload) };
    const prisma = {
      tokenRevocado: { findUnique: vi.fn().mockResolvedValue({ id: 'token-id' }) },
      usuario: { findUnique: vi.fn().mockResolvedValue(null) },
    };
    const guard = new JwtAuthGuard(jwt as never, prisma as never);

    await expect(
      guard.canActivate(context('Bearer token').execution),
    ).rejects.toThrow('El token ha sido revocado o la cuenta no existe.');
  });

  it('invalida un JWT cuando el rol actual difiere del rol firmado', async () => {
    const jwt = {
      verifyAsync: vi.fn().mockResolvedValue({
        sub: 12,
        email: 'user@example.invalid',
        rol: 'CANDIDATO',
        jti: 'token-id',
      }),
    };
    const prisma = {
      tokenRevocado: { findUnique: vi.fn().mockResolvedValue(null) },
      usuario: {
        findUnique: vi.fn().mockResolvedValue({
          estadoCuenta: 'ACTIVA',
          rol: { nombre: 'ORGANIZACION' },
        }),
      },
    };
    const guard = new JwtAuthGuard(jwt as never, prisma as never);

    await expect(
      guard.canActivate(context('Bearer token').execution),
    ).rejects.toThrow('El rol de la cuenta cambió; inicia sesión nuevamente.');
  });

  it('rechaza tokens emitidos sin rol', async () => {
    const jwt = {
      verifyAsync: vi.fn().mockResolvedValue({
        sub: 12,
        email: 'user@example.invalid',
        jti: 'token-id',
      }),
    };
    const prisma = {
      tokenRevocado: { findUnique: vi.fn() },
      usuario: { findUnique: vi.fn() },
    };
    const guard = new JwtAuthGuard(jwt as never, prisma as never);

    await expect(
      guard.canActivate(context('Bearer token').execution),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(prisma.usuario.findUnique).not.toHaveBeenCalled();
  });

  it('bloquea cuentas suspendidas y permite cuentas activas', async () => {
    const payload = {
      sub: 12,
      email: 'user@example.invalid',
      rol: 'CANDIDATO',
      jti: 'token-id',
    };
    const jwt = { verifyAsync: vi.fn().mockResolvedValue(payload) };
    const prisma = {
      tokenRevocado: { findUnique: vi.fn().mockResolvedValue(null) },
      usuario: {
        findUnique: vi.fn().mockResolvedValue({
          estadoCuenta: 'SUSPENDIDA',
          rol: { nombre: 'CANDIDATO' },
        }),
      },
    };
    const guard = new JwtAuthGuard(jwt as never, prisma as never);

    await expect(
      guard.canActivate(context('Bearer token').execution),
    ).rejects.toBeInstanceOf(ForbiddenException);

    prisma.usuario.findUnique.mockResolvedValue({
      estadoCuenta: 'ACTIVA',
      rol: { nombre: 'CANDIDATO' },
    });
    const { request, execution } = context('Bearer token');
    await expect(guard.canActivate(execution)).resolves.toBe(true);
    expect(request.user).toBe(payload);
  });
});
