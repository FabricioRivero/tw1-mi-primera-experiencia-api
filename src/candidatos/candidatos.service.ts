import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type {
  RespuestaSeccion,
  TipoItemPerfil,
} from '../generated/prisma/enums.js';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../database/prisma.service.js';
import {
  ActualizarPerfilCandidatoDto,
  ActualizarOtrasHabilidadesCandidatoDto,
  AgregarHabilidadCandidatoDto,
} from './dto/actualizar-perfil-candidato.dto.js';
import {
  CrearDocumentoSimuladoDto,
  ItemPerfilDto,
} from './dto/item-perfil.dto.js';

const SECCIONES: Record<
  string,
  {
    tipo: TipoItemPerfil;
    campo: 'experienciaEstado' | 'proyectosEstado' | 'voluntariadoEstado';
  }
> = {
  experiencia: { tipo: 'EXPERIENCIA', campo: 'experienciaEstado' },
  proyectos: { tipo: 'PROYECTO', campo: 'proyectosEstado' },
  voluntariado: { tipo: 'VOLUNTARIADO', campo: 'voluntariadoEstado' },
};

const PERFIL_CANDIDATO_INCLUDE = {
  usuario: { select: { email: true } },
  items: {
    select: { id: true, candidatoId: true, tipo: true, datos: true },
  },
  documentos: {
    select: {
      id: true,
      nombreArchivo: true,
      formato: true,
      tamanioBytes: true,
      fechaCarga: true,
      tipoDocumentoId: true,
    },
  },
} satisfies Prisma.CandidatoInclude;

type PerfilCandidato = Prisma.CandidatoGetPayload<{
  include: typeof PERFIL_CANDIDATO_INCLUDE;
}>;

@Injectable()
export class CandidatosService {
  constructor(private readonly prisma: PrismaService) {}

  async obtenerPerfil(usuarioId: number) {
    const candidato = await this.prisma.candidato.findUnique({
      where: { usuarioId },
      include: PERFIL_CANDIDATO_INCLUDE,
    });
    if (!candidato) {
      throw new NotFoundException(
        'No existe un perfil para el usuario autenticado.',
      );
    }

    return this.serializarPerfil(candidato);
  }

  async listarPerfilesVisibles(
    usuarioId: number,
    q: string | undefined,
    page: number,
    size: number,
  ) {
    await this.verificarOrganizacionVerificada(usuarioId);
    const where = {
      ...(q
        ? {
            OR: [
              { nombres: { contains: q, mode: 'insensitive' as const } },
              { apellidos: { contains: q, mode: 'insensitive' as const } },
            ],
          }
        : {}),
      usuario: { estadoCuenta: 'ACTIVA' as const },
    };
    const [candidatos, totalElements] = await this.prisma.$transaction([
      this.prisma.candidato.findMany({
        where,
        include: PERFIL_CANDIDATO_INCLUDE,
        orderBy: [{ apellidos: 'asc' }, { nombres: 'asc' }],
        skip: (page - 1) * size,
        take: size,
      }),
      this.prisma.candidato.count({ where }),
    ]);

    return {
      content: candidatos.map((candidato) => this.serializarPerfil(candidato)),
      page,
      size,
      totalElements,
      totalPages: Math.ceil(totalElements / size),
    };
  }

