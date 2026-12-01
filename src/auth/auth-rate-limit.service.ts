import { HttpException, HttpStatus, Injectable } from '@nestjs/common';
import type { TipoLimiteAuth } from '../generated/prisma/enums.js';
import { PrismaService } from '../database/prisma.service.js';

const HORA_MS = 60 * 60 * 1000;
const RETENCION_MS = 24 * HORA_MS;
const INTERVALO_LIMPIEZA_MS = HORA_MS;

const POLITICAS = {
  LOGIN: { maximo: 10, ventanaMs: 15 * 60 * 1000 },
  REGISTRO: { maximo: 5, ventanaMs: HORA_MS },
} satisfies Record<TipoLimiteAuth, { maximo: number; ventanaMs: number }>;

@Injectable()
export class AuthRateLimitService {
  private ultimaLimpieza = 0;

  constructor(private readonly prisma: PrismaService) {}

  async consumir(tipo: TipoLimiteAuth, ip: string): Promise<void> {
    const ahora = Date.now();
    const politica = POLITICAS[tipo];
    const inicioVentana = new Date(
      Math.floor(ahora / politica.ventanaMs) * politica.ventanaMs,
    );
    const claveIp = ip.trim() || 'unknown';

    if (ahora - this.ultimaLimpieza >= INTERVALO_LIMPIEZA_MS) {
      await this.prisma.ventanaLimiteAuth.deleteMany({
        where: {
          inicioVentana: { lt: new Date(ahora - RETENCION_MS) },
        },
      });
      this.ultimaLimpieza = ahora;
    }

    const reiniciada = await this.prisma.ventanaLimiteAuth.updateMany({
      where: {
        tipo,
        ip: claveIp,
        inicioVentana: { lt: inicioVentana },
      },
      data: { inicioVentana, solicitudes: 1 },
    });

    const solicitudes =
      reiniciada.count > 0
        ? 1
        : (
            await this.prisma.ventanaLimiteAuth.upsert({
              where: { tipo_ip: { tipo, ip: claveIp } },
              create: {
                tipo,
                ip: claveIp,
                inicioVentana,
                solicitudes: 1,
              },
              update: { solicitudes: { increment: 1 } },
              select: { solicitudes: true },
            })
          ).solicitudes;

    if (solicitudes > politica.maximo) {
      throw new HttpException(
        'Demasiadas solicitudes. Intenta nuevamente más tarde.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }
}
