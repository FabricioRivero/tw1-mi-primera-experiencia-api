import {
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { PermissionsGuard } from './permissions.guard.js';

describe('PermissionsGuard', () => {
  function execution(user?: Record<string, unknown>) {
    return {
      getHandler: vi.fn(),
      getClass: vi.fn(),
      switchToHttp: () => ({ getRequest: () => ({ user }) }),
    } as never;
  }

  it('deniega rutas protegidas que no declaran permisos', async () => {
    const reflector = {
      getAllAndOverride: vi.fn().mockReturnValue(undefined),
    };
    const prisma = {
      usuario: {
        findUnique: vi.fn(),
      },
    };
    const execution = {
      getHandler: vi.fn(),
      getClass: vi.fn(),
      switchToHttp: vi.fn(),
    } as never;
    const guard = new PermissionsGuard(reflector as never, prisma as never);

    await expect(guard.canActivate(execution)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    expect(prisma.usuario.findUnique).not.toHaveBeenCalled();
  });

  it('consulta permisos actuales y deniega si fueron retirados', async () => {
    const reflector = {
      getAllAndOverride: vi.fn().mockReturnValue(['admin:administrar']),
    };
    const prisma = {
      usuario: {
        findUnique: vi.fn().mockResolvedValue({
          rol: { permisos: [] },
        }),
      },
    };
    const request = {
      user: {
        sub: 7,
        email: 'admin@example.invalid',
        rol: 'ADMINISTRADOR',
      },
    };
    const execution = {
      getHandler: vi.fn(),
      getClass: vi.fn(),
      switchToHttp: () => ({ getRequest: () => request }),
    } as never;
    const guard = new PermissionsGuard(reflector as never, prisma as never);

    await expect(guard.canActivate(execution)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    expect(prisma.usuario.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 7 } }),
    );
  });

  it('deniega permisos declarados como lista vacía', async () => {
    const reflector = { getAllAndOverride: vi.fn().mockReturnValue([]) };
    const prisma = { usuario: { findUnique: vi.fn() } };
    const guard = new PermissionsGuard(reflector as never, prisma as never);

    await expect(guard.canActivate(execution())).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    expect(prisma.usuario.findUnique).not.toHaveBeenCalled();
  });

  it.each([undefined, { sub: 1.5 }])(
    'rechaza una solicitud sin una identidad entera válida',
    async (user) => {
      const reflector = {
        getAllAndOverride: vi.fn().mockReturnValue(['oferta:leer']),
      };
      const prisma = { usuario: { findUnique: vi.fn() } };
      const guard = new PermissionsGuard(reflector as never, prisma as never);

      await expect(
        guard.canActivate(execution(user)),
      ).rejects.toBeInstanceOf(UnauthorizedException);
      expect(prisma.usuario.findUnique).not.toHaveBeenCalled();
    },
  );

  it.each([null, { rol: null }])(
    'deniega usuarios que no existen o no tienen rol',
    async (user) => {
      const reflector = {
        getAllAndOverride: vi.fn().mockReturnValue(['oferta:leer']),
      };
      const prisma = { usuario: { findUnique: vi.fn().mockResolvedValue(user) } };
      const guard = new PermissionsGuard(reflector as never, prisma as never);

      await expect(
        guard.canActivate(execution({ sub: 7 })),
      ).rejects.toBeInstanceOf(ForbiddenException);
    },
  );

  it('permite continuar cuando el usuario tiene todos los permisos requeridos', async () => {
    const reflector = {
      getAllAndOverride: vi
        .fn()
        .mockReturnValue(['oferta:leer', 'oferta:actualizar']),
    };
    const prisma = {
      usuario: {
        findUnique: vi.fn().mockResolvedValue({
          rol: {
            permisos: [
              { permiso: { codigo: 'oferta:leer' } },
              { permiso: { codigo: 'oferta:actualizar' } },
            ],
          },
        }),
      },
    };
    const guard = new PermissionsGuard(reflector as never, prisma as never);

    await expect(
      guard.canActivate(execution({ sub: 7 })),
    ).resolves.toBe(true);
  });
});
