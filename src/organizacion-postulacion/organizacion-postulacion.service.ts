import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { EstadoPostulacionSistema } from '../generated/prisma/enums.js';
import { PrismaService } from '../database/prisma.service.js';
import { ESTADOS_POSTULACION_ACTIVOS } from '../postulaciones/postulaciones.constants.js';
import { PostulacionesService } from '../postulaciones/postulaciones.service.js';

@Injectable()
export class OrganizacionPostulacionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly postulaciones: PostulacionesService,
  ) {}

  async listarPorOferta(
    usuarioId: number,
    ofertaId: string,
    page = 1,
    size = 20,
    estado?: EstadoPostulacionSistema,
  ) {
    const organization = await this.prisma.organizacion.findUnique({
      where: { usuarioId },
      select: { id: true },
    });
    if (!organization) {
      throw new ForbiddenException(
        'Solo las organizaciones pueden consultar las postulaciones de ofertas.',
      );
    }

    const offer = await this.prisma.oportunidad.findUnique({
      where: { id: ofertaId },
      include: { organizacion: { select: { id: true, usuarioId: true } } },
    });
    if (!offer) throw new NotFoundException('La oportunidad no existe.');
    if (offer.organizacion.usuarioId !== usuarioId) {
      throw new ForbiddenException(
        'La oportunidad no pertenece a tu organización.',
      );
    }
    const where = { ofertaId, oculta: false, ...(estado ? { estado } : {}) };
    const [content, totalElements] = await this.prisma.$transaction([
      this.prisma.aplicacion.findMany({
        where,
        include: {
          candidato: {
            select: {
              id: true,
              nombres: true,
              apellidos: true,
              carreraId: true,
            },
          },
        },
        orderBy: [{ origen: 'desc' }, { fechaPostulacion: 'desc' }],
        skip: (page - 1) * size,
        take: size,
      }),
      this.prisma.aplicacion.count({ where }),
    ]);
    return {
      content,
      page,
      size,
      totalElements,
      totalPages: Math.ceil(totalElements / size),
    };
  }

  async cambiarEstado(
    usuarioId: number,
    id: string,
    estado: EstadoPostulacionSistema,
  ) {
    const application = await this.postulaciones.obtener(usuarioId, id);
    if (application.oferta.organizacion.usuarioId !== usuarioId) {
      throw new ForbiddenException(
        'La postulación no pertenece a una oferta de tu organización.',
      );
    }
    await this.postulaciones.validarProcesamiento(id);
    if (!ESTADOS_POSTULACION_ACTIVOS.includes(application.estado)) {
      throw new ConflictException('La postulación ya no está activa.');
    }
    const permitidos: Record<string, EstadoPostulacionSistema[]> = {
      ENVIADA: ['EN_REVISION', 'PRESELECCIONADA', 'NO_SELECCIONADA'],
      EN_REVISION: ['PRESELECCIONADA', 'NO_SELECCIONADA'],
      PRESELECCIONADA: ['EN_ENTREVISTA', 'SELECCIONADA', 'NO_SELECCIONADA'],
      EN_ENTREVISTA: ['SELECCIONADA', 'NO_SELECCIONADA'],
      SELECCIONADA: [],
    };
    if (!permitidos[application.estado]?.includes(estado)) {
      throw new ConflictException('El cambio de estado no está permitido.');
    }
    return this.prisma.$transaction(async (transaction) => {
      const changed = await transaction.aplicacion.updateMany({
        where: { id, estado: application.estado },
        data: { estado },
      });
      if (!changed.count)
        throw new ConflictException('La postulación ya fue actualizada.');
      const updated = await transaction.aplicacion.findUniqueOrThrow({
        where: { id },
      });

      let ofertaCerrada = false;
      if (estado === 'SELECCIONADA') {
        const vacancy = await transaction.oportunidad.updateMany({
          where: {
            id: application.ofertaId,
            estado: 'ABIERTA',
            suspendidaPorModeracion: false,
            vacantesCubiertas: { lt: application.oferta.vacantes },
          },
          data: { vacantesCubiertas: { increment: 1 } },
        });
        if (!vacancy.count) {
          throw new ConflictException(
            'La oportunidad ya no tiene vacantes disponibles.',
          );
        }
        const offer = await transaction.oportunidad.findUniqueOrThrow({
          where: { id: application.ofertaId },
          select: { vacantesCubiertas: true, vacantes: true },
        });
        ofertaCerrada = offer.vacantesCubiertas >= offer.vacantes;
        if (ofertaCerrada) {
          await transaction.oportunidad.update({
            where: { id: application.ofertaId },
            data: { estado: 'CERRADA', cerradaPorVacantes: true },
          });
          await transaction.invitacion.updateMany({
            where: {
              ofertaId: application.ofertaId,
              estado: 'PENDIENTE',
            },
            data: { estado: 'VENCIDA', fechaRespuesta: new Date() },
          });
        }
      }
      await transaction.historialEstadoPostulacion.create({
        data: {
          postulacionId: id,
          estadoAnterior: application.estado,
          estadoNuevo: estado,
          cambiadoPorId: usuarioId,
        },
      });
      await transaction.notificacion.create({
        data: {
          usuarioId: application.candidato.usuarioId,
          tipo: 'ESTADO_DE_POSTULACION',
          mensaje: `El estado de tu postulación cambió a ${estado}.`,
          enlace: `/postulaciones/${id}`,
        },
      });
      if (ofertaCerrada) {
        await transaction.notificacion.create({
          data: {
            usuarioId: application.oferta.organizacion.usuarioId,
            tipo: 'VACANTES_CUBIERTAS',
            mensaje: 'La oportunidad cubrió todas sus vacantes y se cerró.',
            enlace: `/ofertas/${application.ofertaId}`,
          },
        });
      }
      return updated;
    });
  }
}
