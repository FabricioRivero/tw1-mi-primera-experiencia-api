import { Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service.js';
import { PaginacionDto } from '../common/dto/paginacion.dto.js';

@Injectable()
export class NotificacionesService {
  constructor(private readonly prisma: PrismaService) {}

  async listar(usuarioId: number, query: PaginacionDto) {
    const where = { usuarioId };
    const [content, totalElements] = await this.prisma.$transaction([
      this.prisma.notificacion.findMany({
        where,
        orderBy: { fecha: 'desc' },
        skip: (query.page - 1) * query.size,
        take: query.size,
      }),
      this.prisma.notificacion.count({ where }),
    ]);
    return {
      content,
      page: query.page,
      size: query.size,
      totalElements,
      totalPages: Math.ceil(totalElements / query.size),
    };
  }
}
