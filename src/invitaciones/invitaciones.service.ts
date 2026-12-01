import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../database/prisma.service.js';
import { PaginacionDto } from '../common/dto/paginacion.dto.js';

@Injectable()
export class InvitacionesService {
  constructor(private readonly prisma: PrismaService) {}

  async invitar(usuarioId: number, candidatoId: string, ofertaId: string) {
    const organization = await this.organizacionVerificada(usuarioId);
    const offer = await this.prisma.oportunidad.findUnique({
      where: { id: ofertaId },
    });
    if (!offer || offer.organizacionId !== organization.id) {
      throw new ForbiddenException('La oferta no pertenece a tu organización.');
    }
    if (
      offer.estado !== 'ABIERTA' ||
      offer.suspendidaPorModeracion ||
      offer.fechaLimite <= new Date()
    ) {
      throw new ConflictException('La oferta no está abierta.');
    }
    const candidate = await this.prisma.candidato.findUnique({
      where: { id: candidatoId },
      select: { id: true, usuarioId: true },
    });
    if (!candidate) throw new NotFoundException('El candidato no existe.');

    try {
      return await this.prisma.$transaction(
        async (transaction) => {
          const application = await transaction.aplicacion.findFirst({
            where: { candidatoId, ofertaId },
            select: { id: true },
          });
          if (application) {
            throw new ConflictException(
              'El candidato ya tiene una postulación para esta oferta.',
            );
          }

          const invitation = await transaction.invitacion.create({
            data: { candidatoId, ofertaId },
          });
          await transaction.notificacion.create({
            data: {
              usuarioId: candidate.usuarioId,
              tipo: 'INVITACION_RECIBIDA',
              mensaje: `Te invitaron a postular a «${offer.titulo}».`,
              enlace: `/ofertas/${ofertaId}`,
            },
          });
          return invitation;
        },
        { isolationLevel: 'Serializable' },
      );
    } catch (error: unknown) {
      if (this.prismaError(error, 'P2002')) {
        throw new ConflictException(
          'Ya existe una invitación para este candidato y oferta.',
        );
      }
      if (this.prismaError(error, 'P2034')) {
        throw new ConflictException(
          'La postulación del candidato cambió mientras se procesaba la invitación.',
        );
      }
      throw error;
    }
  }

  async listarInvitacionesCandidato(usuarioId: number, query: PaginacionDto) {
    const candidate = await this.prisma.candidato.findUnique({
      where: { usuarioId },
      select: { id: true },
    });
    if (!candidate) {
      throw new ForbiddenException(
        'Solo los candidatos pueden consultar invitaciones.',
      );
    }
    const where = { candidatoId: candidate.id };
    const [content, totalElements] = await this.prisma.$transaction([
      this.prisma.invitacion.findMany({
        where,
        include: {
          oferta: {
            select: {
              id: true,
              titulo: true,
              organizacion: { select: { id: true, razonSocial: true } },
            },
          },
        },
        orderBy: { fechaEnvio: 'desc' },
        skip: (query.page - 1) * query.size,
        take: query.size,
      }),
      this.prisma.invitacion.count({ where }),
    ]);
    return this.pagina(content, query, totalElements);
  }

  async listarInvitacionesOrganizacion(
    usuarioId: number,
    query: PaginacionDto,
  ) {
    const organization = await this.organizacionVerificada(usuarioId);
    const where = { oferta: { organizacionId: organization.id } };
    const [content, totalElements] = await this.prisma.$transaction([
      this.prisma.invitacion.findMany({
        where,
        include: {
          oferta: { select: { id: true, titulo: true } },
          candidato: { select: { id: true, nombres: true, apellidos: true } },
        },
        orderBy: { fechaEnvio: 'desc' },
        skip: (query.page - 1) * query.size,
        take: query.size,
      }),
      this.prisma.invitacion.count({ where }),
    ]);
    return this.pagina(content, query, totalElements);
  }

  async rechazarInvitacion(usuarioId: number, id: string) {
    const invite = await this.prisma.invitacion.findUnique({
      where: { id },
      include: {
        candidato: { select: { usuarioId: true } },
        oferta: { include: { organizacion: { select: { usuarioId: true } } } },
      },
    });
    if (!invite) throw new NotFoundException('La invitación no existe.');
    if (invite.candidato.usuarioId !== usuarioId) {
      throw new ForbiddenException('La invitación no pertenece al candidato.');
    }
    if (invite.estado !== 'PENDIENTE') {
      throw new ConflictException('La invitación ya fue respondida.');
    }
    return this.prisma.$transaction(async (transaction) => {
      const updated = await transaction.invitacion.update({
        where: { id },
        data: { estado: 'RECHAZADA', fechaRespuesta: new Date() },
      });
      await transaction.notificacion.create({
        data: {
          usuarioId: invite.oferta.organizacion.usuarioId,
          tipo: 'INVITACION_RECIBIDA',
          mensaje: 'El candidato rechazó la invitación.',
          enlace: `/ofertas/${invite.ofertaId}`,
        },
      });
      return updated;
    });
  }

  async eliminarInvitacionOrganizacion(usuarioId: number, id: string) {
    const organization = await this.organizacionVerificada(usuarioId);
    return this.prisma.$transaction(async (transaction) => {
      const invite = await transaction.invitacion.findUnique({
        where: { id },
        include: { oferta: { select: { organizacionId: true } } },
      });
      if (!invite) throw new NotFoundException('La invitación no existe.');
      if (invite.oferta.organizacionId !== organization.id) {
        throw new ForbiddenException(
          'La invitación no pertenece a tu organización.',
        );
      }
      if (invite.estado !== 'PENDIENTE') {
        throw new ConflictException(
          'Solo se pueden eliminar invitaciones pendientes.',
        );
      }
      const deleted = await transaction.invitacion.deleteMany({
        where: { id, estado: 'PENDIENTE' },
      });
      if (!deleted.count) {
        throw new ConflictException(
          'La invitación ya fue respondida o cancelada.',
        );
      }
      return { id, ofertaId: invite.ofertaId, eliminada: true };
    });
  }

  private async organizacionVerificada(usuarioId: number) {
    const organization = await this.prisma.organizacion.findUnique({
      where: { usuarioId },
    });
    if (organization?.estadoVerificacion !== 'VERIFICADA') {
      throw new ForbiddenException('Se requiere una organización verificada.');
    }
    return organization;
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

  private prismaError(error: unknown, code: string): boolean {
    return (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      error.code === code
    );
  }
}
