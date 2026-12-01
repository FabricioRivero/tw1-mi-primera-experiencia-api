import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PasswordService } from '../auth/password.service.js';
import { PrismaService } from '../database/prisma.service.js';
import { AdministracionService } from './administracion.service.js';

describe('AdministracionService', () => {
  let service: AdministracionService;

  const prisma = {
    oportunidad: {
      findUnique: vi.fn(),
      update: vi.fn(),
    },
    denuncia: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      count: vi.fn(),
    },
    organizacion: { findUnique: vi.fn() },
    candidato: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
    },
    aplicacion: {
      findMany: vi.fn(),
      updateMany: vi.fn(),
    },
    usuario: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      count: vi.fn(),
    },
    rol: { findUnique: vi.fn() },
    catalogo: {
      findMany: vi.fn(),
      findFirst: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
    },
    invitacion: { updateMany: vi.fn() },
    $transaction: vi.fn(),
  };

  const passwords = {
    hash: vi.fn(),
  };

  beforeEach(async () => {
    vi.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AdministracionService,
        { provide: PrismaService, useValue: prisma },
        { provide: PasswordService, useValue: passwords },
      ],
    }).compile();
    service = module.get(AdministracionService);
  });

  it('rechaza denunciar una oferta que no existe', async () => {
    prisma.oportunidad.findUnique.mockResolvedValue(null);

    await expect(
      service.denunciarOferta(7, 'oferta-inexistente', {
        motivo: 'Información inexacta',
        descripcion: 'La información publicada requiere revisión.',
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('crea una denuncia de oferta con los datos enviados', async () => {
    prisma.oportunidad.findUnique.mockResolvedValue({ id: 'oferta-1' });
    prisma.denuncia.create.mockResolvedValue({
      id: 'denuncia-1',
      tipo: 'OFERTA',
    });

    await expect(
      service.denunciarOferta(7, 'oferta-1', {
        motivo: 'Información inexacta',
        descripcion: 'La información publicada requiere revisión.',
      }),
    ).resolves.toMatchObject({
      id: 'denuncia-1',
      tipo: 'OFERTA',
    });
    expect(prisma.denuncia.create).toHaveBeenCalledWith({
      data: {
        tipo: 'OFERTA',
        motivo: 'Información inexacta',
        descripcion: 'La información publicada requiere revisión.',
        reportanteUsuarioId: 7,
        ofertaId: 'oferta-1',
      },
    });
  });

  it('impide que una organización no verificada denuncie a un candidato', async () => {
    prisma.organizacion.findUnique.mockResolvedValue({
      id: 'organizacion-1',
      estadoVerificacion: 'PENDIENTE',
    });

    await expect(
      service.denunciarCandidato(7, 'candidato-1', {
        motivo: 'Información falsa',
        descripcion: 'Los datos del perfil no son consistentes.',
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('exige resolución al retirar una oferta', async () => {
    await expect(
      service.resolverOferta('oferta-1', 'retiro', {}),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('desestima una denuncia de oferta existente', async () => {
    prisma.denuncia.findUnique.mockResolvedValue({
      id: 'denuncia-1',
      tipo: 'OFERTA',
      estado: 'PENDIENTE',
    });
    prisma.denuncia.update.mockResolvedValue({
      id: 'denuncia-1',
      estado: 'DESESTIMADA',
    });

    await expect(
      service.desestimarDenuncia('denuncia-1', {
        resolucion: 'No se confirmó ninguna infracción.',
      }),
    ).resolves.toMatchObject({ estado: 'DESESTIMADA' });
  });

  it('rechaza modificar la cuenta de otro administrador', async () => {
    prisma.usuario.findUnique.mockResolvedValue({
      id: 9,
      rol: { nombre: 'ADMINISTRADOR' },
    });

    await expect(
      service.cambiarEstadoCuenta('usuario-9', 'SUSPENDIDA'),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('crea un administrador con correo normalizado y contraseña cifrada', async () => {
    prisma.rol.findUnique.mockResolvedValue({ id: 3 });
    passwords.hash.mockResolvedValue('hash-seguro');
    prisma.usuario.create.mockResolvedValue({
      publicId: 'usuario-3',
      email: 'nuevo@ejemplo.com',
      nombrePublico: 'Administrador nuevo',
      rol: { nombre: 'ADMINISTRADOR' },
    });

    await expect(
      service.crearAdministrador({
        correo: ' Nuevo@Ejemplo.com ',
        password: 'Clave-segura-123',
        nombre: ' Administrador nuevo ',
      }),
    ).resolves.toEqual({
      id: 'usuario-3',
      correo: 'nuevo@ejemplo.com',
      nombre: 'Administrador nuevo',
      rol: 'ADMINISTRADOR',
    });
    expect(passwords.hash).toHaveBeenCalledWith('Clave-segura-123');
  });

  it('rechaza crear un catálogo duplicado dentro de la misma jerarquía', async () => {
    const transaction = {
      catalogo: {
        findFirst: vi.fn().mockResolvedValue({ id: 'catalogo-1' }),
        create: vi.fn(),
      },
    };
    prisma.$transaction.mockImplementation(
      (callback: (tx: typeof transaction) => unknown) => callback(transaction),
    );

    await expect(
      service.crearCatalogo('ciudades', {
        nombre: 'Sucre',
      }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(transaction.catalogo.create).not.toHaveBeenCalled();
  });

  it('incorpora una habilidad libre al catálogo cuando no existe', async () => {
    prisma.catalogo.findFirst.mockResolvedValue(null);
    prisma.catalogo.create.mockResolvedValue({
      id: 'habilidad-1',
      nombre: 'Trabajo en equipo',
      tipo: 'HABILIDAD',
    });

    await expect(
      service.incorporarHabilidadLibre(' Trabajo en equipo ', {
        tipo: 'HABILIDAD',
      }),
    ).resolves.toMatchObject({
      id: 'habilidad-1',
      nombre: 'Trabajo en equipo',
    });
  });
});