  async actualizarPerfil(usuarioId: number, dto: ActualizarPerfilCandidatoDto) {
    const candidato = await this.prisma.candidato.findUnique({
      where: { usuarioId },
    });
    if (!candidato) {
      throw new NotFoundException(
        'No existe un perfil para el usuario autenticado.',
      );
    }

    const estadoAcademico = dto.estadoAcademico ?? candidato.estadoAcademico;
    const estadoCambio =
      dto.estadoAcademico !== undefined &&
      dto.estadoAcademico !== candidato.estadoAcademico;
    const periodoTipo = estadoCambio
      ? dto.periodoTipo
      : (dto.periodoTipo ?? candidato.periodoTipo);
    const periodoNumero = estadoCambio
      ? dto.periodoNumero
      : (dto.periodoNumero ?? candidato.periodoNumero);

    if (
      periodoTipo === 'SEMESTRE' &&
      periodoNumero !== undefined &&
      periodoNumero !== null &&
      periodoNumero > 12
    ) {
      throw new BadRequestException(
        'El período debe estar entre 1 y 12 semestres.',
      );
    }
    if (
      periodoTipo === 'ANIO' &&
      periodoNumero !== undefined &&
      periodoNumero !== null &&
      periodoNumero > 6
    ) {
      throw new BadRequestException('El período debe estar entre 1 y 6 años.');
    }
    if (
      estadoAcademico === 'ESTUDIANTE_ACTIVO' &&
      (dto.anioEgreso !== undefined || dto.anioTitulacion !== undefined)
    ) {
      throw new BadRequestException(
        'Un estudiante activo debe indicar su período actual, no un año de egreso o titulación.',
      );
    }
    if (
      estadoAcademico === 'EGRESADO' &&
      (dto.periodoTipo !== undefined ||
        dto.periodoNumero !== undefined ||
        dto.anioTitulacion !== undefined)
    ) {
      throw new BadRequestException(
        'Un egresado debe indicar su año de egreso.',
      );
    }
    if (
      estadoAcademico === 'TITULADO' &&
      (dto.periodoTipo !== undefined ||
        dto.periodoNumero !== undefined ||
        dto.anioEgreso !== undefined)
    ) {
      throw new BadRequestException(
        'Una persona titulada debe indicar su año de titulación.',
      );
    }

    const catalogs = [
      { id: dto.universidadId, tipo: 'UNIVERSIDAD', campo: 'universidad' },
      { id: dto.carreraId, tipo: 'CARRERA', campo: 'carrera' },
      { id: dto.ciudadId, tipo: 'CIUDAD', campo: 'ciudad' },
    ] as const;
    for (const catalog of catalogs) {
      if (!catalog.id) continue;
      const activeOption = await this.prisma.catalogo.findFirst({
        where: {
          id: catalog.id,
          tipo: catalog.tipo,
          activo: true,
        },
        select: { id: true },
      });
      if (!activeOption) {
        throw new BadRequestException(
          `Selecciona una opción activa del catálogo de ${catalog.campo}.`,
        );
      }
    }

    const data: Prisma.CandidatoUpdateInput = {
      nombres: dto.nombres?.trim(),
      apellidos: dto.apellidos?.trim(),
      telefono: dto.telefono?.trim(),
      universidadId: dto.universidadId,
      carreraId: dto.carreraId,
      estadoAcademico: dto.estadoAcademico,
      periodoTipo: dto.periodoTipo,
      periodoNumero: dto.periodoNumero,
      anioEgreso: dto.anioEgreso,
      anioTitulacion: dto.anioTitulacion,
      ciudadId: dto.ciudadId,
    };
    if (estadoCambio) {
      data.periodoTipo = null;
      data.periodoNumero = null;
      data.anioEgreso = null;
      data.anioTitulacion = null;
      if (estadoAcademico === 'ESTUDIANTE_ACTIVO') {
        data.periodoTipo = dto.periodoTipo ?? null;
        data.periodoNumero = dto.periodoNumero ?? null;
      } else if (estadoAcademico === 'EGRESADO') {
        data.anioEgreso = dto.anioEgreso ?? null;
      } else if (estadoAcademico === 'TITULADO') {
        data.anioTitulacion = dto.anioTitulacion ?? null;
      }
    }

    return this.prisma.candidato.update({
      where: { id: candidato.id },
      data,
      select: {
        id: true,
        nombres: true,
        apellidos: true,
        telefono: true,
        universidadId: true,
        carreraId: true,
        estadoAcademico: true,
        periodoTipo: true,
        periodoNumero: true,
        anioEgreso: true,
        anioTitulacion: true,
        ciudadId: true,
        habilidadIds: true,
        otrasHabilidades: true,
        experienciaEstado: true,
        proyectosEstado: true,
        voluntariadoEstado: true,
      },
    });
  }

  async agregarHabilidad(usuarioId: number, dto: AgregarHabilidadCandidatoDto) {
    const candidato = await this.prisma.candidato.findUnique({
      where: { usuarioId },
      select: { id: true, habilidadIds: true },
    });
    if (!candidato) {
      throw new NotFoundException(
        'No existe un perfil para el usuario autenticado.',
      );
    }

    const habilidad = await this.prisma.catalogo.findFirst({
      where: {
        id: dto.habilidadId,
        tipo: 'HABILIDAD',
        activo: true,
      },
      select: { id: true, nombre: true, tipoHabilidad: true },
    });
    if (!habilidad) {
      throw new BadRequestException('La habilidad no existe o está inactiva.');
    }
    if (candidato.habilidadIds.includes(habilidad.id)) {
      throw new ConflictException('La habilidad ya está agregada al perfil.');
    }

    await this.prisma.candidato.update({
      where: { id: candidato.id },
      data: { habilidadIds: { push: habilidad.id } },
    });
    return this.obtenerHabilidadesCandidato(candidato.id);
  }

