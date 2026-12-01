import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../database/prisma.service.js';
import { fechaLimiteBolivia } from '../common/fecha-limite.js';
import {
  ActualizarOportunidadDto,
  CrearOportunidadDto,
  ListarOportunidadesDto,
} from './dto/crear-oportunidad.dto.js';
import { IDS_DOCUMENTOS_CANDIDATO_PERMITIDOS_EN_OFERTAS } from './documentos-permitidos.constants.js';
import { ESTADOS_POSTULACION_ACTIVOS } from '../postulaciones/postulaciones.constants.js';

function serializarRequisitos(
  requisitos: {
    tipo: string;
    descripcion: string;
    valorEsperado?: string | null;
    habilidadId?: string | null;
    clasificacion: string;
  }[],
): string {
  return JSON.stringify(
    requisitos
      .map((requisito) => [
        requisito.tipo,
        requisito.descripcion,
        requisito.valorEsperado ?? null,
        requisito.habilidadId ?? null,
        requisito.clasificacion,
      ])
      .sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b))),
  );
}

@Injectable()
export class OfertasService {
  constructor(private readonly prisma: PrismaService) {}

  async listar(query: ListarOportunidadesDto) {
    const where = {
      estado: 'ABIERTA' as const,
      suspendidaPorModeracion: false,
      fechaLimite: { gte: new Date() },
      ...(query.q
        ? { titulo: { contains: query.q.trim(), mode: 'insensitive' as const } }
        : {}),
      ...(query.tipoOportunidadId
        ? { tipoOportunidadId: query.tipoOportunidadId }
        : {}),
      ...(query.modalidadId ? { modalidadId: query.modalidadId } : {}),
      ...(query.ubicacionId ? { ubicacionId: query.ubicacionId } : {}),
      organizacion: {
        is: {
          estadoVerificacion: 'VERIFICADA' as const,
          usuario: { is: { estadoCuenta: 'ACTIVA' as const } },
        },
      },
    };
    const [content, totalElements] = await this.prisma.$transaction([
      this.prisma.oportunidad.findMany({
        where,
        orderBy: { fechaPublicacion: 'desc' },
        skip: (query.page - 1) * query.size,
        take: query.size,
        select: {
          id: true,
          organizacionId: true,
          titulo: true,
          descripcion: true,
          tipoOportunidadId: true,
          carreraIds: true,
          abiertaATodasLasCarreras: true,
          modalidadId: true,
          ubicacionId: true,
          vacantes: true,
          fechaLimite: true,
          esRemunerada: true,
          monto: true,
          duracion: true,
          horario: true,
          horasSemanales: true,
          fechaInicioEstimada: true,
          beneficios: true,
          estado: true,
          suspendidaPorModeracion: true,
          cerradaPorVacantes: true,
          version: true,
          fechaPublicacion: true,
          vacantesCubiertas: true,
          plazoRenovacionHasta: true,
          organizacion: { select: { id: true, razonSocial: true } },
          _count: { select: { postulaciones: true } },
        },
      }),
      this.prisma.oportunidad.count({ where }),
    ]);

    return {
      content: content.map(({ _count, ...offer }) => ({
        ...offer,
        postulaciones: _count.postulaciones,
      })),
      page: query.page,
      size: query.size,
      totalElements,
      totalPages: Math.ceil(totalElements / query.size),
    };
  }

  async obtener(id: string) {
    const offer = await this.prisma.oportunidad.findFirst({
      where: {
        id,
        estado: 'ABIERTA',
        suspendidaPorModeracion: false,
        fechaLimite: { gte: new Date() },
        organizacion: {
          is: {
            estadoVerificacion: 'VERIFICADA',
            usuario: { is: { estadoCuenta: 'ACTIVA' } },
          },
        },
      },
      select: {
        id: true,
        organizacionId: true,
        titulo: true,
        descripcion: true,
        tipoOportunidadId: true,
        carreraIds: true,
        abiertaATodasLasCarreras: true,
        modalidadId: true,
        ubicacionId: true,
        vacantes: true,
        fechaLimite: true,
        esRemunerada: true,
        monto: true,
        duracion: true,
        horario: true,
        horasSemanales: true,
        fechaInicioEstimada: true,
        beneficios: true,
        estado: true,
        suspendidaPorModeracion: true,
        cerradaPorVacantes: true,
        version: true,
        fechaPublicacion: true,
        vacantesCubiertas: true,
        plazoRenovacionHasta: true,
        organizacion: { select: { id: true, razonSocial: true } },
        requisitos: true,
        documentosSolicitados: true,
      },
    });
    if (!offer) {
      throw new NotFoundException(
        'La oportunidad no existe o no está disponible.',
      );
    }
    return offer;
  }

