import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../database/prisma.service.js';
import { PostulacionesService } from '../postulaciones/postulaciones.service.js';
import { PaginacionDto } from '../common/dto/paginacion.dto.js';
import { ActualizarEntrevistaDto } from './dto/actualizar-entrevista.dto.js';
import { CrearEntrevistaDto } from './dto/crear-entrevista.dto.js';

@Injectable()
export class EntrevistasService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly postulaciones: PostulacionesService,
  ) {}

  async crear(
    usuarioId: number,
    postulacionId: string,
    dto: CrearEntrevistaDto,
  ) {
    const application = await this.prisma.aplicacion.findUnique({
      where: { id: postulacionId },
      include: { oferta: { include: { organizacion: true } }, candidato: true },
    });
    if (!application) throw new NotFoundException('La postulación no existe.');
    if (application.oferta.organizacion.usuarioId !== usuarioId) {
      throw new ForbiddenException(
        'La postulación no pertenece a tu organización.',
      );
    }
    await this.postulaciones.validarProcesamiento(postulacionId);
    if (application.estado !== 'PRESELECCIONADA') {
      throw new ConflictException('La postulación debe estar preseleccionada.');
    }
    const existing = await this.prisma.entrevista.findFirst({
      where: { postulacionId },
      select: { id: true },
    });
    if (existing) {
      throw new ConflictException(
        'La postulación ya tiene una entrevista programada.',
      );
    }
    const interviewDate = new Date(`${dto.fecha}T${dto.hora}:00-04:00`);
    if (Number.isNaN(interviewDate.getTime()) || interviewDate <= new Date()) {
      throw new ConflictException(
        'La fecha y hora de entrevista deben ser futuras.',
      );
    }
    return this.prisma.$transaction(async (transaction) => {
      const interview = await transaction.entrevista.create({
        data: {
          postulacionId,
          fecha: new Date(`${dto.fecha}T00:00:00.000Z`),
          hora: dto.hora,
          modalidad: dto.modalidad,
          enlaceReunion: dto.enlaceReunion,
        },
        omit: { createdAt: true, updatedAt: true },
      });
      await transaction.aplicacion.update({
        where: { id: postulacionId },
        data: { estado: 'EN_ENTREVISTA' },
      });
      await transaction.historialEstadoPostulacion.create({
        data: {
          postulacionId,
          estadoAnterior: application.estado,
          estadoNuevo: 'EN_ENTREVISTA',
          cambiadoPorId: usuarioId,
        },
      });
      await transaction.notificacion.create({
        data: {
          usuarioId: application.candidato.usuarioId,
          tipo: 'ENTREVISTA_PROGRAMADA',
          mensaje: `Se programó una entrevista para ${dto.fecha} a las ${dto.hora}.`,
          enlace: `/postulaciones/${postulacionId}`,
        },
      });
      await transaction.notificacion.create({
        data: {
          usuarioId,
          tipo: 'ENTREVISTA_PROGRAMADA',
          mensaje: `Programaste una entrevista para ${dto.fecha} a las ${dto.hora}.`,
          enlace: `/postulaciones/${postulacionId}`,
        },
      });
      return interview;
    });
  }

  async listar(usuarioId: number, query: PaginacionDto) {
    const where = {
      OR: [
        { postulacion: { candidato: { usuarioId } } },
        { postulacion: { oferta: { organizacion: { usuarioId } } } },
      ],
    };
    const [content, totalElements] = await this.prisma.$transaction([
      this.prisma.entrevista.findMany({
        omit: { createdAt: true, updatedAt: true },
        where,
        include: {
          postulacion: {
            select: {
              id: true,
              candidato: { select: { nombres: true, apellidos: true } },
              oferta: { select: { id: true, titulo: true } },
            },
          },
        },
        orderBy: [{ fecha: 'asc' }, { hora: 'asc' }],
        skip: (query.page - 1) * query.size,
        take: query.size,
      }),
      this.prisma.entrevista.count({ where }),
    ]);
    return this.pagina(content, query, totalElements);
  }

  async obtener(usuarioId: number, id: string) {
    const interview = await this.prisma.entrevista.findUnique({
      where: { id },
      omit: { createdAt: true, updatedAt: true },
      include: {
        postulacion: {
          include: {
            candidato: { select: { usuarioId: true } },
            oferta: {
              omit: { createdAt: true, updatedAt: true },
              include: { organizacion: { select: { usuarioId: true } } },
            },
          },
        },
      },
    });
    if (!interview) throw new NotFoundException('La entrevista no existe.');
    if (
      interview.postulacion.candidato.usuarioId !== usuarioId &&
      interview.postulacion.oferta.organizacion.usuarioId !== usuarioId
    ) {
      throw new ForbiddenException('No tienes acceso a esta entrevista.');
    }
    return interview;
  }

  async actualizar(
    usuarioId: number,
    id: string,
    dto: ActualizarEntrevistaDto,
  ) {
    const interview = await this.prisma.entrevista.findUnique({
      where: { id },
      include: {
        postulacion: {
          include: {
            oferta: {
              include: { organizacion: { select: { usuarioId: true } } },
            },
          },
        },
      },
    });
    if (!interview) throw new NotFoundException('La entrevista no existe.');
    if (interview.postulacion.oferta.organizacion.usuarioId !== usuarioId) {
      throw new ForbiddenException(
        'La entrevista no pertenece a tu organización.',
      );
    }
    await this.postulaciones.validarProcesamiento(interview.postulacionId);
    if (dto.fecha !== undefined || dto.hora !== undefined) {
      const fecha = dto.fecha ?? interview.fecha.toISOString().slice(0, 10);
      const hora = dto.hora ?? interview.hora;
      const fechaHora = new Date(`${fecha}T${hora}:00-04:00`);
      if (Number.isNaN(fechaHora.getTime()) || fechaHora <= new Date()) {
        throw new ConflictException(
          'La fecha y hora de entrevista deben ser futuras.',
        );
      }
    }
    return this.prisma.entrevista.update({
      where: { id },
      data: {
        ...(dto.fecha ? { fecha: new Date(`${dto.fecha}T00:00:00.000Z`) } : {}),
        ...(dto.hora ? { hora: dto.hora } : {}),
        ...(dto.modalidad ? { modalidad: dto.modalidad } : {}),
        ...(dto.enlaceReunion !== undefined
          ? { enlaceReunion: dto.enlaceReunion }
          : {}),
      },
      omit: { createdAt: true, updatedAt: true },
    });
  }

  private pagina<T>(content: T[], query: PaginacionDto, totalElements: number) {
    return {
      content,
      page: query.page,
      size: query.size,
      totalElements,
      totalPages: Math.ceil(totalElements / query.size),
    };
  }
}