  async eliminarHabilidad(usuarioId: number, habilidadId: string) {
    const candidato = await this.prisma.candidato.findUnique({
      where: { usuarioId },
      select: { id: true, habilidadIds: true },
    });
    if (!candidato) {
      throw new NotFoundException(
        'No existe un perfil para el usuario autenticado.',
      );
    }
    if (!candidato.habilidadIds.includes(habilidadId)) {
      throw new NotFoundException(
        'La habilidad no está agregada al perfil del candidato.',
      );
    }

    await this.prisma.candidato.update({
      where: { id: candidato.id },
      data: {
        habilidadIds: candidato.habilidadIds.filter((id) => id !== habilidadId),
      },
    });
    return this.obtenerHabilidadesCandidato(candidato.id);
  }

  async eliminarOtrasHabilidades(usuarioId: number) {
    const candidato = await this.buscarCandidato(usuarioId);
    await this.prisma.candidato.update({
      where: { id: candidato.id },
      data: { otrasHabilidades: null },
    });
    return { mensaje: 'Texto libre de habilidades eliminado.' };
  }

  async actualizarOtrasHabilidades(
    usuarioId: number,
    dto: ActualizarOtrasHabilidadesCandidatoDto,
  ) {
    const candidato = await this.buscarCandidato(usuarioId);
    if (dto.otrasHabilidades === undefined) {
      throw new BadRequestException(
        'Envía otrasHabilidades para actualizar el texto libre.',
      );
    }

    await this.prisma.candidato.update({
      where: { id: candidato.id },
      data: { otrasHabilidades: dto.otrasHabilidades?.trim() ?? null },
    });
    return this.obtenerHabilidadesCandidato(candidato.id);
  }

  private async obtenerHabilidadesCandidato(candidatoId: string) {
    const perfil = await this.prisma.candidato.findUniqueOrThrow({
      where: { id: candidatoId },
      select: { habilidadIds: true, otrasHabilidades: true },
    });
    const activas = await this.prisma.catalogo.findMany({
      where: {
        id: { in: perfil.habilidadIds },
        tipo: 'HABILIDAD',
        activo: true,
      },
      select: { id: true, nombre: true, tipoHabilidad: true },
      orderBy: { nombre: 'asc' },
    });
    return {
      habilidades: activas.map((item) => ({
        id: item.id,
        nombre: item.nombre,
        tipo: item.tipoHabilidad ?? 'HABILIDAD',
      })),
      otrasHabilidades: perfil.otrasHabilidades,
    };
  }

  async actualizarRespuestaSeccion(
    usuarioId: number,
    seccion: string,
    respuesta: RespuestaSeccion,
  ) {
    const configuracion = this.obtenerSeccion(seccion);
    const candidato = await this.buscarCandidato(usuarioId);
    await this.prisma.$transaction(async (transaction) => {
      await transaction.candidato.update({
        where: { id: candidato.id },
        data: { [configuracion.campo]: respuesta },
      });
      if (respuesta === 'NINGUNA') {
        const totalItems = await transaction.itemPerfil.count({
          where: { candidatoId: candidato.id, tipo: configuracion.tipo },
        });
        if (totalItems > 0) {
          throw new ConflictException(
            `Elimina primero los registros de ${seccion} con DELETE /api/v1/candidatos/me/${seccion}/{itemId} o todos con DELETE /api/v1/candidatos/me/${seccion}.`,
          );
        }
      }
    });
    return { seccion, respuesta };
  }

  async listarItems(usuarioId: number, seccion: string) {
    const config = this.obtenerSeccion(seccion);
    const candidate = await this.buscarCandidato(usuarioId);
    return this.prisma.itemPerfil.findMany({
      where: { candidatoId: candidate.id, tipo: config.tipo },
      orderBy: { createdAt: 'desc' },
      select: { id: true, candidatoId: true, tipo: true, datos: true },
    });
  }

