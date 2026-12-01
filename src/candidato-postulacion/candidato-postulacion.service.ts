import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { PrismaService } from '../database/prisma.service.js';
import { PostulacionesService } from '../postulaciones/postulaciones.service.js';
import { ESTADOS_POSTULACION_ACTIVOS } from '../postulaciones/postulaciones.constants.js';
import { PostularDto } from '../postulaciones/dto/postular.dto.js';

@Injectable()
export class CandidatoPostulacionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly postulaciones: PostulacionesService,
  ) {}

  async validar(usuarioId: number, ofertaId: string) {
    const candidato = await this.obtenerCandidato(usuarioId);
    const oferta = await this.obtenerOferta(ofertaId);
    const incumple = [];
    const activeSkills = await this.prisma.catalogo.findMany({
      where: {
        id: { in: candidato.habilidadIds },
        tipo: 'HABILIDAD',
        activo: true,
      },
      select: { id: true },
    });
    const activeSkillIds = new Set(activeSkills.map((skill) => skill.id));

    for (const requisito of oferta.requisitos) {
      if (requisito.clasificacion !== 'EXCLUYENTE') continue;
      if (
        (requisito.tipo === 'HABILIDAD' || requisito.tipo === 'CONOCIMIENTO') &&
        requisito.habilidadId &&
        !activeSkillIds.has(requisito.habilidadId)
      ) {
        incumple.push({
          requisitoId: requisito.id,
          descripcion: requisito.descripcion,
        });
      } else if (
        requisito.tipo === 'ACADEMICO' &&
        oferta.carreraIds.length > 0 &&
        !oferta.abiertaATodasLasCarreras &&
        (!candidato.carreraId ||
          !oferta.carreraIds.includes(candidato.carreraId))
      ) {
        incumple.push({
          requisitoId: requisito.id,
          descripcion: requisito.descripcion,
        });
      }
    }

    const faltaCompletar: { campo: string; mensaje: string }[] = [];
    const agregarFalta = (campo: string, mensaje: string) =>
      faltaCompletar.push({ campo, mensaje });

    if (!candidato.nombres.trim()) {
      agregarFalta('nombres', 'Completa tus nombres.');
    }
    if (!candidato.apellidos.trim()) {
      agregarFalta('apellidos', 'Completa tus apellidos.');
    }
    if (!candidato.telefono?.trim()) {
      agregarFalta('telefono', 'Completa tu teléfono.');
    }

    const catalogosRequeridos = [
      {
        id: candidato.universidadId,
        tipo: 'UNIVERSIDAD',
        campo: 'universidadId',
        mensaje: 'Selecciona una universidad activa del catálogo.',
      },
      {
        id: candidato.carreraId,
        tipo: 'CARRERA',
        campo: 'carreraId',
        mensaje: 'Selecciona una carrera activa del catálogo.',
      },
      {
        id: candidato.ciudadId,
        tipo: 'CIUDAD',
        campo: 'ciudadId',
        mensaje: 'Selecciona una ciudad activa del catálogo.',
      },
    ] as const;
    const catalogosConId = catalogosRequeridos.filter(
      (catalogo) => catalogo.id,
    );
    const opcionesCatalogo = catalogosConId.length
      ? await this.prisma.catalogo.findMany({
          where: {
            OR: catalogosConId.map((catalogo) => ({
              id: catalogo.id!,
              tipo: catalogo.tipo,
              activo: true,
            })),
          },
          select: { id: true, tipo: true },
        })
      : [];
    for (const catalogo of catalogosRequeridos) {
      if (
        !catalogo.id ||
        !opcionesCatalogo.some(
          (opcion) =>
            opcion.id === catalogo.id && opcion.tipo === catalogo.tipo,
        )
      ) {
        agregarFalta(catalogo.campo, catalogo.mensaje);
      }
    }

    if (!activeSkillIds.size) {
      agregarFalta(
        'habilidadIds',
        'Selecciona al menos una habilidad activa del catálogo.',
      );
    }

    const anioActual = new Date().getFullYear();
    if (!candidato.estadoAcademico) {
      agregarFalta('estadoAcademico', 'Selecciona tu estado académico.');
    } else if (candidato.estadoAcademico === 'ESTUDIANTE_ACTIVO') {
      if (!candidato.periodoTipo) {
        agregarFalta('periodoTipo', 'Selecciona semestre o año.');
      }
      const limitePeriodo = candidato.periodoTipo === 'SEMESTRE' ? 12 : 6;
      if (
        candidato.periodoNumero === null ||
        candidato.periodoNumero < 1 ||
        candidato.periodoNumero > limitePeriodo
      ) {
        agregarFalta(
          'periodoNumero',
          candidato.periodoTipo === 'SEMESTRE'
            ? 'Indica un semestre entre 1 y 12.'
            : 'Indica un año de estudio entre 1 y 6.',
        );
      }
    } else if (
      candidato.estadoAcademico === 'EGRESADO' &&
      (!candidato.anioEgreso ||
        candidato.anioEgreso < 2020 ||
        candidato.anioEgreso > anioActual)
    ) {
      agregarFalta(
        'anioEgreso',
        `Indica un año de egreso entre 2020 y ${anioActual}.`,
      );
    } else if (
      candidato.estadoAcademico === 'TITULADO' &&
      (!candidato.anioTitulacion ||
        candidato.anioTitulacion < 2020 ||
        candidato.anioTitulacion > anioActual)
    ) {
      agregarFalta(
        'anioTitulacion',
        `Indica un año de titulación entre 2020 y ${anioActual}.`,
      );
    }

    const itemsPerfil = await this.prisma.itemPerfil.findMany({
      where: {
        candidatoId: candidato.id,
        tipo: { in: ['EXPERIENCIA', 'PROYECTO', 'VOLUNTARIADO'] },
      },
      select: { tipo: true },
    });
    if (candidato.experienciaEstado === 'SIN_RESPONDER') {
      faltaCompletar.push({
        campo: 'experiencia',
        mensaje: 'Responde la sección Experiencia en tu perfil.',
      });
    } else if (
      candidato.experienciaEstado === 'TIENE' &&
      !itemsPerfil.some((item) => item.tipo === 'EXPERIENCIA')
    ) {
      agregarFalta(
        'experiencia',
        'Agrega al menos un registro de experiencia o responde que no tienes.',
      );
    }
    if (candidato.proyectosEstado === 'SIN_RESPONDER') {
      agregarFalta('proyectos', 'Responde la sección Proyectos en tu perfil.');
    } else if (
      candidato.proyectosEstado === 'TIENE' &&
      !itemsPerfil.some((item) => item.tipo === 'PROYECTO')
    ) {
      agregarFalta(
        'proyectos',
        'Agrega al menos un proyecto o responde que no tienes.',
      );
    }
    if (candidato.voluntariadoEstado === 'SIN_RESPONDER') {
      agregarFalta(
        'voluntariado',
        'Responde la sección Voluntariado en tu perfil.',
      );
    } else if (
      candidato.voluntariadoEstado === 'TIENE' &&
      !itemsPerfil.some((item) => item.tipo === 'VOLUNTARIADO')
    ) {
      agregarFalta(
        'voluntariado',
        'Agrega al menos un registro de voluntariado o responde que no tienes.',
      );
    }
    return {
      cumple: incumple.length === 0 && faltaCompletar.length === 0,
      incumple,
      faltaCompletar,
    };
  }

  async postular(usuarioId: number, ofertaId: string, dto: PostularDto) {
    const candidato = await this.obtenerCandidato(usuarioId);
    const oferta = await this.obtenerOferta(ofertaId);
    const report = await this.prisma.denuncia.findFirst({
      where: {
        tipo: 'CANDIDATO',
        candidatoId: candidato.id,
        organizacionDenuncianteId: oferta.organizacion.id,
        estado: { in: ['PENDIENTE', 'EN_INVESTIGACION'] },
      },
      select: { id: true },
    });
    if (report) {
      throw new ForbiddenException(
        'No puedes postular a una organización que te denunció mientras se revisa el caso.',
      );
    }
    const validacion = await this.validar(usuarioId, ofertaId);
    if (validacion.faltaCompletar.length) {
      throw new UnprocessableEntityException({
        error: 'PERFIL_INCOMPLETO',
        mensaje: 'Completa tu perfil antes de postular.',
        detalles: validacion.faltaCompletar,
      });
    }
    if (validacion.incumple.length) {
      throw new UnprocessableEntityException({
        error: 'REQUISITO_EXCLUYENTE_INCUMPLIDO',
        mensaje: 'No cumples un requisito excluyente.',
        detalles: validacion.incumple,
      });
    }
    const documents = await this.prisma.documento.findMany({
      where: { id: { in: dto.documentoIds }, candidatoId: candidato.id },
    });
    if (documents.length !== new Set(dto.documentoIds).size) {
      throw new ForbiddenException(
        'Uno o más documentos no pertenecen al candidato.',
      );
    }
    if (dto.documentoIds.length !== new Set(dto.documentoIds).size) {
      throw new ConflictException(
        'No puedes adjuntar el mismo documento más de una vez.',
      );
    }
    const sentDocumentTypes = new Set(
      documents.map((document) => document.tipoDocumentoId),
    );
    const requestedDocumentTypes = new Set(
      oferta.documentosSolicitados.map((document) => document.tipoDocumentoId),
    );
    const unsolicitedDocument = documents.find(
      (document) => !requestedDocumentTypes.has(document.tipoDocumentoId),
    );
    if (unsolicitedDocument) {
      throw new ConflictException(
        'Solo puedes adjuntar documentos solicitados por la oportunidad.',
      );
    }
    const missingRequired = oferta.documentosSolicitados.filter(
      (document) =>
        document.obligatorio &&
        !sentDocumentTypes.has(document.tipoDocumentoId),
    );
    if (missingRequired.length) {
      throw new ConflictException(
        'Falta adjuntar uno o más documentos obligatorios.',
      );
    }

    try {
      return await this.prisma.$transaction(
        async (transaction) => {
          const existing = await transaction.aplicacion.findFirst({
            where: {
              candidatoId: candidato.id,
              ofertaId,
            },
            select: { id: true },
          });
          if (existing) {
            throw new ConflictException(
              'Ya registraste una postulación para esta oportunidad; solo se permite una histórica.',
            );
          }

          const invitation = await transaction.invitacion.findFirst({
            where: {
              candidatoId: candidato.id,
              ofertaId,
              estado: 'PENDIENTE',
            },
            select: { id: true },
          });
          const datosEnviados = {
            nombres: candidato.nombres,
            apellidos: candidato.apellidos,
            telefono: candidato.telefono,
            universidadId: candidato.universidadId,
            carreraId: candidato.carreraId,
            ciudadId: candidato.ciudadId,
            estadoAcademico: candidato.estadoAcademico,
            periodoTipo: candidato.periodoTipo,
            periodoNumero: candidato.periodoNumero,
            anioEgreso: candidato.anioEgreso,
            anioTitulacion: candidato.anioTitulacion,
            habilidadIds: candidato.habilidadIds,
            otrasHabilidades: candidato.otrasHabilidades,
          };
          const application = await transaction.aplicacion.create({
            data: {
              candidatoId: candidato.id,
              ofertaId,
              invitacionId: invitation?.id,
              estado: 'ENVIADA',
              versionOferta: oferta.version,
              datosEnviados,
              origen: invitation ? 'INVITACION' : 'DIRECTA',
              historial: {
                create: {
                  estadoNuevo: 'ENVIADA',
                  cambiadoPorId: usuarioId,
                },
              },
              documentos: {
                create: documents.map((document) => ({
                  tipoDocumentoId: document.tipoDocumentoId,
                  nombreArchivo: document.nombreArchivo,
                  rutaCopia: document.rutaAlmacenamiento,
                })),
              },
            },
            include: {
              documentos: {
                select: {
                  id: true,
                  tipoDocumentoId: true,
                  nombreArchivo: true,
                  fechaEnvio: true,
                },
              },
            },
          });

          if (invitation) {
            await transaction.invitacion.update({
              where: { id: invitation.id },
              data: { estado: 'ACEPTADA', fechaRespuesta: new Date() },
            });
          }
          await transaction.notificacion.create({
            data: {
              usuarioId: oferta.organizacion.usuarioId,
              tipo: 'NUEVA_POSTULACION',
              mensaje: `Nueva postulación para «${oferta.titulo}».`,
              enlace: `/postulaciones/${application.id}`,
            },
          });
          await transaction.notificacion.create({
            data: {
              usuarioId,
              tipo: 'POSTULACION_ENVIADA',
              mensaje: `Tu postulación a «${oferta.titulo}» fue enviada.`,
              enlace: `/postulaciones/${application.id}`,
            },
          });
          return application;
        },
        { isolationLevel: 'Serializable' },
      );
    } catch (error: unknown) {
      if (
        this.esErrorPrisma(error, 'P2034') ||
        this.esErrorPrisma(error, 'P2002')
      ) {
        throw new ConflictException(
          'Ya registraste una postulación para esta oportunidad; solo se permite una histórica.',
        );
      }
      throw error;
    }
  }

  async listarPropias(usuarioId: number, page = 1, size = 20) {
    const candidato = await this.obtenerCandidato(usuarioId);
    const where = { candidatoId: candidato.id };
    const [content, totalElements] = await this.prisma.$transaction([
      this.prisma.aplicacion.findMany({
        where,
        include: {
          oferta: {
            select: {
              id: true,
              titulo: true,
              organizacion: { select: { razonSocial: true } },
            },
          },
        },
        orderBy: { fechaPostulacion: 'desc' },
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

  async retirar(usuarioId: number, id: string) {
    const application = await this.postulaciones.obtener(usuarioId, id);
    if (application.candidato.usuarioId !== usuarioId) {
      throw new ForbiddenException(
        'Solo el candidato puede retirar su postulación.',
      );
    }
    await this.postulaciones.validarProcesamiento(id);
    if (
      !ESTADOS_POSTULACION_ACTIVOS.includes(application.estado) ||
      application.estado === 'SELECCIONADA'
    ) {
      throw new ConflictException(
        'Solo se puede retirar una postulación activa no seleccionada.',
      );
    }
    return this.prisma.$transaction(async (transaction) => {
      const changed = await transaction.aplicacion.updateMany({
        where: {
          id,
          estado: {
            in: ESTADOS_POSTULACION_ACTIVOS.filter(
              (state) => state !== 'SELECCIONADA',
            ),
          },
        },
        data: { estado: 'RETIRADA' },
      });
      if (!changed.count) {
        throw new ConflictException(
          'La postulación ya no está disponible para retirarse.',
        );
      }
      await transaction.historialEstadoPostulacion.create({
        data: {
          postulacionId: id,
          estadoAnterior: application.estado,
          estadoNuevo: 'RETIRADA',
          cambiadoPorId: usuarioId,
        },
      });
      return { mensaje: 'Postulación retirada y conservada en el historial.' };
    });
  }

  async aceptarOferta(usuarioId: number, id: string) {
    const application = await this.postulaciones.obtener(usuarioId, id);
    if (application.candidato.usuarioId !== usuarioId) {
      throw new ForbiddenException(
        'Solo el candidato puede aceptar la oportunidad.',
      );
    }
    await this.postulaciones.validarProcesamiento(id);
    if (application.estado !== 'SELECCIONADA') {
      throw new ConflictException('La postulación debe estar seleccionada.');
    }
    return this.prisma.$transaction(async (transaction) => {
      const changed = await transaction.aplicacion.updateMany({
        where: { id, estado: 'SELECCIONADA' },
        data: { estado: 'ACEPTADA' },
      });
      if (!changed.count) {
        throw new ConflictException('La postulación ya fue actualizada.');
      }
      const updated = await transaction.aplicacion.findUniqueOrThrow({
        where: { id },
      });
      await transaction.historialEstadoPostulacion.create({
        data: {
          postulacionId: id,
          estadoAnterior: 'SELECCIONADA',
          estadoNuevo: 'ACEPTADA',
          cambiadoPorId: usuarioId,
        },
      });
      await transaction.notificacion.create({
        data: {
          usuarioId: application.oferta.organizacion.usuarioId,
          tipo: 'ESTADO_DE_POSTULACION',
          mensaje: 'Un candidato aceptó la oportunidad seleccionada.',
          enlace: `/postulaciones/${id}`,
        },
      });
      return updated;
    });
  }

  async rechazarOferta(usuarioId: number, id: string) {
    const application = await this.postulaciones.obtener(usuarioId, id);
    if (application.candidato.usuarioId !== usuarioId) {
      throw new ForbiddenException(
        'Solo el candidato puede rechazar la oferta.',
      );
    }
    await this.postulaciones.validarProcesamiento(id);
    if (application.estado !== 'SELECCIONADA') {
      throw new ConflictException('La postulación debe estar seleccionada.');
    }
    return this.prisma.$transaction(async (transaction) => {
      const changed = await transaction.aplicacion.updateMany({
        where: { id, estado: 'SELECCIONADA' },
        data: { estado: 'RECHAZO_LA_OFERTA' },
      });
      if (!changed.count)
        throw new ConflictException('La postulación ya fue actualizada.');
      const updated = await transaction.aplicacion.findUniqueOrThrow({
        where: { id },
      });
      await transaction.historialEstadoPostulacion.create({
        data: {
          postulacionId: id,
          estadoAnterior: 'SELECCIONADA',
          estadoNuevo: 'RECHAZO_LA_OFERTA',
          cambiadoPorId: usuarioId,
        },
      });
      const ofertaActualizada = await transaction.oportunidad.updateMany({
        where: {
          id: application.ofertaId,
          vacantesCubiertas: { gt: 0 },
        },
        data: {
          vacantesCubiertas: { decrement: 1 },
          ...(application.oferta.cerradaPorVacantes
            ? {
                estado:
                  application.oferta.fechaLimite > new Date()
                    ? 'ABIERTA'
                    : 'CERRADA',
                cerradaPorVacantes: false,
              }
            : {}),
        },
      });
      if (!ofertaActualizada.count) {
        throw new ConflictException('No hay una vacante cubierta que liberar.');
      }
      await transaction.notificacion.create({
        data: {
          usuarioId: application.oferta.organizacion.usuarioId,
          tipo: 'RECHAZO_DE_OFERTA',
          mensaje: 'Un candidato rechazó la oferta seleccionada.',
          enlace: `/ofertas/${application.ofertaId}`,
        },
      });
      return updated;
    });
  }

  private async obtenerCandidato(usuarioId: number) {
    const candidate = await this.prisma.candidato.findUnique({
      where: { usuarioId },
    });
    if (!candidate)
      throw new ForbiddenException('Solo los candidatos pueden postular.');
    return candidate;
  }

  private async obtenerOferta(id: string) {
    const offer = await this.prisma.oportunidad.findUnique({
      where: { id },
      include: {
        organizacion: {
          select: {
            id: true,
            usuarioId: true,
            estadoVerificacion: true,
            usuario: { select: { estadoCuenta: true } },
          },
        },
        requisitos: true,
        documentosSolicitados: true,
      },
    });
    if (!offer) throw new NotFoundException('La oportunidad no existe.');
    if (
      offer.estado !== 'ABIERTA' ||
      offer.suspendidaPorModeracion ||
      offer.fechaLimite <= new Date() ||
      offer.organizacion.estadoVerificacion !== 'VERIFICADA' ||
      offer.organizacion.usuario.estadoCuenta !== 'ACTIVA'
    ) {
      throw new ConflictException(
        'La oportunidad no está abierta a postulaciones.',
      );
    }
    return offer;
  }

  private esErrorPrisma(error: unknown, code: string): boolean {
    return (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      error.code === code
    );
  }
}
