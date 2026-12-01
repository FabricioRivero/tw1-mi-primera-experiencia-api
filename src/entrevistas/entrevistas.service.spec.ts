import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PrismaService } from '../database/prisma.service.js';
import { PostulacionesService } from '../postulaciones/postulaciones.service.js';
import { EntrevistasService } from './entrevistas.service.js';

describe('EntrevistasService', () => {
  let service: EntrevistasService;
  const prisma = {
    aplicacion: { findUnique: vi.fn(), update: vi.fn() },
    entrevista: {
      findFirst: vi.fn(),
      create: vi.fn(),
      findUnique: vi.fn(),
      findMany: vi.fn(),
      count: vi.fn(),
      update: vi.fn(),
    },
    historialEstadoPostulacion: { create: vi.fn() },
    notificacion: { create: vi.fn() },
    $transaction: vi.fn(),
  };
  const postulaciones = { validarProcesamiento: vi.fn() };

  beforeEach(async () => {
    vi.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        EntrevistasService,
        { provide: PrismaService, useValue: prisma },
        { provide: PostulacionesService, useValue: postulaciones },
      ],
    }).compile();
    service = module.get(EntrevistasService);
  });

  it('impide crear una segunda entrevista para la misma postulación', async () => {
    prisma.aplicacion.findUnique.mockResolvedValue({
      id: 'postulacion-1',
      estado: 'PRESELECCIONADA',
      oferta: { organizacion: { usuarioId: 7 } },
      candidato: { usuarioId: 8 },
    });
    prisma.entrevista.findFirst.mockResolvedValue({ id: 'entrevista-1' });
    postulaciones.validarProcesamiento.mockResolvedValue(undefined);

    await expect(
      service.crear(7, 'postulacion-1', {
        fecha: '2027-01-15',
        hora: '15:30',
        modalidad: 'VIRTUAL',
      }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('impide que otra organización programe la entrevista', async () => {
    prisma.aplicacion.findUnique.mockResolvedValue({
      id: 'postulacion-1',
      estado: 'PRESELECCIONADA',
      oferta: { organizacion: { usuarioId: 7 } },
      candidato: { usuarioId: 8 },
    });

    await expect(
      service.crear(99, 'postulacion-1', {
        fecha: '2027-01-15',
        hora: '15:30',
        modalidad: 'VIRTUAL',
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('responde 404 al programar una entrevista para una postulación inexistente', async () => {
    prisma.aplicacion.findUnique.mockResolvedValue(null);

    await expect(
      service.crear(7, 'postulacion-inexistente', {
        fecha: '2027-01-15',
        hora: '15:30',
        modalidad: 'VIRTUAL',
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('crea entrevista, cambia el estado y notifica a ambas partes en una transacción', async () => {
    const futureDate = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
      .toISOString()
      .slice(0, 10);
    const interview = { id: 'entrevista-1' };
    const transaction = {
      entrevista: { create: vi.fn().mockResolvedValue(interview) },
      aplicacion: { update: vi.fn().mockResolvedValue({}) },
      historialEstadoPostulacion: { create: vi.fn().mockResolvedValue({}) },
      notificacion: { create: vi.fn().mockResolvedValue({}) },
    };
    prisma.aplicacion.findUnique.mockResolvedValue({
      id: 'postulacion-1',
      estado: 'PRESELECCIONADA',
      oferta: { organizacion: { usuarioId: 7 } },
      candidato: { usuarioId: 8 },
    });
    prisma.entrevista.findFirst.mockResolvedValue(null);
    postulaciones.validarProcesamiento.mockResolvedValue(undefined);
    prisma.$transaction.mockImplementation((callback) => callback(transaction));

    await expect(
      service.crear(7, 'postulacion-1', {
        fecha: futureDate,
        hora: '15:30',
        modalidad: 'VIRTUAL',
      }),
    ).resolves.toBe(interview);
    expect(transaction.aplicacion.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: { estado: 'EN_ENTREVISTA' },
      }),
    );
    expect(transaction.historialEstadoPostulacion.create).toHaveBeenCalled();
    expect(transaction.notificacion.create).toHaveBeenCalledTimes(2);
  });

  it('rechaza una postulación que no está preseleccionada', async () => {
    prisma.aplicacion.findUnique.mockResolvedValue({
      id: 'postulacion-1',
      estado: 'ENVIADA',
      oferta: { organizacion: { usuarioId: 7 } },
      candidato: { usuarioId: 8 },
    });
    postulaciones.validarProcesamiento.mockResolvedValue(undefined);

    await expect(
      service.crear(7, 'postulacion-1', {
        fecha: '2027-01-15',
        hora: '15:30',
        modalidad: 'VIRTUAL',
      }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.entrevista.findFirst).not.toHaveBeenCalled();
  });

  it('rechaza una fecha de entrevista inválida o pasada', async () => {
    prisma.aplicacion.findUnique.mockResolvedValue({
      id: 'postulacion-1',
      estado: 'PRESELECCIONADA',
      oferta: { organizacion: { usuarioId: 7 } },
      candidato: { usuarioId: 8 },
    });
    prisma.entrevista.findFirst.mockResolvedValue(null);
    postulaciones.validarProcesamiento.mockResolvedValue(undefined);

    await expect(
      service.crear(7, 'postulacion-1', {
        fecha: 'fecha-invalida',
        hora: '15:30',
        modalidad: 'VIRTUAL',
      }),
    ).rejects.toBeInstanceOf(ConflictException);
    await expect(
      service.crear(7, 'postulacion-1', {
        fecha: '2000-01-01',
        hora: '15:30',
        modalidad: 'VIRTUAL',
      }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('permite consultar entrevista a un participante y niega a terceros', async () => {
    const interview = {
      postulacion: {
        candidato: { usuarioId: 8 },
        oferta: { organizacion: { usuarioId: 7 } },
      },
    };
    prisma.entrevista.findUnique.mockResolvedValue(interview);

    await expect(service.obtener(8, 'entrevista-1')).resolves.toBe(interview);
    await expect(service.obtener(99, 'entrevista-1')).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('devuelve 404 al consultar una entrevista inexistente', async () => {
    prisma.entrevista.findUnique.mockResolvedValue(null);

    await expect(
      service.obtener(7, 'entrevista-inexistente'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('lista entrevistas de ambas partes con paginación', async () => {
    const interviews = [{ id: 'entrevista-1' }];
    prisma.$transaction.mockResolvedValue([interviews, 3]);

    await expect(
      service.listar(7, { page: 2, size: 2 }),
    ).resolves.toEqual({
      content: interviews,
      page: 2,
      size: 2,
      totalElements: 3,
      totalPages: 2,
    });
    expect(prisma.entrevista.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        skip: 2,
        take: 2,
        where: {
          OR: [
            { postulacion: { candidato: { usuarioId: 7 } } },
            { postulacion: { oferta: { organizacion: { usuarioId: 7 } } } },
          ],
        },
      }),
    );
  });

  it('rechaza actualizar una entrevista inexistente o ajena', async () => {
    prisma.entrevista.findUnique.mockResolvedValue(null);
    await expect(
      service.actualizar(7, 'entrevista-inexistente', {}),
    ).rejects.toBeInstanceOf(NotFoundException);

    prisma.entrevista.findUnique.mockResolvedValue({
      postulacionId: 'postulacion-1',
      postulacion: { oferta: { organizacion: { usuarioId: 9 } } },
    });
    await expect(
      service.actualizar(7, 'entrevista-1', {}),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(postulaciones.validarProcesamiento).not.toHaveBeenCalled();
  });

  it('rechaza modificar la entrevista a una fecha u hora que ya pasó', async () => {
    prisma.entrevista.findUnique.mockResolvedValue({
      postulacionId: 'postulacion-1',
      fecha: new Date('2000-01-01T00:00:00.000Z'),
      hora: '09:00',
      postulacion: { oferta: { organizacion: { usuarioId: 7 } } },
    });
    postulaciones.validarProcesamiento.mockResolvedValue(undefined);

    await expect(
      service.actualizar(7, 'entrevista-1', { fecha: 'fecha-invalida' }),
    ).rejects.toBeInstanceOf(ConflictException);
    await expect(
      service.actualizar(7, 'entrevista-1', { hora: '09:00' }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.entrevista.update).not.toHaveBeenCalled();
  });

  it('actualiza datos opcionales sin cambiar fecha u hora', async () => {
    const interview = {
      postulacionId: 'postulacion-1',
      fecha: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      hora: '09:00',
      postulacion: { oferta: { organizacion: { usuarioId: 7 } } },
    };
    const updated = { id: 'entrevista-1', modalidad: 'PRESENCIAL' };
    prisma.entrevista.findUnique.mockResolvedValue(interview);
    prisma.entrevista.update.mockResolvedValue(updated);
    postulaciones.validarProcesamiento.mockResolvedValue(undefined);

    await expect(
      service.actualizar(7, 'entrevista-1', {
        modalidad: 'PRESENCIAL',
        enlaceReunion: null,
      }),
    ).resolves.toBe(updated);
    expect(prisma.entrevista.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: { modalidad: 'PRESENCIAL', enlaceReunion: null },
      }),
    );

    await service.actualizar(7, 'entrevista-1', {});
    expect(prisma.entrevista.update).toHaveBeenLastCalledWith(
      expect.objectContaining({ data: {} }),
    );
  });

  it('valida la fecha futura al actualizar y guarda todos los campos enviados', async () => {
    const interview = {
      postulacionId: 'postulacion-1',
      fecha: new Date(),
      hora: '09:00',
      postulacion: { oferta: { organizacion: { usuarioId: 7 } } },
    };
    const futureDate = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
      .toISOString()
      .slice(0, 10);
    prisma.entrevista.findUnique.mockResolvedValue(interview);
    prisma.entrevista.update.mockResolvedValue({ id: 'entrevista-1' });
    postulaciones.validarProcesamiento.mockResolvedValue(undefined);

    await service.actualizar(7, 'entrevista-1', {
      fecha: futureDate,
      hora: '16:00',
      modalidad: 'VIRTUAL',
      enlaceReunion: 'https://meet.example.invalid/room',
    });
    expect(prisma.entrevista.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: {
          fecha: new Date(`${futureDate}T00:00:00.000Z`),
          hora: '16:00',
          modalidad: 'VIRTUAL',
          enlaceReunion: 'https://meet.example.invalid/room',
        },
      }),
    );
  });
});