  async crearItem(usuarioId: number, seccion: string, dto: ItemPerfilDto) {
    const config = this.obtenerSeccion(seccion);
    const candidate = await this.buscarCandidato(usuarioId);
    this.validarItem(seccion, dto);
    const data = this.serializarItem(dto);
    return this.prisma.$transaction(async (transaction) => {
      const seccionActualizada = await transaction.candidato.updateMany({
        where: { id: candidate.id, [config.campo]: 'TIENE' },
        data: { [config.campo]: 'TIENE' },
      });
      if (seccionActualizada.count === 0) {
        throw new ConflictException(
          `Primero indica que tienes ${seccion} con PATCH /api/v1/candidatos/me/${seccion} y respuesta TIENE.`,
        );
      }
      const item = await transaction.itemPerfil.create({
        data: { candidatoId: candidate.id, tipo: config.tipo, datos: data },
        select: { id: true, candidatoId: true, tipo: true, datos: true },
      });
      return item;
    });
  }

  async actualizarItem(
    usuarioId: number,
    seccion: string,
    itemId: string,
    dto: ItemPerfilDto,
  ) {
    const config = this.obtenerSeccion(seccion);
    const candidate = await this.buscarCandidato(usuarioId);
    const item = await this.prisma.itemPerfil.findFirst({
      where: { id: itemId, candidatoId: candidate.id, tipo: config.tipo },
    });
    if (!item)
      throw new NotFoundException(
        'El elemento no existe o no pertenece al candidato.',
      );
    const current =
      typeof item.datos === 'object' &&
      item.datos !== null &&
      !Array.isArray(item.datos)
        ? item.datos
        : {};
    return this.prisma.itemPerfil.update({
      where: { id: itemId },
      data: { datos: { ...current, ...this.serializarItem(dto) } },
      select: { id: true, candidatoId: true, tipo: true, datos: true },
    });
  }

  async eliminarItem(usuarioId: number, seccion: string, itemId: string) {
    const config = this.obtenerSeccion(seccion);
    const candidate = await this.buscarCandidato(usuarioId);
    const item = await this.prisma.itemPerfil.findFirst({
      where: { id: itemId, candidatoId: candidate.id, tipo: config.tipo },
      select: { id: true },
    });
    if (!item)
      throw new NotFoundException(
        'El elemento no existe o no pertenece al candidato.',
      );
    await this.prisma.itemPerfil.delete({ where: { id: item.id } });
    return { mensaje: 'Elemento eliminado.' };
  }

  async eliminarItems(usuarioId: number, seccion: string) {
    const config = this.obtenerSeccion(seccion);
    const candidate = await this.buscarCandidato(usuarioId);
    const result = await this.prisma.itemPerfil.deleteMany({
      where: { candidatoId: candidate.id, tipo: config.tipo },
    });
    return {
      mensaje: `Registros de ${seccion} eliminados.`,
      eliminados: result.count,
    };
  }

  async listarDocumentos(usuarioId: number) {
    const candidate = await this.buscarCandidato(usuarioId);
    return this.prisma.documento.findMany({
      where: { candidatoId: candidate.id },
      orderBy: { fechaCarga: 'desc' },
      select: {
        id: true,
        tipoDocumentoId: true,
        nombreArchivo: true,
        formato: true,
        tamanioBytes: true,
        fechaCarga: true,
      },
    });
  }

  async crearDocumento(usuarioId: number, dto: CrearDocumentoSimuladoDto) {
    const candidate = await this.buscarCandidato(usuarioId);
    const documentType = await this.prisma.catalogo.findFirst({
      where: {
        id: dto.tipoDocumentoId,
        tipo: 'TIPO_DOCUMENTO',
        activo: true,
      },
      select: { id: true, nombre: true },
    });
    if (!documentType)
      throw new BadRequestException(
        'El tipo de documento no existe o está inactivo.',
      );
    const nombreArchivo = this.validarNombrePdf(dto.nombreArchivo);
    const esCV = this.esTipoCurriculum(documentType.nombre);
    const data = {
      tipoDocumentoId: documentType.id,
      nombreArchivo,
      rutaAlmacenamiento: `simulado://documentos/${candidate.id}/${Date.now()}-${nombreArchivo}`,
      tamanioBytes: 120_000,
      formato: 'pdf',
      esCV,
      candidatoId: candidate.id,
    };
    return this.prisma.$transaction(async (transaction) => {
      await this.validarTipoDocumentoDisponible(
        transaction,
        candidate.id,
        documentType.id,
      );
      if (esCV) {
        await transaction.documento.updateMany({
          where: { candidatoId: candidate.id, esCV: true },
          data: { esCV: false },
        });
      }
      return transaction.documento.create({
        data,
        select: {
          id: true,
          tipoDocumentoId: true,
          nombreArchivo: true,
          formato: true,
          tamanioBytes: true,
          fechaCarga: true,
        },
      });
    });
  }