  async listarPropias(usuarioId: number) {
    const organization = await this.obtenerOrganizacion(usuarioId);
    return this.prisma.oportunidad.findMany({
      where: { organizacionId: organization.id },
      orderBy: { createdAt: 'desc' },
      omit: { createdAt: true, updatedAt: true },
    });
  }

  async crear(usuarioId: number, dto: CrearOportunidadDto) {
    const organization = await this.obtenerOrganizacion(usuarioId, true);
    const fechaLimite = fechaLimiteBolivia(dto.fechaLimite);
    if (fechaLimite <= new Date()) {
      throw new ConflictException('La fecha límite debe estar en el futuro.');
    }
    await this.validarCatalogos(dto);
    return this.prisma.$transaction(async (transaction) => {
      const offer = await transaction.oportunidad.create({
        data: {
          titulo: dto.titulo,
          descripcion: dto.descripcion,
          tipoOportunidadId: dto.tipoOportunidadId,
          carreraIds: dto.carreraIds ?? [],
          abiertaATodasLasCarreras: dto.abiertaATodasLasCarreras ?? false,
          modalidadId: dto.modalidadId,
          ubicacionId: dto.ubicacionId,
          vacantes: dto.vacantes,
          fechaLimite,
          esRemunerada: dto.esRemunerada ?? false,
          monto: dto.monto,
          duracion: dto.duracion,
          horario: dto.horario,
          horasSemanales: dto.horasSemanales,
          fechaInicioEstimada: dto.fechaInicioEstimada
            ? new Date(dto.fechaInicioEstimada)
            : undefined,
          beneficios: dto.beneficios,
          organizacionId: organization.id,
          requisitos: {
            create: dto.requisitos ?? [],
          },
          documentosSolicitados: {
            create: dto.documentosSolicitados ?? [],
          },
        },
        omit: { createdAt: true, updatedAt: true },
      });
      await transaction.notificacion.create({
        data: {
          usuarioId,
          tipo: 'OFERTA_CREADA',
          mensaje: `Tu oferta «${offer.titulo}» fue creada y publicada.`,
          enlace: `/ofertas/${offer.id}`,
        },
      });
      return offer;
    });
  }

