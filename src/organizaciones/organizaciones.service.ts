import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../database/prisma.service.js';
import type { EstadoVerificacion } from '../generated/prisma/enums.js';
import { CrearDocumentoSimuladoDto } from '../candidatos/dto/item-perfil.dto.js';
import { DOCUMENTOS_REQUERIDOS_ORGANIZACION } from './documentos-requeridos.constants.js';
import {
  ActualizarOrganizacionDto,
  EnviarVerificacionDto,
} from './dto/organizacion.dto.js';

const CAMPOS_IDENTIDAD_ORGANIZACION: (keyof ActualizarOrganizacionDto)[] = [
  'razonSocial',
  'tipoOrganizacionId',
  'rubroId',
  'nit',
];

@Injectable()
export class OrganizacionesService {
  constructor(private readonly prisma: PrismaService) {}

  async obtener(usuarioId: number) {
    const organization = await this.obtenerPropia(usuarioId);
    return {
      ...organization,
      documentos: await this.listarDocumentos(usuarioId),
    };
  }

  async actualizar(usuarioId: number, dto: ActualizarOrganizacionDto) {
    const organization = await this.obtenerPropia(usuarioId);
    if (organization.estadoVerificacion === 'VERIFICADA') {
      const camposBloqueados = CAMPOS_IDENTIDAD_ORGANIZACION.filter(
        (campo) => dto[campo] !== undefined,
      );
      if (camposBloqueados.length) {
        throw new ConflictException(
          `Una organización verificada solo puede modificar correoInstitucional, telefono, ciudadId y representante. No se pueden modificar: ${camposBloqueados.join(', ')}.`,
        );
      }
    }

    return this.prisma.organizacion.update({
      where: { id: organization.id },
      data: dto,
      omit: { createdAt: true, updatedAt: true },
    });
  }