  async reemplazarDocumento(
    usuarioId: number,
    docId: string,
    dto: CrearDocumentoSimuladoDto,
  ) {
    const candidate = await this.buscarCandidato(usuarioId);
    const document = await this.prisma.documento.findFirst({
      where: { id: docId, candidatoId: candidate.id },
    });
    if (!document)
      throw new NotFoundException(
        'El documento no existe o no pertenece al candidato.',
      );
    const documentType = await this.prisma.catalogo.findFirst({
      where: { id: dto.tipoDocumentoId, tipo: 'TIPO_DOCUMENTO', activo: true },
      select: { id: true, nombre: true },
    });
    if (!documentType)
      throw new BadRequestException(
        'El tipo de documento no existe o está inactivo.',
      );
    const nombreArchivo = this.validarNombrePdf(dto.nombreArchivo);
    const esCV = this.esTipoCurriculum(documentType.nombre);
    return this.prisma.$transaction(async (transaction) => {
      await this.validarTipoDocumentoDisponible(
        transaction,
        candidate.id,
        documentType.id,
        docId,
      );
      if (esCV) {
        await transaction.documento.updateMany({
          where: { candidatoId: candidate.id, esCV: true, id: { not: docId } },
          data: { esCV: false },
        });
      }
      return transaction.documento.update({
        where: { id: docId },
        data: {
          tipoDocumentoId: documentType.id,
          nombreArchivo,
          rutaAlmacenamiento: `simulado://documentos/${candidate.id}/${Date.now()}-${nombreArchivo}`,
          tamanioBytes: 120_000,
          formato: 'pdf',
          esCV,
          fechaCarga: new Date(),
        },
        select: {
          id: true,
          tipoDocumentoId: true,
          nombreArchivo: true,
          formato: true,
          tamanioBytes: true,
          fechaCarga: true,
        },
      });
    });
  }

  async eliminarDocumento(usuarioId: number, docId: string) {
    const candidate = await this.buscarCandidato(usuarioId);
    const result = await this.prisma.documento.deleteMany({
      where: { id: docId, candidatoId: candidate.id },
    });
    if (!result.count)
      throw new NotFoundException(
        'El documento no existe o no pertenece al candidato.',
      );
    return { mensaje: 'Documento eliminado.' };
  }

  async obtenerPerfilVisible(usuarioId: number, candidatoId: string) {
    await this.verificarOrganizacionVerificada(usuarioId);
    const candidate = await this.prisma.candidato.findFirst({
      where: {
        id: candidatoId,
        usuario: { estadoCuenta: 'ACTIVA' },
      },
      include: PERFIL_CANDIDATO_INCLUDE,
    });
    if (!candidate) throw new NotFoundException('El candidato no existe.');

    return this.serializarPerfil(candidate);
  }

  private serializarPerfil(candidato: PerfilCandidato) {
    return {
      id: candidato.id,
      correo: candidato.usuario.email,
      nombres: candidato.nombres,
      apellidos: candidato.apellidos,
      telefono: candidato.telefono,
      universidadId: candidato.universidadId,
      carreraId: candidato.carreraId,
      estadoAcademico: candidato.estadoAcademico,
      periodoTipo: candidato.periodoTipo,
      periodoNumero: candidato.periodoNumero,
      anioEgreso: candidato.anioEgreso,
      anioTitulacion: candidato.anioTitulacion,
      ciudadId: candidato.ciudadId,
      habilidades: candidato.habilidadIds,
      otrasHabilidades: candidato.otrasHabilidades,
      experiencia: {
        respuesta: candidato.experienciaEstado,
        items: candidato.items.filter((item) => item.tipo === 'EXPERIENCIA'),
      },
      proyectos: {
        respuesta: candidato.proyectosEstado,
        items: candidato.items.filter((item) => item.tipo === 'PROYECTO'),
      },
      voluntariado: {
        respuesta: candidato.voluntariadoEstado,
        items: candidato.items.filter((item) => item.tipo === 'VOLUNTARIADO'),
      },
      documentos: candidato.documentos,
    };
  }