  async actualizar(
    usuarioId: number,
    id: string,
    dto: ActualizarOportunidadDto,
  ) {
    const offer = await this.obtenerPropia(usuarioId, id);
    if (offer.estado === 'CERRADA') {
      throw new ConflictException(
        'No se puede editar una oportunidad cerrada.',
      );
    }
    await this.validarCatalogos(dto);
    const {
      fechaLimite,
      fechaInicioEstimada,
      requisitos,
      documentosSolicitados,
      ...fields
    } = dto;
    const nuevaFechaLimite = fechaLimite
      ? fechaLimiteBolivia(fechaLimite)
      : undefined;
    if (nuevaFechaLimite && nuevaFechaLimite <= new Date()) {
      throw new ConflictException('La fecha límite debe estar en el futuro.');
    }
    const tienePostulaciones = await this.prisma.aplicacion.count({
      where: { ofertaId: id },
    });
    const cambioSustancial =
      (dto.modalidadId !== undefined &&
        dto.modalidadId !== offer.modalidadId) ||
      (dto.esRemunerada !== undefined &&
        dto.esRemunerada !== offer.esRemunerada) ||
      (dto.monto !== undefined &&
        (offer.monto === null || !offer.monto.equals(dto.monto))) ||
      (requisitos !== undefined &&
        serializarRequisitos(requisitos) !==
          serializarRequisitos(offer.requisitos));
    const nextVersion = offer.version + (tienePostulaciones > 0 ? 1 : 0);
    return this.prisma.$transaction(async (transaction) => {
      const updated = await transaction.oportunidad.update({
        where: { id },
        data: {
          ...fields,
          ...(nuevaFechaLimite ? { fechaLimite: nuevaFechaLimite } : {}),
          ...(fechaInicioEstimada
            ? { fechaInicioEstimada: new Date(fechaInicioEstimada) }
            : {}),
          ...(requisitos !== undefined
            ? {
                requisitos: {
                  deleteMany: {},
                  create: requisitos,
                },
              }
            : {}),
          ...(documentosSolicitados !== undefined
            ? {
                documentosSolicitados: {
                  deleteMany: {},
                  create: documentosSolicitados,
                },
              }
            : {}),
          version: nextVersion,
        },
        omit: { createdAt: true, updatedAt: true },
      });
      if (tienePostulaciones > 0) {
        await transaction.historialOferta.create({
          data: {
            ofertaId: id,
            version: nextVersion,
            campoModificado: 'edicion',
            valorAnterior: JSON.stringify({
              titulo: offer.titulo,
              descripcion: offer.descripcion,
              fechaLimite: offer.fechaLimite.toISOString(),
              vacantes: offer.vacantes,
            }),
            valorNuevo: JSON.stringify(dto),
            esCambioSustancial: cambioSustancial,
          },
        });
        if (cambioSustancial) {
          const postulacionesActivas = await transaction.aplicacion.findMany({
            where: {
              ofertaId: id,
              estado: { in: ESTADOS_POSTULACION_ACTIVOS },
            },
            select: {
              id: true,
              candidato: { select: { usuarioId: true } },
            },
          });
          if (postulacionesActivas.length) {
            await transaction.notificacion.createMany({
              data: postulacionesActivas.map((postulacion) => ({
                usuarioId: postulacion.candidato.usuarioId,
                tipo: 'ESTADO_DE_POSTULACION',
                mensaje: `La oferta «${updated.titulo}» tuvo cambios en modalidad, remuneración o requisitos. Revisa sus condiciones.`,
                enlace: `/postulaciones/${postulacion.id}`,
              })),
            });
          }
        }
      }
      return updated;
    });
  }

  async listarVersiones(usuarioId: number, id: string) {
    await this.obtenerPropia(usuarioId, id);
    return this.prisma.historialOferta.findMany({
      where: { ofertaId: id },
      orderBy: { version: 'desc' },
    });
  }

  async cambiarEstado(
    usuarioId: number,
    id: string,
    accion: 'pausa' | 'reactivacion' | 'cierre',
  ) {
    const offer = await this.obtenerPropia(usuarioId, id);
    const estados = {
      pausa: ['ABIERTA', 'PAUSADA'],
      reactivacion: ['PAUSADA', 'ABIERTA'],
      cierre: ['ABIERTA', 'CERRADA'],
    } as const;
    const [requerido, siguiente] = estados[accion];
    if (offer.estado !== requerido) {
      throw new ConflictException(
        `La oportunidad no está en estado ${requerido}.`,
      );
    }
    return this.prisma.$transaction(async (transaction) => {
      const updated = await transaction.oportunidad.update({
        where: { id },
        data: {
          estado: siguiente,
          ...(accion === 'cierre' ? { cerradaPorVacantes: false } : {}),
          version: { increment: 1 },
        },
        omit: { createdAt: true, updatedAt: true },
      });
      if (accion === 'cierre') {
        await transaction.invitacion.updateMany({
          where: { ofertaId: id, estado: 'PENDIENTE' },
          data: { estado: 'VENCIDA', fechaRespuesta: new Date() },
        });
      }
      return updated;
    });
  }

  async extenderPlazo(usuarioId: number, id: string, fechaLimite: string) {
    const offer = await this.obtenerPropia(usuarioId, id);
    const nuevaFechaLimite = fechaLimiteBolivia(fechaLimite);
    if (offer.estado === 'CERRADA' || nuevaFechaLimite <= new Date()) {
      throw new ConflictException(
        'La oportunidad debe estar activa y el plazo debe ser futuro.',
      );
    }
    return this.prisma.oportunidad.update({
      where: { id },
      data: {
        fechaLimite: nuevaFechaLimite,
        plazoRenovacionHasta: nuevaFechaLimite,
        estado: 'ABIERTA',
        cerradaPorVacantes: false,
        version: { increment: 1 },
      },
      omit: { createdAt: true, updatedAt: true },
    });
  }

