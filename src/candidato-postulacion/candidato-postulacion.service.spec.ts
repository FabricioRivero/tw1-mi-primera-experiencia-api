import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PrismaService } from '../database/prisma.service.js';
import { PostulacionesService } from '../postulaciones/postulaciones.service.js';
import { CandidatoPostulacionService } from './candidato-postulacion.service.js';

type CandidateFixture = {
  id: string;
  nombres: string;
  apellidos: string;
  telefono: string | null;
  universidadId: string | null;
  carreraId: string | null;
  ciudadId: string | null;
  estadoAcademico: string | null;
  periodoTipo: string | null;
  periodoNumero: number | null;
  anioEgreso: number | null;
  anioTitulacion: number | null;
  habilidadIds: string[];
  otrasHabilidades: string | null;
  experienciaEstado: string;
  proyectosEstado: string;
  voluntariadoEstado: string;
};

type OfferFixture = {
  id: string;
  version: number;
  titulo: string;
  estado: string;
  suspendidaPorModeracion: boolean;
  fechaLimite: Date;
  carreraIds: string[];
  abiertaATodasLasCarreras: boolean;
  requisitos: {
    id: string;
    tipo: string;
    habilidadId?: string | null;
    clasificacion: string;
    descripcion: string;
  }[];
  documentosSolicitados: { tipoDocumentoId: string; obligatorio: boolean }[];
  organizacion: {
    id: string;
    usuarioId: number;
    estadoVerificacion: string;
    usuario: { estadoCuenta: string };
  };
};