  async obtenerDocumentoVisible(
    usuarioId: number,
    candidatoId: string,
    docId: string,
  ) {
    await this.verificarOrganizacionVerificada(usuarioId);
    const document = await this.prisma.documento.findFirst({
      where: {
        id: docId,
        candidatoId,
        candidato: { usuario: { estadoCuenta: 'ACTIVA' } },
      },
      select: {
        id: true,
        nombreArchivo: true,
        formato: true,
        tamanioBytes: true,
        tipoDocumentoId: true,
        fechaCarga: true,
      },
    });
    if (!document) throw new NotFoundException('El documento no existe.');
    return {
      ...document,
      descargaSimulada: `${document.nombreArchivo} (.pdf)`,
    };
  }

  async buscarCandidato(usuarioId: number) {
    const candidato = await this.prisma.candidato.findUnique({
      where: { usuarioId },
      select: { id: true },
    });
    if (!candidato) {
      throw new NotFoundException(
        'No existe un perfil para el usuario autenticado.',
      );
    }
    return candidato;
  }

  private esTipoCurriculum(nombre: string) {
    const normalizado = nombre
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim()
      .toLocaleLowerCase();
    return normalizado === 'cv' || normalizado === 'curriculum vitae';
  }

  private async validarTipoDocumentoDisponible(
    transaction: Prisma.TransactionClient,
    candidatoId: string,
    tipoDocumentoId: string,
    exceptoDocumentoId?: string,
  ) {
    await transaction.$queryRaw`
      SELECT "id" FROM "Candidato" WHERE "id" = ${candidatoId} FOR UPDATE
    `;
    const documentoExistente = await transaction.documento.findFirst({
      where: {
        candidatoId,
        tipoDocumentoId,
        ...(exceptoDocumentoId ? { id: { not: exceptoDocumentoId } } : {}),
      },
      select: { id: true },
    });
    if (documentoExistente) {
      throw new ConflictException(
        'Ya existe un documento de ese tipo. Usa PUT /api/v1/candidatos/me/documentos/{docId} para reemplazarlo.',
      );
    }
  }

  obtenerSeccion(seccion: string) {
    const configuracion = SECCIONES[seccion];
    if (!configuracion) {
      throw new BadRequestException(
        'La sección debe ser experiencia, proyectos o voluntariado.',
      );
    }
    return configuracion;
  }

  private validarItem(seccion: string, dto: ItemPerfilDto): void {
    const required =
      seccion === 'experiencia'
        ? [dto.cargo, dto.organizacion, dto.fechaInicio]
        : seccion === 'proyectos'
          ? [dto.titulo, dto.descripcion, dto.fechaInicio]
          : [dto.organizacion, dto.rol, dto.fechaInicio];
    if (required.some((value) => !value?.trim())) {
      throw new BadRequestException(
        `Faltan campos obligatorios para ${seccion}.`,
      );
    }
    if (dto.fechaFin && dto.fechaInicio && dto.fechaFin < dto.fechaInicio) {
      throw new BadRequestException(
        'La fecha de fin no puede ser anterior a la fecha de inicio.',
      );
    }
  }

  private serializarItem(dto: ItemPerfilDto): Record<string, string> {
    return Object.fromEntries(
      Object.entries({
        cargo: dto.cargo,
        organizacion: dto.organizacion,
        descripcion: dto.descripcion,
        fechaInicio: dto.fechaInicio,
        fechaFin: dto.fechaFin,
        titulo: dto.titulo,
        enlace: dto.enlace,
        rol: dto.rol,
      }).filter(
        (entry): entry is [string, string] => typeof entry[1] === 'string',
      ),
    );
  }

  private validarNombrePdf(nombre: string): string {
    const trimmed = nombre.trim();
    if (!/^[\w .()'-]+\.pdf$/i.test(trimmed)) {
      throw new BadRequestException(
        'El nombre simulado del documento debe terminar en .pdf.',
      );
    }
    return trimmed;
  }

  private async verificarOrganizacionVerificada(usuarioId: number) {
    const organization = await this.prisma.organizacion.findUnique({
      where: { usuarioId },
      select: { estadoVerificacion: true },
    });
    if (organization?.estadoVerificacion !== 'VERIFICADA') {
      throw new NotFoundException(
        'El perfil no está disponible para esta cuenta.',
      );
    }
  }
}
