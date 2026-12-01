import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../database/prisma.service.js';

@Injectable()
export class PostulacionesService {
  constructor(private readonly prisma: PrismaService) {}

  async obtener(usuarioId: number, id: string) {
    const application = await this.prisma.aplicacion.findUnique({
      where: { id },
      include: {
        candidato: { select: { usuarioId: true } },
        oferta: {
          omit: { createdAt: true, updatedAt: true },
          include: { organizacion: { select: { usuarioId: true } } },
        },
        historial: { orderBy: { fechaCambio: 'asc' } },
        entrevistas: { omit: { createdAt: true, updatedAt: true } },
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
    if (!application) throw new NotFoundException('La postulación no existe.');
    if (
      application.candidato.usuarioId !== usuarioId &&
      application.oferta.organizacion.usuarioId !== usuarioId
    ) {
      throw new ForbiddenException('No tienes acceso a esta postulación.');
    }
    if (
      application.oculta &&
      application.oferta.organizacion.usuarioId === usuarioId
    ) {
      throw new NotFoundException('La postulación no existe.');
    }
    return application;
  }

  async obtenerDocumento(usuarioId: number, id: string, docId: string) {
    await this.obtener(usuarioId, id);
    const document = await this.prisma.postulacionDocumento.findFirst({
      where: { id: docId, postulacionId: id },
      select: {
        id: true,
        nombreArchivo: true,
        tipoDocumentoId: true,
        fechaEnvio: true,
      },
    });
    if (!document)
      throw new NotFoundException(
        'El documento no pertenece a esta postulación.',
      );
    return {
      ...document,
      descargaSimulada: `${document.nombreArchivo} (.pdf)`,
    };
  }

  async validarProcesamiento(id: string): Promise<void> {
    const application = await this.prisma.aplicacion.findUnique({
      where: { id },
      select: {
        oferta: {
          select: {
            suspendidaPorModeracion: true,
            organizacion: {
              select: {
                estadoVerificacion: true,
                usuario: { select: { estadoCuenta: true } },
              },
            },
          },
        },
        candidato: {
          select: { usuario: { select: { estadoCuenta: true } } },
        },
      },
    });
    if (!application) throw new NotFoundException('La postulación no existe.');
    if (
      application.oferta.suspendidaPorModeracion ||
      application.oferta.organizacion.estadoVerificacion === 'SUSPENDIDA' ||
      application.oferta.organizacion.usuario.estadoCuenta === 'SUSPENDIDA' ||
      application.candidato.usuario.estadoCuenta === 'SUSPENDIDA'
    ) {
      throw new ConflictException(
        'La postulación está en modo de solo lectura mientras la oferta o una cuenta relacionada esté suspendida.',
      );
    }
  }
}
