import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PasswordService } from '../auth/password.service.js';
import { PrismaService } from '../database/prisma.service.js';
import type {
  EstadoDenuncia,
  TipoCatalogo,
} from '../generated/prisma/enums.js';
import type { Prisma } from '../generated/prisma/client.js';
import {
  CrearAdministradorDto,
  ActualizarCatalogoDto,
  CrearCatalogoDto,
  CrearDenunciaDto,
  IncorporarHabilidadDto,
  ResolverDenunciaDto,
} from './dto/administracion.dto.js';
import {
  esSlugCatalogo,
  TIPOS_CATALOGO,
} from '../catalogos/catalogos.service.js';

@Injectable()
export class AdministracionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly passwords: PasswordService,
  ) {}

  async denunciarOferta(
    usuarioId: number,
    ofertaId: string,
    dto: CrearDenunciaDto,
  ) {
    const offer = await this.prisma.oportunidad.findUnique({
      where: { id: ofertaId },
    });
    if (!offer) throw new NotFoundException('La oferta no existe.');
    return this.prisma.denuncia.create({
      data: {
        tipo: 'OFERTA',
        motivo: dto.motivo,
        descripcion: dto.descripcion,
        reportanteUsuarioId: usuarioId,
        ofertaId,
      },
    });
  }

  async denunciarCandidato(
    usuarioId: number,
    candidatoId: string,
    dto: CrearDenunciaDto,
  ) {
    const organization = await this.prisma.organizacion.findUnique({
      where: { usuarioId },
    });
    if (organization?.estadoVerificacion !== 'VERIFICADA') {
      throw new ForbiddenException('Se requiere una organización verificada.');
    }
    const candidate = await this.prisma.candidato.findUnique({
      where: { id: candidatoId },
    });
    if (!candidate) throw new NotFoundException('El candidato no existe.');
    const applications = await this.prisma.aplicacion.findMany({
      where: {
        candidatoId,
        oferta: { organizacionId: organization.id },
        oculta: false,
      },
      select: { id: true },
    });
    if (!applications.length) {
      throw new ForbiddenException(
        'El candidato no postuló a ofertas de tu organización.',
      );
    }
    return this.prisma.$transaction(async (transaction) => {
      const report = await transaction.denuncia.create({
        data: {
          tipo: 'CANDIDATO',
          motivo: dto.motivo,
          descripcion: dto.descripcion,
          reportanteUsuarioId: usuarioId,
          organizacionDenuncianteId: organization.id,
          candidatoId,
        },
      });
      await transaction.aplicacion.updateMany({
        where: {
          id: { in: applications.map((application) => application.id) },
        },
        data: { oculta: true },
      });
      return { ...report, postulacionesOcultas: applications.length };
    });
  }

  listarDenuncias(
    tipo: 'OFERTA' | 'CANDIDATO',
    page = 1,
    size = 20,
    estado?: EstadoDenuncia,
  ) {
    const where = { tipo, ...(estado ? { estado } : {}) };
    return this.prisma.$transaction(async (transaction) => {
      const [content, totalElements] = await Promise.all([
        transaction.denuncia.findMany({
          where,
          include: {
            oferta: { select: { id: true, titulo: true } },
            candidato: { omit: { createdAt: true, updatedAt: true } },
          },
          orderBy: { fecha: 'desc' },
          skip: (page - 1) * size,
          take: size,
        }),
        transaction.denuncia.count({ where }),
      ]);
      return {
        content,
        page,
        size,
        totalElements,
        totalPages: Math.ceil(totalElements / size),
      };
    });
  }

  async resolverOferta(
    ofertaId: string,
    accion: 'suspension' | 'retiro' | 'reactivacion' | 'desestimacion',
    dto: ResolverDenunciaDto,
  ) {
    if (accion !== 'suspension' && !dto.resolucion?.trim()) {
      throw new ConflictException(
        'Debes indicar la resolución de la denuncia.',
      );
    }
    const reportId = dto.denunciaId;
    const offer = await this.prisma.oportunidad.findUnique({
      where: { id: ofertaId },
    });
    if (!offer) throw new NotFoundException('La oferta no existe.');
    const report = reportId
      ? await this.prisma.denuncia.findUnique({ where: { id: reportId } })
      : null;
    if (!report || report.tipo !== 'OFERTA' || report.ofertaId !== ofertaId) {
      throw new NotFoundException('La denuncia no corresponde a esta oferta.');
    }
    if (report.estado === 'RESUELTA' || report.estado === 'DESESTIMADA') {
      throw new ConflictException('La denuncia ya fue resuelta.');
    }
    if (accion === 'reactivacion' && !offer.suspendidaPorModeracion) {
      throw new ConflictException('La oferta no está suspendida.');
    }
    return this.prisma.$transaction(async (transaction) => {
      const status =
        accion === 'suspension'
          ? 'EN_INVESTIGACION'
          : accion === 'desestimacion' || accion === 'reactivacion'
            ? 'DESESTIMADA'
            : 'RESUELTA';
      const updatedOffer = await transaction.oportunidad.update({
        where: { id: ofertaId },
        data: {
          ...(accion === 'suspension' ? { suspendidaPorModeracion: true } : {}),
          ...(accion === 'retiro'
            ? { estado: 'CERRADA', cerradaPorVacantes: false }
            : {}),
          ...(accion === 'reactivacion'
            ? { suspendidaPorModeracion: false }
            : {}),
        },
        omit: { createdAt: true, updatedAt: true },
      });
      const updatedReport = await transaction.denuncia.update({
        where: { id: report.id },
        data: {
          estado: status,
          resolucion: dto.resolucion,
          fechaResolucion: status === 'EN_INVESTIGACION' ? null : new Date(),
        },
      });
      if (accion === 'retiro') {
        await transaction.invitacion.updateMany({
          where: { ofertaId, estado: 'PENDIENTE' },
          data: { estado: 'VENCIDA', fechaRespuesta: new Date() },
        });
      }
      return {
        ofertaId,
        suspendidaPorModeracion: updatedOffer.suspendidaPorModeracion,
        denuncia: updatedReport,
      };
    });
  }

  async desestimarDenuncia(id: string, dto: ResolverDenunciaDto) {
    if (!dto.resolucion?.trim()) {
      throw new ConflictException(
        'Debes indicar la resolución de la denuncia.',
      );
    }
    const report = await this.prisma.denuncia.findUnique({ where: { id } });
    if (!report || report.tipo !== 'OFERTA') {
      throw new NotFoundException('La denuncia de oferta no existe.');
    }
    if (report.estado === 'RESUELTA' || report.estado === 'DESESTIMADA') {
      throw new ConflictException('La denuncia ya fue resuelta.');
    }
    return this.prisma.denuncia.update({
      where: { id },
      data: {
        estado: 'DESESTIMADA',
        resolucion: dto.resolucion,
        fechaResolucion: new Date(),
      },
    });
  }

  async obtenerDenuncia(id: string, tipo: 'OFERTA' | 'CANDIDATO') {
    const report = await this.prisma.denuncia.findFirst({
      where: { id, tipo },
      include: {
        oferta: {
          select: {
            id: true,
            titulo: true,
            estado: true,
            organizacion: { select: { id: true, razonSocial: true } },
          },
        },
        candidato: {
          select: {
            id: true,
            nombres: true,
            apellidos: true,
            carreraId: true,
            postulaciones: {
              select: {
                id: true,
                estado: true,
                oculta: true,
                oferta: { select: { titulo: true } },
              },
            },
          },
        },
        organizacion: { select: { id: true, razonSocial: true } },
      },
    });
    if (!report) throw new NotFoundException('La denuncia no existe.');
    return report;
  }

  async resolverDenunciaCandidato(
    id: string,
    aprobar: boolean,
    dto?: ResolverDenunciaDto,
  ) {
    if (!aprobar && !dto?.resolucion?.trim()) {
      throw new ConflictException(
        'Debes indicar la resolución de la denuncia.',
      );
    }
    const report = await this.prisma.denuncia.findUnique({
      where: { id },
      include: {
        candidato: { select: { usuarioId: true } },
        organizacion: true,
      },
    });
    if (!report || report.tipo !== 'CANDIDATO' || !report.candidato) {
      throw new NotFoundException('La denuncia de candidato no existe.');
    }
    if (report.estado === 'RESUELTA' || report.estado === 'DESESTIMADA') {
      throw new ConflictException('La denuncia ya fue resuelta.');
    }
    return this.prisma.$transaction(async (transaction) => {
      if (aprobar) {
        await transaction.usuario.update({
          where: { id: report.candidato!.usuarioId },
          data: { estadoCuenta: 'SUSPENDIDA' },
        });
      } else if (report.organizacionDenuncianteId) {
        const remaining = await transaction.denuncia.count({
          where: {
            id: { not: id },
            tipo: 'CANDIDATO',
            candidatoId: report.candidatoId,
            organizacionDenuncianteId: report.organizacionDenuncianteId,
            estado: { in: ['PENDIENTE', 'EN_INVESTIGACION'] },
          },
        });
        if (!remaining) {
          await transaction.aplicacion.updateMany({
            where: {
              candidatoId: report.candidatoId!,
              oferta: { organizacionId: report.organizacionDenuncianteId },
            },
            data: { oculta: false },
          });
        }
      }
      return transaction.denuncia.update({
        where: { id },
        data: {
          estado: aprobar ? 'RESUELTA' : 'DESESTIMADA',
          resolucion: aprobar ? null : dto?.resolucion,
          fechaResolucion: new Date(),
        },
      });
    });
  }

  async listarUsuarios(
    page: number,
    size: number,
    tipo: 'CANDIDATO' | 'ORGANIZACION',
    q?: string,
    estadoCuenta?: 'ACTIVA' | 'SUSPENDIDA',
  ) {
    const where = {
      rol: { nombre: tipo },
      ...(q
        ? {
            OR: [
              { email: { contains: q, mode: 'insensitive' as const } },
              { nombrePublico: { contains: q, mode: 'insensitive' as const } },
            ],
          }
        : {}),
      ...(estadoCuenta ? { estadoCuenta } : {}),
    };
    const [content, totalElements] = await this.prisma.$transaction([
      this.prisma.usuario.findMany({
        where,
        select: {
          publicId: true,
          email: true,
          nombrePublico: true,
          estadoCuenta: true,
          createdAt: true,
          rol: { select: { nombre: true } },
        },
        skip: (page - 1) * size,
        take: size,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.usuario.count({ where }),
    ]);
    return {
      content: content.map((user) => ({
        id: user.publicId,
        correo: user.email,
        nombre: user.nombrePublico,
        tipo: user.rol?.nombre,
        estadoCuenta: user.estadoCuenta,
        fechaRegistro: user.createdAt,
      })),
      page,
      size,
      totalElements,
      totalPages: Math.ceil(totalElements / size),
    };
  }

  async cambiarEstadoCuenta(
    publicId: string,
    estadoCuenta: 'ACTIVA' | 'SUSPENDIDA',
  ) {
    const user = await this.prisma.usuario.findUnique({
      where: { publicId },
      include: { rol: true },
    });
    if (!user) throw new NotFoundException('El usuario no existe.');
    if (user.rol?.nombre === 'ADMINISTRADOR') {
      throw new ForbiddenException(
        'No se puede modificar la cuenta de otro administrador.',
      );
    }
    return this.prisma.usuario.update({
      where: { id: user.id },
      data: { estadoCuenta },
      select: { publicId: true, estadoCuenta: true },
    });
  }

  async crearAdministrador(dto: CrearAdministradorDto) {
    const role = await this.prisma.rol.findUnique({
      where: { nombre: 'ADMINISTRADOR' },
    });
    if (!role) throw new NotFoundException('El rol ADMINISTRADOR no existe.');
    try {
      const user = await this.prisma.usuario.create({
        data: {
          email: dto.correo.trim().toLowerCase(),
          passwordHash: await this.passwords.hash(dto.password),
          nombrePublico: dto.nombre.trim(),
          rolId: role.id,
        },
        select: {
          publicId: true,
          email: true,
          nombrePublico: true,
          rol: { select: { nombre: true } },
        },
      });
      return {
        id: user.publicId,
        correo: user.email,
        nombre: user.nombrePublico,
        rol: user.rol?.nombre,
      };
    } catch (error: unknown) {
      if (this.prismaError(error, 'P2002')) {
        throw new ConflictException('El correo ya está registrado.');
      }
      throw error;
    }
  }

  async detalleUsuario(publicId: string) {
    const user = await this.prisma.usuario.findUnique({
      where: { publicId },
      include: { rol: true, candidato: true, organizacion: true },
    });
    if (!user) throw new NotFoundException('El usuario no existe.');
    return {
      id: user.publicId,
      correo: user.email,
      tipo: user.rol?.nombre,
      estadoCuenta: user.estadoCuenta,
      fechaRegistro: user.createdAt,
      perfil: user.candidato
        ? {
            nombres: user.candidato.nombres,
            apellidos: user.candidato.apellidos,
          }
        : user.organizacion
          ? { razonSocial: user.organizacion.razonSocial }
          : null,
    };
  }

  listarAdministradores() {
    return this.prisma.usuario.findMany({
      where: { rol: { nombre: 'ADMINISTRADOR' } },
      select: {
        publicId: true,
        email: true,
        nombrePublico: true,
        estadoCuenta: true,
      },
      orderBy: { createdAt: 'asc' },
    });
  }

  async listarCatalogo(tipoSlug: string) {
    return this.prisma.catalogo.findMany({
      where: { tipo: this.tipoCatalogo(tipoSlug) },
      orderBy: { nombre: 'asc' },
      omit: { createdAt: true, updatedAt: true },
    });
  }

  async obtenerCatalogo(tipoSlug: string, id: string) {
    const item = await this.prisma.catalogo.findFirst({
      where: { id, tipo: this.tipoCatalogo(tipoSlug) },
      omit: { createdAt: true, updatedAt: true },
    });
    if (!item)
      throw new NotFoundException('El elemento de catálogo no existe.');
    return item;
  }

  async crearCatalogo(tipoSlug: string, dto: CrearCatalogoDto) {
    const tipo = this.tipoCatalogo(tipoSlug);
    try {
      return await this.prisma.$transaction(
        async (transaction) => {
          const nombre = dto.nombre.trim();
          const duplicate = await transaction.catalogo.findFirst({
            where: { tipo, nombre, parentId: dto.parentId ?? null },
            select: { id: true },
          });
          if (duplicate) {
            throw new ConflictException(
              'Ya existe una opción con ese nombre en este catálogo.',
            );
          }
          return transaction.catalogo.create({
            data: {
              tipo,
              nombre,
              descripcion: dto.descripcion,
              parentId: dto.parentId,
              tipoHabilidad:
                tipo === 'HABILIDAD'
                  ? (dto.tipoHabilidad ?? 'HABILIDAD')
                  : null,
            },
            omit: { createdAt: true, updatedAt: true },
          });
        },
        { isolationLevel: 'Serializable' },
      );
    } catch (error: unknown) {
      if (
        this.prismaError(error, 'P2002') ||
        this.prismaError(error, 'P2034')
      ) {
        throw new ConflictException(
          'Ya existe una opción con ese nombre en este catálogo.',
        );
      }
      throw error;
    }
  }

  async desactivarCatalogo(tipoSlug: string, id: string) {
    const tipo = this.tipoCatalogo(tipoSlug);
    return this.prisma.$transaction(
      async (transaction) => {
        const catalogo = await transaction.catalogo.findFirst({
          where: { id, tipo, activo: true },
          select: { id: true },
        });
        if (!catalogo) {
          throw new NotFoundException('El elemento de catálogo no existe.');
        }
        if (await this.catalogoTieneReferencias(transaction, tipo, id)) {
          throw new ConflictException(
            'No se puede desactivar una opción de catálogo que ya está en uso.',
          );
        }
        await transaction.catalogo.update({
          where: { id },
          data: { activo: false },
        });
        return { id, activo: false };
      },
      { isolationLevel: 'Serializable' },
    );
  }

  private async catalogoTieneReferencias(
    transaction: Prisma.TransactionClient,
    tipo: TipoCatalogo,
    id: string,
  ): Promise<boolean> {
    const referencias: Promise<unknown>[] = [
      transaction.catalogo.findFirst({
        where: { parentId: id },
        select: { id: true },
      }),
    ];
    switch (tipo) {
      case 'UNIVERSIDAD':
        referencias.push(
          transaction.candidato.findFirst({
            where: { universidadId: id },
            select: { id: true },
          }),
        );
        break;
      case 'CARRERA':
        referencias.push(
          transaction.candidato.findFirst({
            where: { carreraId: id },
            select: { id: true },
          }),
          transaction.oportunidad.findFirst({
            where: { carreraIds: { has: id } },
            select: { id: true },
          }),
        );
        break;
      case 'CIUDAD':
        referencias.push(
          transaction.candidato.findFirst({
            where: { ciudadId: id },
            select: { id: true },
          }),
          transaction.organizacion.findFirst({
            where: { ciudadId: id },
            select: { id: true },
          }),
          transaction.oportunidad.findFirst({
            where: { ubicacionId: id },
            select: { id: true },
          }),
        );
        break;
      case 'TIPO_OPORTUNIDAD':
        referencias.push(
          transaction.oportunidad.findFirst({
            where: { tipoOportunidadId: id },
            select: { id: true },
          }),
        );
        break;
      case 'MODALIDAD':
        referencias.push(
          transaction.oportunidad.findFirst({
            where: { modalidadId: id },
            select: { id: true },
          }),
        );
        break;
      case 'HABILIDAD':
        referencias.push(
          transaction.candidato.findFirst({
            where: { habilidadIds: { has: id } },
            select: { id: true },
          }),
          transaction.requisitoOferta.findFirst({
            where: { habilidadId: id },
            select: { id: true },
          }),
        );
        break;
      case 'TIPO_ORGANIZACION':
        referencias.push(
          transaction.organizacion.findFirst({
            where: { tipoOrganizacionId: id },
            select: { id: true },
          }),
        );
        break;
      case 'RUBRO':
        referencias.push(
          transaction.organizacion.findFirst({
            where: { rubroId: id },
            select: { id: true },
          }),
        );
        break;
      case 'TIPO_DOCUMENTO':
        referencias.push(
          transaction.documento.findFirst({
            where: { tipoDocumentoId: id },
            select: { id: true },
          }),
          transaction.documentoSolicitado.findFirst({
            where: { tipoDocumentoId: id },
            select: { ofertaId: true },
          }),
          transaction.postulacionDocumento.findFirst({
            where: { tipoDocumentoId: id },
            select: { id: true },
          }),
        );
        break;
      case 'DEPARTAMENTO':
        break;
    }
    return (await Promise.all(referencias)).some(Boolean);
  }

  async reactivarCatalogo(tipoSlug: string, id: string) {
    const tipo = this.tipoCatalogo(tipoSlug);
    const result = await this.prisma.catalogo.updateMany({
      where: { id, tipo, activo: false },
      data: { activo: true },
    });
    if (result.count) return { id, activo: true };

    const item = await this.prisma.catalogo.findFirst({
      where: { id, tipo },
      select: { activo: true },
    });
    if (!item)
      throw new NotFoundException('El elemento de catálogo no existe.');
    throw new ConflictException('El elemento del catálogo ya está activo.');
  }

  async actualizarCatalogo(
    tipoSlug: string,
    id: string,
    dto: ActualizarCatalogoDto,
  ) {
    const tipo = this.tipoCatalogo(tipoSlug);
    try {
      return await this.prisma.$transaction(
        async (transaction) => {
          const current = await transaction.catalogo.findFirst({
            where: { id, tipo },
            select: { nombre: true, parentId: true },
          });
          if (!current) {
            throw new NotFoundException('El elemento de catálogo no existe.');
          }

          const nombre = dto.nombre?.trim() ?? current.nombre;
          const parentId =
            dto.parentId !== undefined ? dto.parentId : current.parentId;
          const duplicate = await transaction.catalogo.findFirst({
            where: {
              id: { not: id },
              tipo,
              nombre,
              parentId,
            },
            select: { id: true },
          });
          if (duplicate) {
            throw new ConflictException(
              'Ya existe una opción con ese nombre en este catálogo.',
            );
          }

          return transaction.catalogo.update({
            where: { id },
            data: {
              nombre: dto.nombre?.trim(),
              descripcion: dto.descripcion,
              parentId: dto.parentId,
            },
            omit: { createdAt: true, updatedAt: true },
          });
        },
        { isolationLevel: 'Serializable' },
      );
    } catch (error: unknown) {
      if (
        this.prismaError(error, 'P2002') ||
        this.prismaError(error, 'P2034')
      ) {
        throw new ConflictException(
          'Ya existe una opción con ese nombre en este catálogo.',
        );
      }
      throw error;
    }
  }

  async listarHabilidadesLibres() {
    const profiles = await this.prisma.candidato.findMany({
      where: { otrasHabilidades: { not: null } },
      select: { otrasHabilidades: true },
    });
    const counts = new Map<string, number>();
    for (const profile of profiles) {
      for (const raw of (profile.otrasHabilidades ?? '').split(',')) {
        const name = raw.trim();
        if (name) counts.set(name, (counts.get(name) ?? 0) + 1);
      }
    }
    return [...counts.entries()]
      .map(([nombre, menciones]) => ({
        id: encodeURIComponent(nombre),
        nombre,
        menciones,
      }))
      .sort(
        (a, b) => b.menciones - a.menciones || a.nombre.localeCompare(b.nombre),
      );
  }

  async incorporarHabilidadLibre(id: string, dto: IncorporarHabilidadDto) {
    const nombre = id.trim();
    if (!nombre) throw new NotFoundException('La habilidad libre no existe.');
    const existing = await this.prisma.catalogo.findFirst({
      where: {
        tipo: 'HABILIDAD',
        nombre: { equals: nombre, mode: 'insensitive' },
      },
      select: { id: true },
    });
    if (existing)
      throw new ConflictException('La habilidad ya existe en el catálogo.');
    return this.prisma.catalogo.create({
      data: {
        tipo: 'HABILIDAD',
        tipoHabilidad: dto.tipo,
        nombre,
        descripcion: 'Incorporada desde habilidades declaradas por candidatos.',
      },
      omit: { createdAt: true, updatedAt: true },
    });
  }

  private tipoCatalogo(slug: string): TipoCatalogo {
    if (!esSlugCatalogo(slug)) {
      throw new NotFoundException('El tipo de catálogo no existe.');
    }
    return TIPOS_CATALOGO[slug];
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