  private async obtenerPropia(usuarioId: number, id: string) {
    const offer = await this.prisma.oportunidad.findUnique({
      where: { id },
      include: {
        organizacion: { select: { usuarioId: true } },
        requisitos: true,
      },
    });
    if (!offer) {
      throw new NotFoundException('La oportunidad no existe.');
    }
    if (offer.organizacion.usuarioId !== usuarioId) {
      throw new ForbiddenException(
        'La oportunidad no pertenece a tu organización.',
      );
    }
    return offer;
  }

  private async obtenerOrganizacion(usuarioId: number, verificada = false) {
    const organization = await this.prisma.organizacion.findUnique({
      where: { usuarioId },
    });
    if (!organization) {
      throw new ForbiddenException(
        'El usuario no tiene un perfil de organización.',
      );
    }
    if (verificada && organization.estadoVerificacion !== 'VERIFICADA') {
      throw new ForbiddenException(
        'La organización debe estar verificada para publicar.',
      );
    }
    return organization;
  }

  private async validarCatalogos(
    dto: Partial<CrearOportunidadDto>,
  ): Promise<void> {
    const referencias: {
      id: string;
      tipo: string;
      tipoHabilidad?: 'HABILIDAD' | 'CONOCIMIENTO';
    }[] = [];

    if (dto.tipoOportunidadId) {
      referencias.push({ id: dto.tipoOportunidadId, tipo: 'TIPO_OPORTUNIDAD' });
    }
    if (dto.modalidadId) {
      referencias.push({ id: dto.modalidadId, tipo: 'MODALIDAD' });
    }
    if (dto.ubicacionId) {
      referencias.push({ id: dto.ubicacionId, tipo: 'CIUDAD' });
    }
    for (const carreraId of dto.carreraIds ?? []) {
      referencias.push({ id: carreraId, tipo: 'CARRERA' });
    }
    for (const requisito of dto.requisitos ?? []) {
      if (requisito.habilidadId) {
        referencias.push({
          id: requisito.habilidadId,
          tipo: 'HABILIDAD',
          tipoHabilidad:
            requisito.tipo === 'CONOCIMIENTO' ? 'CONOCIMIENTO' : 'HABILIDAD',
        });
      }
    }
    for (const documento of dto.documentosSolicitados ?? []) {
      referencias.push({
        id: documento.tipoDocumentoId,
        tipo: 'TIPO_DOCUMENTO',
      });
    }

    const ids = [...new Set(referencias.map(({ id }) => id))];
    if (!ids.length) return;
    const catalogos = await this.prisma.catalogo.findMany({
      where: { id: { in: ids }, activo: true },
      select: { id: true, tipo: true, tipoHabilidad: true },
    });
    const porId = new Map(catalogos.map((catalogo) => [catalogo.id, catalogo]));
    const invalida = referencias.some((referencia) => {
      const catalogo = porId.get(referencia.id);
      return (
        !catalogo ||
        catalogo.tipo !== referencia.tipo ||
        (referencia.tipoHabilidad !== undefined &&
          catalogo.tipoHabilidad !== referencia.tipoHabilidad &&
          !(
            referencia.tipoHabilidad === 'HABILIDAD' &&
            catalogo.tipoHabilidad === null
          ))
      );
    });
    if (invalida) {
      throw new BadRequestException(
        'Uno o más identificadores de catálogo no existen, no corresponden al tipo esperado o están inactivos.',
      );
    }

    const documentoNoPermitido = (dto.documentosSolicitados ?? []).some(
      ({ tipoDocumentoId }) =>
        !IDS_DOCUMENTOS_CANDIDATO_PERMITIDOS_EN_OFERTAS.has(tipoDocumentoId),
    );
    if (documentoNoPermitido) {
      throw new BadRequestException(
        'Las ofertas solo pueden solicitar currículum vitae, carta de presentación y certificado académico.',
      );
    }

    const documentos = (dto.documentosSolicitados ?? []).map(
      ({ tipoDocumentoId }) => tipoDocumentoId,
    );
    if (new Set(documentos).size !== documentos.length) {
      throw new BadRequestException(
        'No repitas tipos de documento solicitados.',
      );
    }
  }
}