  async listarDocumentos(usuarioId: number) {
    const organization = await this.obtenerPropia(usuarioId);
    return this.prisma.documento.findMany({
      where: { organizacionId: organization.id },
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

  async reemplazarDocumento(
    usuarioId: number,
    docId: string,
    dto: CrearDocumentoSimuladoDto,
  ) {
    const organization = await this.obtenerPropia(usuarioId);
    const type = await this.prisma.catalogo.findFirst({
      where: { id: dto.tipoDocumentoId, tipo: 'TIPO_DOCUMENTO', activo: true },
      select: { id: true },
    });
    if (!type)
      throw new BadRequestException(
        'El tipo de documento no existe o está inactivo.',
      );
    const nombreArchivo = this.validarPdf(dto.nombreArchivo);
    return this.prisma.$transaction(async (transaction) => {
      await this.bloquearOrganizacion(transaction, organization.id);
      const currentOrganization = await transaction.organizacion.findUnique({
        where: { id: organization.id },
        select: { estadoVerificacion: true },
      });
      if (!currentOrganization) {
        throw new NotFoundException('La organización no existe.');
      }
      if (currentOrganization.estadoVerificacion === 'VERIFICADA') {
        throw new ConflictException(
          'Una organización verificada no puede reemplazar documentos.',
        );
      }
      const document = await transaction.documento.findFirst({
        where: { id: docId, organizacionId: organization.id },
        select: { id: true },
      });
      if (!document) throw new NotFoundException('El documento no existe.');
      await this.validarTipoDocumentoDisponible(
        transaction,
        organization.id,
        type.id,
        docId,
      );
      return transaction.documento.update({
        where: { id: docId },
        data: {
          tipoDocumentoId: type.id,
          nombreArchivo,
          rutaAlmacenamiento: `simulado://organizaciones/${organization.id}/${Date.now()}-${nombreArchivo}`,
          tamanioBytes: 120_000,
          formato: 'pdf',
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

  async enviarVerificacion(usuarioId: number, dto: EnviarVerificacionDto) {
    const organization = await this.obtenerPropia(usuarioId);
    if (new Set(dto.documentoIds).size !== dto.documentoIds.length) {
      throw new BadRequestException('No repitas documentos en la solicitud.');
    }

    return this.prisma.$transaction(async (transaction) => {
      await this.bloquearOrganizacion(transaction, organization.id);
      const currentOrganization = await transaction.organizacion.findUnique({
        where: { id: organization.id },
        select: { estadoVerificacion: true },
      });
      if (!currentOrganization) {
        throw new NotFoundException('La organización no existe.');
      }
      if (currentOrganization.estadoVerificacion === 'VERIFICADA') {
        throw new ConflictException('La organización ya está verificada.');
      }
      if (currentOrganization.estadoVerificacion === 'RECHAZADA') {
        throw new ConflictException(
          'La solicitud fue rechazada y no puede volver a enviarse.',
        );
      }
      if (currentOrganization.estadoVerificacion !== 'REQUIERE_CORRECCIONES') {
        throw new ConflictException(
          'Solo puedes reenviar una solicitud después de que el administrador pida correcciones.',
        );
      }

      const documents = await transaction.documento.findMany({
        where: {
          id: { in: dto.documentoIds },
          organizacionId: organization.id,
        },
        select: { id: true, tipoDocumentoId: true },
      });
      if (
        !dto.documentoIds.length ||
        documents.length !== dto.documentoIds.length
      ) {
        throw new BadRequestException(
          'Adjunta documentos propios para solicitar la verificación.',
        );
      }
      const documentTypeIds = documents.map(
        (document) => document.tipoDocumentoId,
      );
      if (new Set(documentTypeIds).size !== documentTypeIds.length) {
        throw new BadRequestException(
          'Incluye solo un documento por cada tipo.',
        );
      }
      const missingDocuments = DOCUMENTOS_REQUERIDOS_ORGANIZACION.filter(
        ({ tipoDocumentoId }) => !documentTypeIds.includes(tipoDocumentoId),
      );
      if (missingDocuments.length) {
        throw new BadRequestException(
          `Faltan documentos requeridos: ${missingDocuments.map(({ nombre }) => nombre).join(', ')}.`,
        );
      }

      const request = await transaction.solicitudVerificacion.create({
        data: {
          organizacionId: organization.id,
          estado: 'PENDIENTE_DE_VERIFICACION',
          documentos: {
            create: documents.map((document) => ({
              documentoId: document.id,
            })),
          },
        },
      });
      await transaction.organizacion.update({
        where: { id: organization.id },
        data: { estadoVerificacion: 'PENDIENTE_DE_VERIFICACION' },
      });
      return request;
    });
  }

  async listarVerificaciones(estado?: EstadoVerificacion) {
    return this.prisma.solicitudVerificacion.findMany({
      where: estado ? { estado } : {},
      include: {
        organizacion: { select: { id: true, razonSocial: true, nit: true } },
      },
      orderBy: { fechaEnvio: 'asc' },
    });
  }

  async obtenerVerificacion(id: string) {
    const request = await this.prisma.solicitudVerificacion.findUnique({
      where: { id },
      include: {
        organizacion: { omit: { createdAt: true, updatedAt: true } },
        documentos: { include: { documento: true } },
      },
    });
    if (!request)
      throw new NotFoundException('La solicitud de verificación no existe.');
    return request;
  }

  async resolverVerificacion(
    id: string,
    accion: 'aprobacion' | 'correcciones' | 'rechazo',
    observaciones?: string,
  ) {
    if (accion !== 'aprobacion' && observaciones === undefined) {
      throw new BadRequestException(
        'Las observaciones son requeridas para solicitar correcciones o rechazar.',
      );
    }

    const estados: Record<
      'aprobacion' | 'correcciones' | 'rechazo',
      EstadoVerificacion
    > = {
      aprobacion: 'VERIFICADA',
      correcciones: 'REQUIERE_CORRECCIONES',
      rechazo: 'RECHAZADA',
    };
    const state = estados[accion];
    const requestReference = await this.prisma.solicitudVerificacion.findUnique(
      {
        where: { id },
        select: { organizacionId: true },
      },
    );
    if (!requestReference) {
      throw new NotFoundException('La solicitud de verificación no existe.');
    }

    return this.prisma.$transaction(async (transaction) => {
      await this.bloquearOrganizacion(
        transaction,
        requestReference.organizacionId,
      );
      const request = await transaction.solicitudVerificacion.findUnique({
        where: { id },
        include: {
          organizacion: {
            select: { usuarioId: true, estadoVerificacion: true },
          },
          documentos: {
            select: { documento: { select: { tipoDocumentoId: true } } },
          },
        },
      });
      if (!request) {
        throw new NotFoundException('La solicitud de verificación no existe.');
      }
      if (
        request.estado !== 'PENDIENTE_DE_VERIFICACION' &&
        request.estado !== 'REQUIERE_CORRECCIONES'
      ) {
        throw new ConflictException('La solicitud ya fue resuelta.');
      }
      if (request.organizacion.estadoVerificacion !== request.estado) {
        throw new ConflictException(
          'Esta solicitud ya no es la vigente para la organización.',
        );
      }
      if (accion === 'aprobacion') {
        const documentTypeIds = request.documentos.map(
          ({ documento }) => documento.tipoDocumentoId,
        );
        const missingDocuments = DOCUMENTOS_REQUERIDOS_ORGANIZACION.filter(
          ({ tipoDocumentoId }) => !documentTypeIds.includes(tipoDocumentoId),
        );
        if (
          new Set(documentTypeIds).size !== documentTypeIds.length ||
          missingDocuments.length
        ) {
          throw new ConflictException(
            'No se puede aprobar la verificación: la solicitud debe incluir un documento de cada tipo requerido, sin repetir tipos.',
          );
        }
      }

      const updated = await transaction.solicitudVerificacion.update({
        where: { id },
        data: {
          estado: state,
          observaciones: observaciones ?? null,
          fechaRevision: new Date(),
        },
      });
      await transaction.organizacion.update({
        where: { id: request.organizacionId },
        data: { estadoVerificacion: state },
      });
      if (accion === 'rechazo') {
        await transaction.usuario.update({
          where: { id: request.organizacion.usuarioId },
          data: { estadoCuenta: 'SUSPENDIDA' },
        });
      }
      await transaction.notificacion.create({
        data: {
          usuarioId: request.organizacion.usuarioId,
          tipo: 'RESULTADO_DE_VERIFICACION',
          mensaje:
            accion === 'aprobacion'
              ? 'La verificación de tu organización fue aprobada.'
              : accion === 'correcciones'
                ? `Se requieren correcciones para verificar tu organización: ${observaciones}`
                : `La verificación de tu organización fue rechazada: ${observaciones}`,
          enlace: '/organizaciones/me',
        },
      });
      return updated;
    });
  }

  async obtenerDocumentoVerificacion(solicitudId: string, docId: string) {
    const link = await this.prisma.documentoVerificacion.findUnique({
      where: { solicitudId_documentoId: { solicitudId, documentoId: docId } },
      include: { documento: true },
    });
    if (!link)
      throw new NotFoundException(
        'El documento no pertenece a esta solicitud.',
      );
    return {
      id: link.documento.id,
      nombreArchivo: link.documento.nombreArchivo,
      formato: link.documento.formato,
      descargaSimulada: `${link.documento.nombreArchivo} (.pdf)`,
    };
  }

  private async obtenerPropia(usuarioId: number) {
    const organization = await this.prisma.organizacion.findUnique({
      where: { usuarioId },
      omit: { createdAt: true, updatedAt: true },
    });
    if (!organization)
      throw new ForbiddenException(
        'No existe una organización para esta cuenta.',
      );
    return organization;
  }

  private async bloquearOrganizacion(
    transaction: Prisma.TransactionClient,
    organizationId: string,
  ) {
    await transaction.$queryRaw`
      SELECT "id" FROM "Organizacion" WHERE "id" = ${organizationId} FOR UPDATE
    `;
  }

  private async validarTipoDocumentoDisponible(
    transaction: Prisma.TransactionClient,
    organizationId: string,
    tipoDocumentoId: string,
    exceptoDocumentoId?: string,
  ) {
    const existing = await transaction.documento.findFirst({
      where: {
        organizacionId: organizationId,
        tipoDocumentoId,
        ...(exceptoDocumentoId ? { id: { not: exceptoDocumentoId } } : {}),
      },
      select: { id: true },
    });
    if (existing) {
      throw new ConflictException(
        'Ya existe un documento de ese tipo. Usa PUT /api/v1/organizaciones/me/documentos/{docId} para reemplazarlo.',
      );
    }
  }

  private validarPdf(filename: string) {
    const trimmed = filename.trim();
    if (!/^[\w .()'-]+\.pdf$/i.test(trimmed)) {
      throw new BadRequestException(
        'El nombre simulado del documento debe terminar en .pdf.',
      );
    }
    return trimmed;
  }
}