describe('CandidatoPostulacionService', () => {
  let service: CandidatoPostulacionService;
  const prisma = {
    candidato: { findUnique: vi.fn() },
    oportunidad: { findUnique: vi.fn() },
    denuncia: { findFirst: vi.fn() },
    documento: { findMany: vi.fn() },
    catalogo: { findMany: vi.fn() },
    itemPerfil: { findMany: vi.fn() },
    aplicacion: {
      updateMany: vi.fn(),
      findMany: vi.fn(),
      count: vi.fn(),
    },
    historialEstadoPostulacion: { create: vi.fn() },
    $transaction: vi.fn(),
  };
  const postulaciones = {
    obtener: vi.fn(),
    validarProcesamiento: vi.fn(),
  };
  const candidatoValido = (): CandidateFixture => ({
    id: 'candidato-1',
    nombres: 'Ana',
    apellidos: 'Prueba',
    telefono: '70000000',
    universidadId: 'universidad-1',
    carreraId: 'carrera-1',
    ciudadId: 'ciudad-1',
    estadoAcademico: 'ESTUDIANTE_ACTIVO',
    periodoTipo: 'SEMESTRE',
    periodoNumero: 8,
    anioEgreso: null,
    anioTitulacion: null,
    habilidadIds: ['habilidad-1'],
    otrasHabilidades: null,
    experienciaEstado: 'TIENE',
    proyectosEstado: 'TIENE',
    voluntariadoEstado: 'TIENE',
  });
  const ofertaValida = (): OfferFixture => ({
    id: 'oferta-1',
    version: 1,
    titulo: 'Pasantía de prueba',
    estado: 'ABIERTA',
    suspendidaPorModeracion: false,
    fechaLimite: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
    carreraIds: ['carrera-1'],
    abiertaATodasLasCarreras: false,
    requisitos: [],
    documentosSolicitados: [],
    organizacion: {
      id: 'organizacion-1',
      usuarioId: 9,
      estadoVerificacion: 'VERIFICADA',
      usuario: { estadoCuenta: 'ACTIVA' },
    },
  });

  beforeEach(async () => {
    vi.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CandidatoPostulacionService,
        { provide: PrismaService, useValue: prisma },
        { provide: PostulacionesService, useValue: postulaciones },
      ],
    }).compile();
    service = module.get(CandidatoPostulacionService);
  });

  function prepararValidacion(
    candidate = candidatoValido(),
    offer = ofertaValida(),
  ) {
    prisma.candidato.findUnique.mockResolvedValue(candidate);
    prisma.oportunidad.findUnique.mockResolvedValue(offer);
    prisma.catalogo.findMany
      .mockResolvedValueOnce([{ id: 'habilidad-1' }])
      .mockResolvedValueOnce([
        { id: 'universidad-1', tipo: 'UNIVERSIDAD' },
        { id: 'carrera-1', tipo: 'CARRERA' },
        { id: 'ciudad-1', tipo: 'CIUDAD' },
      ]);
    prisma.itemPerfil.findMany.mockResolvedValue([
      { tipo: 'EXPERIENCIA' },
      { tipo: 'PROYECTO' },
      { tipo: 'VOLUNTARIADO' },
    ]);
  }

  function prepararPostulacion() {
    prisma.candidato.findUnique.mockResolvedValue(candidatoValido());
    prisma.oportunidad.findUnique.mockResolvedValue(ofertaValida());
    prisma.denuncia.findFirst.mockResolvedValue(null);
    prisma.documento.findMany.mockResolvedValue([]);
    vi.spyOn(service, 'validar').mockResolvedValue({
      cumple: true,
      faltaCompletar: [],
      incumple: [],
    });
  }

  it('rechaza documentos que la oportunidad no solicitó', async () => {
    prisma.candidato.findUnique.mockResolvedValue({
      id: 'candidato-1',
      nombres: 'Ana',
      apellidos: 'Prueba',
      telefono: '70000000',
      universidadId: 'universidad-1',
      carreraId: 'carrera-1',
      ciudadId: 'ciudad-1',
      estadoAcademico: 'ESTUDIANTE_ACTIVO',
      periodoTipo: 'SEMESTRE',
      periodoNumero: 8,
      anioEgreso: null,
      anioTitulacion: null,
      habilidadIds: ['habilidad-1'],
      otrasHabilidades: null,
    });
    prisma.oportunidad.findUnique.mockResolvedValue({
      id: 'oferta-1',
      version: 1,
      estado: 'ABIERTA',
      suspendidaPorModeracion: false,
      fechaLimite: new Date('2027-12-31'),
      carreraIds: [],
      abiertaATodasLasCarreras: true,
      requisitos: [],
      documentosSolicitados: [{ tipoDocumentoId: 'cv', obligatorio: true }],
      organizacion: {
        id: 'organizacion-1',
        usuarioId: 7,
        estadoVerificacion: 'VERIFICADA',
        usuario: { estadoCuenta: 'ACTIVA' },
      },
    });
    prisma.denuncia.findFirst.mockResolvedValue(null);
    prisma.documento.findMany.mockResolvedValue([
      { tipoDocumentoId: 'carta', id: 'documento-1' },
    ]);
    vi.spyOn(service, 'validar').mockResolvedValue({
      faltaCompletar: [],
      incumple: [],
    } as never);

    await expect(
      service.postular(7, 'oferta-1', {
        documentoIds: ['documento-1'],
      }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('rechaza validar el perfil si la cuenta no pertenece a un candidato', async () => {
    prisma.candidato.findUnique.mockResolvedValue(null);

    await expect(service.validar(7, 'oferta-1')).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    expect(prisma.oportunidad.findUnique).not.toHaveBeenCalled();
  });

  it('confirma un perfil completo que cumple los requisitos excluyentes', async () => {
    prepararValidacion();
    prisma.oportunidad.findUnique.mockResolvedValue({
      ...ofertaValida(),
      requisitos: [
        {
          id: 'requisito-habilidad',
          tipo: 'HABILIDAD',
          habilidadId: 'habilidad-1',
          clasificacion: 'EXCLUYENTE',
          descripcion: 'Conocer programación',
        },
        {
          id: 'requisito-academico',
          tipo: 'ACADEMICO',
          clasificacion: 'EXCLUYENTE',
          descripcion: 'Estudiar la carrera requerida',
        },
        {
          id: 'requisito-no-excluyente',
          tipo: 'HABILIDAD',
          habilidadId: 'otra-habilidad',
          clasificacion: 'DESEABLE',
          descripcion: 'Conocer otra tecnología',
        },
      ],
    });

    await expect(service.validar(7, 'oferta-1')).resolves.toEqual({
      cumple: true,
      incumple: [],
      faltaCompletar: [],
    });
  });

  it('reporta campos incompletos del perfil y de las secciones', async () => {
    prepararValidacion(
      {
        ...candidatoValido(),
        nombres: ' ',
        apellidos: '',
        telefono: null,
        universidadId: null,
        carreraId: null,
        ciudadId: null,
        habilidadIds: [],
        estadoAcademico: null,
        experienciaEstado: 'SIN_RESPONDER',
        proyectosEstado: 'SIN_RESPONDER',
        voluntariadoEstado: 'SIN_RESPONDER',
      },
      ofertaValida(),
    );
    prisma.catalogo.findMany
      .mockReset()
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([]);
    prisma.itemPerfil.findMany.mockResolvedValue([]);

    const result = await service.validar(7, 'oferta-1');

    expect(result.cumple).toBe(false);
    expect(result.faltaCompletar.map(({ campo }) => campo)).toEqual(
      expect.arrayContaining([
        'nombres',
        'apellidos',
        'telefono',
        'universidadId',
        'carreraId',
        'ciudadId',
        'habilidadIds',
        'estadoAcademico',
        'experiencia',
        'proyectos',
        'voluntariado',
      ]),
    );
  });

  it('identifica habilidades y carrera que incumplen requisitos excluyentes', async () => {
    prepararValidacion(
      { ...candidatoValido(), carreraId: 'carrera-actual' },
      {
        ...ofertaValida(),
        carreraIds: ['carrera-requerida'],
        requisitos: [
          {
            id: 'requisito-habilidad',
            tipo: 'HABILIDAD',
            habilidadId: 'habilidad-requerida',
            clasificacion: 'EXCLUYENTE',
            descripcion: 'Debe conocer programación',
          },
          {
            id: 'requisito-academico',
            tipo: 'ACADEMICO',
            clasificacion: 'EXCLUYENTE',
            descripcion: 'Debe estudiar la carrera requerida',
          },
        ],
      },
    );

    const result = await service.validar(7, 'oferta-1');

    expect(result.cumple).toBe(false);
    expect(result.incumple.map(({ requisitoId }) => requisitoId)).toEqual([
      'requisito-habilidad',
      'requisito-academico',
    ]);
  });

  it('reporta periodos de estudio y años de egreso o titulación inválidos', async () => {
    const candidate = {
      ...candidatoValido(),
      periodoTipo: 'SEMESTRE',
      periodoNumero: 13,
    };
    prepararValidacion(candidate);
    await expect(service.validar(7, 'oferta-1')).resolves.toMatchObject({
      faltaCompletar: expect.arrayContaining([
        expect.objectContaining({ campo: 'periodoNumero' }),
      ]),
    });

    prepararValidacion({
      ...candidatoValido(),
      estadoAcademico: 'EGRESADO',
      anioEgreso: new Date().getFullYear() + 1,
    });
    await expect(service.validar(7, 'oferta-1')).resolves.toMatchObject({
      faltaCompletar: expect.arrayContaining([
        expect.objectContaining({ campo: 'anioEgreso' }),
      ]),
    });

    prepararValidacion({
      ...candidatoValido(),
      estadoAcademico: 'TITULADO',
      anioTitulacion: 2019,
    });
    await expect(service.validar(7, 'oferta-1')).resolves.toMatchObject({
      faltaCompletar: expect.arrayContaining([
        expect.objectContaining({ campo: 'anioTitulacion' }),
      ]),
    });

    prepararValidacion({
      ...candidatoValido(),
      estadoAcademico: 'TITULADO',
      anioTitulacion: new Date().getFullYear(),
    });
    await expect(service.validar(7, 'oferta-1')).resolves.toMatchObject({
      faltaCompletar: expect.not.arrayContaining([
        expect.objectContaining({ campo: 'anioTitulacion' }),
      ]),
    });
  });

  it('reporta el periodo faltante y secciones con respuesta incompleta', async () => {
    prepararValidacion({
      ...candidatoValido(),
      periodoTipo: null,
      periodoNumero: null,
    });
    prisma.itemPerfil.findMany.mockResolvedValue([]);

    await expect(service.validar(7, 'oferta-1')).resolves.toMatchObject({
      faltaCompletar: expect.arrayContaining([
        expect.objectContaining({ campo: 'periodoTipo' }),
        expect.objectContaining({ campo: 'periodoNumero' }),
        expect.objectContaining({ campo: 'experiencia' }),
        expect.objectContaining({ campo: 'proyectos' }),
        expect.objectContaining({ campo: 'voluntariado' }),
      ]),
    });
  });

  it('devuelve 404 al validar una oportunidad inexistente', async () => {
    prisma.candidato.findUnique.mockResolvedValue({ id: 'candidato-1' });
    prisma.oportunidad.findUnique.mockResolvedValue(null);

    await expect(
      service.validar(7, 'oferta-inexistente'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('rechaza postular a una oportunidad vencida o cerrada', async () => {
    prisma.candidato.findUnique.mockResolvedValue({ id: 'candidato-1' });
    prisma.oportunidad.findUnique.mockResolvedValue({
      estado: 'CERRADA',
      suspendidaPorModeracion: false,
      fechaLimite: new Date(Date.now() + 24 * 60 * 60 * 1000),
      organizacion: {
        estadoVerificacion: 'VERIFICADA',
        usuario: { estadoCuenta: 'ACTIVA' },
      },
    });

    await expect(
      service.postular(7, 'oferta-1', { documentoIds: [] }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.denuncia.findFirst).not.toHaveBeenCalled();
  });

  it('rechaza adjuntar dos veces el mismo documento', async () => {
    prisma.candidato.findUnique.mockResolvedValue({ id: 'candidato-1' });
    prisma.oportunidad.findUnique.mockResolvedValue({
      id: 'oferta-1',
      estado: 'ABIERTA',
      suspendidaPorModeracion: false,
      fechaLimite: new Date(Date.now() + 24 * 60 * 60 * 1000),
      organizacion: {
        id: 'organizacion-1',
        usuarioId: 9,
        estadoVerificacion: 'VERIFICADA',
        usuario: { estadoCuenta: 'ACTIVA' },
      },
      documentosSolicitados: [],
    });
    prisma.denuncia.findFirst.mockResolvedValue(null);
    prisma.documento.findMany.mockResolvedValue([
      { id: 'documento-1', tipoDocumentoId: 'cv' },
    ]);
    vi.spyOn(service, 'validar').mockResolvedValue({
      cumple: true,
      faltaCompletar: [],
      incumple: [],
    });

    await expect(
      service.postular(7, 'oferta-1', {
        documentoIds: ['documento-1', 'documento-1'],
      }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('crea una postulación y vincula una invitación pendiente dentro de la transacción', async () => {
    prepararPostulacion();
    prisma.oportunidad.findUnique.mockResolvedValue({
      ...ofertaValida(),
      documentosSolicitados: [
        { tipoDocumentoId: 'cv', obligatorio: true },
      ],
    });
    const application = { id: 'postulacion-1' };
    const transaction = {
      aplicacion: {
        findFirst: vi.fn().mockResolvedValue(null),
        create: vi.fn().mockResolvedValue(application),
      },
      invitacion: {
        findFirst: vi.fn().mockResolvedValue({ id: 'invitacion-1' }),
        update: vi.fn().mockResolvedValue({}),
      },
      notificacion: { create: vi.fn().mockResolvedValue({}) },
    };
    prisma.documento.findMany.mockResolvedValue([
      {
        id: 'documento-1',
        tipoDocumentoId: 'cv',
        nombreArchivo: 'cv.pdf',
        rutaAlmacenamiento: 'documentos/cv.pdf',
      },
    ]);
    prisma.$transaction.mockImplementation((callback, options) => {
      expect(options).toEqual({ isolationLevel: 'Serializable' });
      return callback(transaction);
    });

    await expect(
      service.postular(7, 'oferta-1', { documentoIds: ['documento-1'] }),
    ).resolves.toBe(application);
    expect(transaction.aplicacion.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          invitacionId: 'invitacion-1',
          origen: 'INVITACION',
          estado: 'ENVIADA',
        }),
      }),
    );
    expect(transaction.invitacion.update).toHaveBeenCalledWith({
      where: { id: 'invitacion-1' },
      data: expect.objectContaining({ estado: 'ACEPTADA' }),
    });
    expect(transaction.notificacion.create).toHaveBeenCalledTimes(2);
  });

  it('crea una postulación directa cuando no hay invitación pendiente', async () => {
    prepararPostulacion();
    const application = { id: 'postulacion-directa' };
    const transaction = {
      aplicacion: {
        findFirst: vi.fn().mockResolvedValue(null),
        create: vi.fn().mockResolvedValue(application),
      },
      invitacion: {
        findFirst: vi.fn().mockResolvedValue(null),
        update: vi.fn(),
      },
      notificacion: { create: vi.fn().mockResolvedValue({}) },
    };
    prisma.$transaction.mockImplementation((callback) => callback(transaction));

    await expect(
      service.postular(7, 'oferta-1', { documentoIds: [] }),
    ).resolves.toBe(application);
    expect(transaction.aplicacion.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ origen: 'DIRECTA' }),
      }),
    );
    expect(transaction.invitacion.update).not.toHaveBeenCalled();
  });

  it('detecta una postulación duplicada durante la transacción', async () => {
    prepararPostulacion();
    const transaction = {
      aplicacion: {
        findFirst: vi.fn().mockResolvedValue({ id: 'postulacion-existente' }),
      },
      invitacion: { findFirst: vi.fn() },
    };
    prisma.$transaction.mockImplementation((callback) => callback(transaction));

    await expect(
      service.postular(7, 'oferta-1', { documentoIds: [] }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(transaction.invitacion.findFirst).not.toHaveBeenCalled();
  });

  it('traduce conflictos de serialización de Prisma a duplicidad', async () => {
    prepararPostulacion();
    prisma.$transaction.mockRejectedValue({ code: 'P2034' });

    await expect(
      service.postular(7, 'oferta-1', { documentoIds: [] }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('bloquea postulaciones cuando hay una denuncia pendiente de la organización', async () => {
    prepararPostulacion();
    prisma.denuncia.findFirst.mockResolvedValue({ id: 'denuncia-1' });

    await expect(
      service.postular(7, 'oferta-1', { documentoIds: [] }),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.documento.findMany).not.toHaveBeenCalled();
  });

  it.each([
    [{ faltaCompletar: [{ campo: 'telefono' }], incumple: [] }],
    [{ faltaCompletar: [], incumple: [{ requisitoId: 'requisito-1' }] }],
  ])('rechaza postulaciones con validación de perfil no satisfactoria', async (result) => {
    prepararPostulacion();
    vi.spyOn(service, 'validar').mockResolvedValue(result as never);

    await expect(
      service.postular(7, 'oferta-1', { documentoIds: [] }),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);
    expect(prisma.documento.findMany).not.toHaveBeenCalled();
  });

  it('rechaza documentos que no pertenecen al candidato', async () => {
    prepararPostulacion();
    prisma.documento.findMany.mockResolvedValue([]);

    await expect(
      service.postular(7, 'oferta-1', { documentoIds: ['documento-ajeno'] }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('rechaza una postulación sin todos los documentos obligatorios', async () => {
    prepararPostulacion();
    prisma.oportunidad.findUnique.mockResolvedValue({
      ...ofertaValida(),
      documentosSolicitados: [
        { tipoDocumentoId: 'cv', obligatorio: true },
      ],
    });
    prisma.documento.findMany.mockResolvedValue([]);

    await expect(
      service.postular(7, 'oferta-1', { documentoIds: [] }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('lista las postulaciones propias con paginación', async () => {
    const applications = [{ id: 'postulacion-1' }];
    prisma.candidato.findUnique.mockResolvedValue({ id: 'candidato-1' });
    prisma.$transaction.mockResolvedValue([applications, 3]);

    await expect(service.listarPropias(7, 2, 2)).resolves.toEqual({
      content: applications,
      page: 2,
      size: 2,
      totalElements: 3,
      totalPages: 2,
    });
    expect(prisma.aplicacion.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { candidatoId: 'candidato-1' },
        skip: 2,
        take: 2,
      }),
    );
    expect(prisma.aplicacion.count).toHaveBeenCalledWith({
      where: { candidatoId: 'candidato-1' },
    });
  });

  it('acepta una postulación seleccionada y notifica a la organización', async () => {
    const updated = { id: 'postulacion-1', estado: 'ACEPTADA' };
    const transaction = {
      aplicacion: {
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
        findUniqueOrThrow: vi.fn().mockResolvedValue(updated),
      },
      historialEstadoPostulacion: { create: vi.fn().mockResolvedValue({}) },
      notificacion: { create: vi.fn().mockResolvedValue({}) },
    };
    postulaciones.obtener.mockResolvedValue({
      id: 'postulacion-1',
      estado: 'SELECCIONADA',
      candidato: { usuarioId: 7 },
      oferta: { organizacion: { usuarioId: 9 } },
    });
    postulaciones.validarProcesamiento.mockResolvedValue(undefined);
    prisma.$transaction.mockImplementation((callback) => callback(transaction));

    await expect(
      service.aceptarOferta(7, 'postulacion-1'),
    ).resolves.toBe(updated);
    expect(transaction.aplicacion.updateMany).toHaveBeenCalledWith({
      where: { id: 'postulacion-1', estado: 'SELECCIONADA' },
      data: { estado: 'ACEPTADA' },
    });
    expect(transaction.historialEstadoPostulacion.create).toHaveBeenCalled();
    expect(transaction.notificacion.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ usuarioId: 9 }),
      }),
    );
  });

  it('rechaza una oferta seleccionada y libera la vacante cerrada por cupo', async () => {
    const updated = {
      id: 'postulacion-1',
      estado: 'RECHAZO_LA_OFERTA',
    };
    const transaction = {
      aplicacion: {
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
        findUniqueOrThrow: vi.fn().mockResolvedValue(updated),
      },
      historialEstadoPostulacion: { create: vi.fn().mockResolvedValue({}) },
      oportunidad: { updateMany: vi.fn().mockResolvedValue({ count: 1 }) },
      notificacion: { create: vi.fn().mockResolvedValue({}) },
    };
    postulaciones.obtener.mockResolvedValue({
      id: 'postulacion-1',
      estado: 'SELECCIONADA',
      candidato: { usuarioId: 7 },
      ofertaId: 'oferta-1',
      oferta: {
        organizacion: { usuarioId: 9 },
        cerradaPorVacantes: true,
        fechaLimite: new Date(Date.now() + 24 * 60 * 60 * 1000),
      },
    });
    postulaciones.validarProcesamiento.mockResolvedValue(undefined);
    prisma.$transaction.mockImplementation((callback) => callback(transaction));

    await expect(
      service.rechazarOferta(7, 'postulacion-1'),
    ).resolves.toBe(updated);
    expect(transaction.oportunidad.updateMany).toHaveBeenCalledWith({
      where: { id: 'oferta-1', vacantesCubiertas: { gt: 0 } },
      data: {
        vacantesCubiertas: { decrement: 1 },
        estado: 'ABIERTA',
        cerradaPorVacantes: false,
      },
    });
    expect(transaction.notificacion.create).toHaveBeenCalled();
  });

  it('no completa el rechazo si no hay una vacante cubierta que liberar', async () => {
    const transaction = {
      aplicacion: {
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
        findUniqueOrThrow: vi
          .fn()
          .mockResolvedValue({ id: 'postulacion-1' }),
      },
      historialEstadoPostulacion: { create: vi.fn().mockResolvedValue({}) },
      oportunidad: { updateMany: vi.fn().mockResolvedValue({ count: 0 }) },
      notificacion: { create: vi.fn().mockResolvedValue({}) },
    };
    postulaciones.obtener.mockResolvedValue({
      estado: 'SELECCIONADA',
      candidato: { usuarioId: 7 },
      ofertaId: 'oferta-1',
      oferta: {
        organizacion: { usuarioId: 9 },
        cerradaPorVacantes: false,
        fechaLimite: new Date(Date.now() + 24 * 60 * 60 * 1000),
      },
    });
    postulaciones.validarProcesamiento.mockResolvedValue(undefined);
    prisma.$transaction.mockImplementation((callback) => callback(transaction));

    await expect(
      service.rechazarOferta(7, 'postulacion-1'),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(transaction.notificacion.create).not.toHaveBeenCalled();
  });

  it('permite retirar una postulación activa y registra su historial', async () => {
    const application = {
      id: 'postulacion-1',
      estado: 'ENVIADA',
      candidato: { usuarioId: 7 },
    };
    const transaction = {
      aplicacion: { updateMany: vi.fn().mockResolvedValue({ count: 1 }) },
      historialEstadoPostulacion: { create: vi.fn().mockResolvedValue({}) },
    };
    postulaciones.obtener.mockResolvedValue(application);
    postulaciones.validarProcesamiento.mockResolvedValue(undefined);
    prisma.$transaction.mockImplementation((callback) => callback(transaction));

    await expect(service.retirar(7, 'postulacion-1')).resolves.toEqual({
      mensaje: 'Postulación retirada y conservada en el historial.',
    });
    expect(transaction.aplicacion.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ id: 'postulacion-1' }),
        data: { estado: 'RETIRADA' },
      }),
    );
    expect(transaction.historialEstadoPostulacion.create).toHaveBeenCalled();
  });

  it('no permite que una organización retire una postulación', async () => {
    postulaciones.obtener.mockResolvedValue({
      estado: 'ENVIADA',
      candidato: { usuarioId: 8 },
    });

    await expect(service.retirar(7, 'postulacion-1')).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    expect(postulaciones.validarProcesamiento).not.toHaveBeenCalled();
  });

  it('no permite retirar una postulación seleccionada', async () => {
    postulaciones.obtener.mockResolvedValue({
      estado: 'SELECCIONADA',
      candidato: { usuarioId: 7 },
    });
    postulaciones.validarProcesamiento.mockResolvedValue(undefined);

    await expect(service.retirar(7, 'postulacion-1')).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('detecta que otra solicitud retiró la postulación primero', async () => {
    postulaciones.obtener.mockResolvedValue({
      estado: 'ENVIADA',
      candidato: { usuarioId: 7 },
    });
    postulaciones.validarProcesamiento.mockResolvedValue(undefined);
    prisma.$transaction.mockImplementation((callback) =>
      callback({
        aplicacion: { updateMany: vi.fn().mockResolvedValue({ count: 0 }) },
      }),
    );

    await expect(service.retirar(7, 'postulacion-1')).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('rechaza aceptar o rechazar una postulación que ya no está seleccionada', async () => {
    postulaciones.obtener.mockResolvedValue({
      estado: 'ENVIADA',
      candidato: { usuarioId: 7 },
    });
    postulaciones.validarProcesamiento.mockResolvedValue(undefined);

    await expect(
      service.aceptarOferta(7, 'postulacion-1'),
    ).rejects.toBeInstanceOf(ConflictException);
    await expect(
      service.rechazarOferta(7, 'postulacion-1'),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('detecta carreras al aceptar o rechazar una selección', async () => {
    postulaciones.obtener.mockResolvedValue({
      estado: 'SELECCIONADA',
      candidato: { usuarioId: 7 },
    });
    postulaciones.validarProcesamiento.mockResolvedValue(undefined);
    prisma.$transaction.mockImplementation((callback) =>
      callback({
        aplicacion: { updateMany: vi.fn().mockResolvedValue({ count: 0 }) },
      }),
    );

    await expect(
      service.aceptarOferta(7, 'postulacion-1'),
    ).rejects.toBeInstanceOf(ConflictException);
    await expect(
      service.rechazarOferta(7, 'postulacion-1'),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('permite solo al titular aceptar o rechazar la oferta seleccionada', async () => {
    postulaciones.obtener.mockResolvedValue({
      estado: 'SELECCIONADA',
      candidato: { usuarioId: 8 },
    });

    await expect(
      service.aceptarOferta(7, 'postulacion-1'),
    ).rejects.toBeInstanceOf(ForbiddenException);
    await expect(
      service.rechazarOferta(7, 'postulacion-1'),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(postulaciones.validarProcesamiento).not.toHaveBeenCalled();
  });

  it('mantiene cerrada una oferta al liberar una vacante después de su fecha límite', async () => {
    const transaction = {
      aplicacion: {
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
        findUniqueOrThrow: vi.fn().mockResolvedValue({ id: 'postulacion-1' }),
      },
      historialEstadoPostulacion: { create: vi.fn().mockResolvedValue({}) },
      oportunidad: { updateMany: vi.fn().mockResolvedValue({ count: 1 }) },
      notificacion: { create: vi.fn().mockResolvedValue({}) },
    };
    postulaciones.obtener.mockResolvedValue({
      estado: 'SELECCIONADA',
      candidato: { usuarioId: 7 },
      ofertaId: 'oferta-1',
      oferta: {
        organizacion: { usuarioId: 9 },
        cerradaPorVacantes: true,
        fechaLimite: new Date(Date.now() - 24 * 60 * 60 * 1000),
      },
    });
    postulaciones.validarProcesamiento.mockResolvedValue(undefined);
    prisma.$transaction.mockImplementation((callback) => callback(transaction));

    await service.rechazarOferta(7, 'postulacion-1');
    expect(transaction.oportunidad.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          estado: 'CERRADA',
          cerradaPorVacantes: false,
        }),
      }),
    );
  });
});
