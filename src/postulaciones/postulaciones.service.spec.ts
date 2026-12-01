import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PrismaService } from '../database/prisma.service.js';
import { PostulacionesService } from './postulaciones.service.js';

type ApplicationProcessingState = {
  oferta: {
    suspendidaPorModeracion: boolean;
    organizacion: {
      estadoVerificacion: string;
      usuario: { estadoCuenta: string };
    };
  };
  candidato: { usuario: { estadoCuenta: string } };
};

describe('PostulacionesService', () => {
  let service: PostulacionesService;
  const prisma = {
    aplicacion: { findUnique: vi.fn() },
    postulacionDocumento: { findFirst: vi.fn() },
  };

  beforeEach(async () => {
    vi.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PostulacionesService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(PostulacionesService);
  });

  it('devuelve 404 si la postulación no existe', async () => {
    prisma.aplicacion.findUnique.mockResolvedValue(null);

    await expect(service.obtener(7, 'postulacion-1')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('solo permite consultar al candidato u organización propietarios', async () => {
    prisma.aplicacion.findUnique.mockResolvedValue({
      candidato: { usuarioId: 8 },
      oferta: { organizacion: { usuarioId: 9 } },
      oculta: false,
    });

    await expect(service.obtener(7, 'postulacion-1')).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('oculta una postulación denunciada a la organización denunciante', async () => {
    prisma.aplicacion.findUnique.mockResolvedValue({
      candidato: { usuarioId: 8 },
      oferta: { organizacion: { usuarioId: 9 } },
      oculta: true,
    });

    await expect(service.obtener(9, 'postulacion-1')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('permite al candidato propietario consultar la postulación', async () => {
    const application = {
      candidato: { usuarioId: 8 },
      oferta: { organizacion: { usuarioId: 9 } },
      oculta: false,
    };
    prisma.aplicacion.findUnique.mockResolvedValue(application);

    await expect(service.obtener(8, 'postulacion-1')).resolves.toBe(
      application,
    );
  });

  it('devuelve metadatos de un documento propio con nombre de descarga simulado', async () => {
    prisma.aplicacion.findUnique.mockResolvedValue({
      candidato: { usuarioId: 8 },
      oferta: { organizacion: { usuarioId: 9 } },
      oculta: false,
    });
    prisma.postulacionDocumento.findFirst.mockResolvedValue({
      id: 'documento-1',
      nombreArchivo: 'cv-ana',
      tipoDocumentoId: 'cv',
      fechaEnvio: new Date('2026-01-01T00:00:00.000Z'),
    });

    await expect(
      service.obtenerDocumento(8, 'postulacion-1', 'documento-1'),
    ).resolves.toEqual(
      expect.objectContaining({
        nombreArchivo: 'cv-ana',
        descargaSimulada: 'cv-ana (.pdf)',
      }),
    );
    expect(prisma.postulacionDocumento.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'documento-1', postulacionId: 'postulacion-1' },
      }),
    );
  });

  it('rechaza un documento que no pertenece a la postulación', async () => {
    prisma.aplicacion.findUnique.mockResolvedValue({
      candidato: { usuarioId: 8 },
      oferta: { organizacion: { usuarioId: 9 } },
      oculta: false,
    });
    prisma.postulacionDocumento.findFirst.mockResolvedValue(null);

    await expect(
      service.obtenerDocumento(8, 'postulacion-1', 'documento-ajeno'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('rechaza el procesamiento cuando la postulación no existe', async () => {
    prisma.aplicacion.findUnique.mockResolvedValue(null);

    await expect(
      service.validarProcesamiento('postulacion-1'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it.each<[string, (state: ApplicationProcessingState) => void]>([
    [
      'la oferta está suspendida',
      (state) => {
        state.oferta.suspendidaPorModeracion = true;
      },
    ],
    [
      'la organización está suspendida',
      (state) => {
        state.oferta.organizacion.estadoVerificacion = 'SUSPENDIDA';
      },
    ],
    [
      'la cuenta de la organización está suspendida',
      (state) => {
        state.oferta.organizacion.usuario.estadoCuenta = 'SUSPENDIDA';
      },
    ],
    [
      'la cuenta del candidato está suspendida',
      (state) => {
        state.candidato.usuario.estadoCuenta = 'SUSPENDIDA';
      },
    ],
  ])('bloquea el procesamiento si %s', async (_caso, suspender) => {
    const state: ApplicationProcessingState = {
      oferta: {
        suspendidaPorModeracion: false,
        organizacion: {
          estadoVerificacion: 'VERIFICADA',
          usuario: { estadoCuenta: 'ACTIVA' },
        },
      },
      candidato: {
        usuario: { estadoCuenta: 'ACTIVA' },
      },
    };
    suspender(state);
    prisma.aplicacion.findUnique.mockResolvedValue(state);

    await expect(
      service.validarProcesamiento('postulacion-1'),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('permite procesar una postulación con oferta y cuentas activas', async () => {
    prisma.aplicacion.findUnique.mockResolvedValue({
      oferta: {
        suspendidaPorModeracion: false,
        organizacion: {
          estadoVerificacion: 'VERIFICADA',
          usuario: { estadoCuenta: 'ACTIVA' },
        },
      },
      candidato: { usuario: { estadoCuenta: 'ACTIVA' } },
    });

    await expect(
      service.validarProcesamiento('postulacion-1'),
    ).resolves.toBeUndefined();
  });
});
