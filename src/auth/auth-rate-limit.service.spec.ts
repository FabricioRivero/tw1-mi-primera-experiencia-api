import { HttpException, HttpStatus } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthRateLimitService } from './auth-rate-limit.service.js';

describe('AuthRateLimitService', () => {
  const prisma = {
    ventanaLimiteAuth: {
      deleteMany: vi.fn(),
      updateMany: vi.fn(),
      upsert: vi.fn(),
    },
  };
  let service: AuthRateLimitService;

  beforeEach(() => {
    vi.clearAllMocks();
    prisma.ventanaLimiteAuth.deleteMany.mockResolvedValue({ count: 0 });
    prisma.ventanaLimiteAuth.updateMany.mockResolvedValue({ count: 0 });
    service = new AuthRateLimitService(prisma as never);
  });

  it('limita el login a diez solicitudes por IP cada quince minutos', async () => {
    let solicitudes = 0;
    prisma.ventanaLimiteAuth.upsert.mockImplementation(() =>
      Promise.resolve({ solicitudes: ++solicitudes }),
    );

    for (let intento = 0; intento < 10; intento += 1) {
      await service.consumir('LOGIN', '127.0.0.1');
    }

    await expect(service.consumir('LOGIN', '127.0.0.1')).rejects.toMatchObject(
      new HttpException(
        'Demasiadas solicitudes. Intenta nuevamente más tarde.',
        HttpStatus.TOO_MANY_REQUESTS,
      ),
    );
  });

  it('limita el registro a cinco solicitudes por IP cada hora', async () => {
    let solicitudes = 0;
    prisma.ventanaLimiteAuth.upsert.mockImplementation(() =>
      Promise.resolve({ solicitudes: ++solicitudes }),
    );

    for (let intento = 0; intento < 5; intento += 1) {
      await service.consumir('REGISTRO', '127.0.0.2');
    }

    await expect(
      service.consumir('REGISTRO', '127.0.0.2'),
    ).rejects.toMatchObject(
      new HttpException(
        'Demasiadas solicitudes. Intenta nuevamente más tarde.',
        HttpStatus.TOO_MANY_REQUESTS,
      ),
    );
  });

  it('reinicia el contador cuando la ventana ya expiró', async () => {
    prisma.ventanaLimiteAuth.updateMany.mockResolvedValueOnce({ count: 1 });

    await expect(
      service.consumir('LOGIN', '127.0.0.3'),
    ).resolves.toBeUndefined();
    expect(prisma.ventanaLimiteAuth.upsert).not.toHaveBeenCalled();
  });

  it('limpia una vez por hora y normaliza una IP vacía', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2025-01-01T12:00:00.000Z'));
    try {
      prisma.ventanaLimiteAuth.upsert.mockResolvedValue({ solicitudes: 1 });

      await service.consumir('LOGIN', ' ');
      await service.consumir('LOGIN', '');

      expect(prisma.ventanaLimiteAuth.deleteMany).toHaveBeenCalledOnce();
      expect(prisma.ventanaLimiteAuth.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tipo_ip: { tipo: 'LOGIN', ip: 'unknown' } },
        }),
      );
    } finally {
      vi.useRealTimers();
    }
  });
});
