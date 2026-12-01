import { ValidationPipe, VersioningType } from '@nestjs/common';
import { createHash } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { PasswordService } from '../src/auth/password.service.js';
import { PrismaService } from '../src/database/prisma.service.js';
import { applyApiContractDocumentation } from '../src/common/swagger/api-contract-documentation.js';
import { ejecutarCatalogosPublicos } from './catalogos.e2e.js';
import { ejecutarPerfilCandidato } from './candidatos.e2e.js';
import { ejecutarVerificacionOrganizacion } from './organizaciones.e2e.js';
import { ejecutarOfertasPrincipales } from './ofertas.e2e.js';
import { ejecutarPostulacion } from './postulaciones.e2e.js';
import { ejecutarEntrevistas } from './entrevistas.e2e.js';
import { ejecutarOfertasAdicionales } from './ofertas.e2e.js';
import { ejecutarBusquedaCandidatos } from './organizacion-candidatos.e2e.js';
import { ejecutarInvitacionesIniciales } from './invitaciones.e2e.js';
import { ejecutarEstadosPostulacion } from './organizacion-postulacion.e2e.js';
import { ejecutarInvitacionesFinales } from './invitaciones.e2e.js';
import { ejecutarNotificaciones } from './notificaciones.e2e.js';
import { ejecutarAdministracionCatalogos } from './catalogos.e2e.js';
import { ejecutarAdministracion } from './administracion.e2e.js';
import { ejecutarCierreSesionYLimites } from './auth.e2e.js';
import type { E2eFlowState } from './e2e-flow-state.js';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function hasUnspecifiedObjectSchema(
  value: unknown,
  components?: Record<string, unknown>,
): boolean {
  if (!isRecord(value)) return false;
  if ('$ref' in value) {
    if (typeof value.$ref !== 'string') return true;
    const schemaName = value.$ref.split('/').pop();
    const referenced = schemaName ? components?.[schemaName] : undefined;
    return (
      referenced === undefined ||
      hasUnspecifiedObjectSchema(referenced, components)
    );
  }
  if (value.type === 'object') {
    const properties = value.properties;
    if (
      (!isRecord(properties) || Object.keys(properties).length === 0) &&
      !('additionalProperties' in value)
    ) {
      return true;
    }
  }
  return Object.values(value).some((nested) => {
    if (Array.isArray(nested)) {
      return nested.some((item) =>
        hasUnspecifiedObjectSchema(item, components),
      );
    }
    return hasUnspecifiedObjectSchema(nested, components);
  });
}

describe('Flujos de dominio con PostgreSQL (e2e)', () => {
  let app: INestApplication | undefined;
  let prisma: PrismaService;
  let adminToken: string;
  const runId = `qa-${Date.now()}`;
  const requestIpPrefix = createHash('sha256')
    .update(runId)
    .digest('hex')
    .slice(0, 16)
    .match(/.{4}/g)!
    .join(':');
  let requestIpCounter = 0;
  const password = 'Prueba-Integracion-2026!';
  const documentosOrganizacion = (sufijo: string) => [
    {
      tipoDocumentoId: '00000000-0000-4000-8000-00000000a904',
      nombreArchivo: `${runId}-${sufijo}-registro-legal.pdf`,
    },
    {
      tipoDocumentoId: '00000000-0000-4000-8000-00000000a905',
      nombreArchivo: `${runId}-${sufijo}-representacion-legal.pdf`,
    },
    {
      tipoDocumentoId: '00000000-0000-4000-8000-00000000a906',
      nombreArchivo: `${runId}-${sufijo}-constancia-nit.pdf`,
    },
  ];
  const tiposDocumentoRequeridosOrganizacion = [
    '00000000-0000-4000-8000-00000000a904',
    '00000000-0000-4000-8000-00000000a905',
    '00000000-0000-4000-8000-00000000a906',
  ];
  const emails = {
    admin: `${runId}-admin@example.invalid`,
    createdAdmin: `${runId}-admin-created@example.invalid`,
    legacy: `${runId}-legacy@example.invalid`,
    candidate: `${runId}-candidate@example.invalid`,
    candidate2: `${runId}-candidate2@example.invalid`,
    candidate3: `${runId}-candidate3@example.invalid`,
    candidate4: `${runId}-candidate4@example.invalid`,
    organization: `${runId}-organization@example.invalid`,
    organization2: `${runId}-organization2@example.invalid`,
    auditCandidate: `${runId}-audit-candidate@example.invalid`,
    auditOrganization: `${runId}-audit-organization@example.invalid`,
    throttle: `${runId}-throttle@example.invalid`,
    registrationThrottle: `${runId}-registration-throttle@example.invalid`,
  };
  const catalogNames: string[] = [];
  let flowState: E2eFlowState;

  const api = () => request(app!.getHttpServer());
  const authorized = (token: string) => ({
    Authorization: `Bearer ${token}`,
  });
  const futureDate = (days: number) => {
    const date = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
    return date.toISOString().slice(0, 10);
  };
  const expectNoTimestamps = (value: unknown): void => {
    if (Array.isArray(value)) {
      value.forEach(expectNoTimestamps);
      return;
    }
    if (value === null || typeof value !== 'object') return;

    expect(value).not.toHaveProperty('createdAt');
    expect(value).not.toHaveProperty('updatedAt');
    Object.values(value).forEach(expectNoTimestamps);
  };

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.getHttpAdapter().getInstance().set('trust proxy', true);
    app.use((request: Request, _response: Response, next: NextFunction) => {
      if (!request.headers['x-forwarded-for']) {
        request.headers['x-forwarded-for'] =
          `2001:db8:${requestIpPrefix}::${(++requestIpCounter).toString(16)}`;
      }
      next();
    });
    app.setGlobalPrefix('api');
    app.enableVersioning({
      type: VersioningType.URI,
      defaultVersion: '1',
    });
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
    prisma = app.get(PrismaService);

    const role = await prisma.rol.findUniqueOrThrow({
      where: { nombre: 'ADMINISTRADOR' },
    });
    const passwordHash = await moduleFixture
      .get(PasswordService)
      .hash(password);
    await prisma.usuario.create({
      data: {
        email: emails.admin,
        passwordHash,
        nombrePublico: `${runId} Admin`,
        rolId: role.id,
      },
    });

    const login = await api()
      .post('/api/v1/auth/login')
      .send({ correo: emails.admin, password })
      .expect(200);
    adminToken = login.body.access_token as string;
    flowState = {
      adminToken,
      api,
      authorized,
      catalogNames,
      crearCatalogo,
      documentosOrganizacion,
      emails,
      expectNoTimestamps,
      futureDate,
      prisma,
      registrarCandidato,
      runId,
      tiposDocumentoRequeridosOrganizacion,
      password,
    };
  }, 30_000);

  afterAll(async () => {
    if (prisma) {
      const users = await prisma.usuario.findMany({
        where: { email: { in: Object.values(emails) } },
        select: { id: true },
      });
      const userIds = users.map((user) => user.id);
      if (userIds.length) {
        await prisma.denuncia.deleteMany({
          where: { reportanteUsuarioId: { in: userIds } },
        });
        await prisma.historialEstadoPostulacion.deleteMany({
          where: { cambiadoPorId: { in: userIds } },
        });
        await prisma.usuario.deleteMany({
          where: { id: { in: userIds } },
        });
      }
      await prisma.intentoLogin.deleteMany({
        where: { email: { in: Object.values(emails) } },
      });
      await prisma.ventanaLimiteAuth.deleteMany({
        where: { ip: { startsWith: `2001:db8:${requestIpPrefix}::` } },
      });
      if (catalogNames.length) {
        await prisma.catalogo.deleteMany({
          where: { nombre: { in: catalogNames } },
        });
      }
      const [remainingUsers, remainingCatalogs, remainingAttempts] =
        await Promise.all([
          prisma.usuario.count({
            where: { email: { startsWith: runId } },
          }),
          prisma.catalogo.count({
            where: { nombre: { startsWith: runId } },
          }),
          prisma.intentoLogin.count({
            where: { email: { startsWith: runId } },
          }),
        ]);
      expect({
        remainingUsers,
        remainingCatalogs,
        remainingAttempts,
      }).toEqual({
        remainingUsers: 0,
        remainingCatalogs: 0,
        remainingAttempts: 0,
      });
    }
    await app?.close();
  }, 30_000);

  it('responde la consulta de salud en la ruta raíz versionada', async () => {
    await api().get('/api/v1').expect(200).expect('Hello World!');
  });

  it('permite iniciar sesión con las cuentas demo de los tres roles', async () => {
    const candidateLogin = await api()
      .post('/api/v1/auth/login')
      .send({
        correo: 'postulante@ejemplo.com',
        password: 'Postulante-2026!',
      })
      .expect(200);
    expect(candidateLogin.body.usuario.rol).toBe('CANDIDATO');

    const organizationLogin = await api()
      .post('/api/v1/auth/login')
      .send({
        correo: 'organizacion@ejemplo.com',
        password: 'Organizacion-2026!',
      })
      .expect(200);
    expect(organizationLogin.body.usuario.rol).toBe('ORGANIZACION');

    const adminEmail = process.env.INITIAL_ADMIN_EMAIL;
    const adminPassword = process.env.INITIAL_ADMIN_PASSWORD;
    if (adminEmail && adminPassword) {
      const adminLogin = await api()
        .post('/api/v1/auth/login')
        .send({ correo: adminEmail, password: adminPassword })
        .expect(200);
      expect(adminLogin.body.usuario.rol).toBe('ADMINISTRADOR');
    }
  });

  it('contrasta las 106 rutas con la matriz de acceso para los tres roles y sin token', async () => {
    const passwordHash = await app!.get(PasswordService).hash(password);
    const candidateRole = await prisma.rol.findUniqueOrThrow({
      where: { nombre: 'CANDIDATO' },
      select: { id: true },
    });
    const organizationRole = await prisma.rol.findUniqueOrThrow({
      where: { nombre: 'ORGANIZACION' },
      select: { id: true },
    });
    await prisma.usuario.create({
      data: {
        email: emails.auditCandidate,
        passwordHash,
        rolId: candidateRole.id,
        candidato: {
          create: { nombres: 'QA', apellidos: 'Candidato' },
        },
      },
    });
    await prisma.usuario.create({
      data: {
        email: emails.auditOrganization,
        passwordHash,
        rolId: organizationRole.id,
        organizacion: {
          create: {
            razonSocial: 'Organización QA',
            correoInstitucional: emails.auditOrganization,
            telefono: '70000000',
            representante: 'QA',
          },
        },
      },
    });

    const candidateLogin = await api()
      .post('/api/v1/auth/login')
      .send({ correo: emails.auditCandidate, password })
      .expect(200);
    const organizationLogin = await api()
      .post('/api/v1/auth/login')
      .send({ correo: emails.auditOrganization, password })
      .expect(200);
    const auditAdminLogin = await api()
      .post('/api/v1/auth/login')
      .send({ correo: emails.admin, password })
      .expect(200);

    const document = SwaggerModule.createDocument(
      app!,
      new DocumentBuilder().setTitle('Auditoría').setVersion('1.0').build(),
    );
    applyApiContractDocumentation(document);

    const methods = ['get', 'post', 'put', 'patch', 'delete'] as const;
    const operations = Object.entries(document.paths).flatMap(
      ([path, pathItem]) =>
        methods.flatMap((method) => {
          const operation = pathItem[method];
          return operation ? [{ method, path, operation }] : [];
        }),
    );
    expect(operations).toHaveLength(106);

    const logoutRoutes = operations.filter(
      ({ path }) => path === '/api/v1/auth/logout',
    );
    const orderedOperations = [
      ...operations.filter(({ path }) => path !== '/api/v1/auth/logout'),
      ...logoutRoutes,
    ];
    const roles = [
      {
        name: 'Administrador',
        token: auditAdminLogin.body.access_token as string,
      },
      {
        name: 'Candidato',
        token: candidateLogin.body.access_token as string,
      },
      {
        name: 'Organizaciones',
        token: organizationLogin.body.access_token as string,
      },
    ];
    const unknownId = '00000000-0000-4000-8000-000000000000';
    const failures: string[] = [];

    const send = (method: string, route: string, token?: string) => {
      let pending =
        method === 'post'
          ? api().post(route)
          : method === 'put'
            ? api().put(route)
            : method === 'patch'
              ? api().patch(route)
              : method === 'delete'
                ? api().delete(route)
                : api().get(route);
      if (token) pending = pending.set('Authorization', `Bearer ${token}`);
      if (['post', 'put', 'patch'].includes(method)) {
        pending = pending.send({});
      }
      return pending;
    };

    for (const { method, path, operation } of orderedOperations) {
      const route = path.replace(/\{([^}]+)\}/g, (_match, parameter: string) =>
        parameter === 'tipo'
          ? 'habilidades'
          : path === '/api/v1/admin/habilidades-libres/{id}/incorporacion'
            ? 'habilidad-inexistente'
            : unknownId,
      );
      const description = operation.description ?? '';
      const isPublic = description.includes(
        'Endpoint público; no requiere token.',
      );
      const anonymous = await send(method, route);
      if (
        (isPublic && [401, 403].includes(anonymous.status)) ||
        (!isPublic && anonymous.status !== 401) ||
        anonymous.status >= 500
      ) {
        failures.push(
          `${method.toUpperCase()} ${path} anónimo: HTTP ${anonymous.status}`,
        );
      }

      for (const role of roles) {
        const accessLine = description
          .split('\n')
          .find((line) => line.startsWith(`- ${role.name}:`));
        if (!accessLine) {
          failures.push(
            `${method.toUpperCase()} ${path}: falta política para ${role.name}`,
          );
          continue;
        }
        const denied = accessLine.startsWith(`- ${role.name}: Sin acceso.`);
        const conditional =
          accessLine.includes(' si ') ||
          accessLine.includes('solo si') ||
          accessLine.includes('algunas operaciones');
        const result = await send(method, route, role.token);
        if (
          result.status >= 500 ||
          result.status === 401 ||
          (denied && result.status >= 200 && result.status < 300) ||
          (!denied && !conditional && result.status === 403)
        ) {
          failures.push(
            `${method.toUpperCase()} ${path} ${role.name}: HTTP ${result.status}; ${accessLine}`,
          );
        }
      }
    }

    expect(
      failures.slice(0, 80),
      failures.length
        ? `${failures.length} discrepancias:\n${failures.slice(0, 80).join('\n')}`
        : undefined,
    ).toEqual([]);
  }, 120_000);

  it('no expone el registro genérico legado', async () => {
    await api()
      .post('/api/v1/auth/registro')
      .send({ email: emails.legacy, password })
      .expect(404);
  });

  it('documenta la paginación de Swagger con parámetros numéricos', () => {
    const document = SwaggerModule.createDocument(
      app!,
      new DocumentBuilder().setTitle('Pruebas').setVersion('1.0').build(),
    );
    applyApiContractDocumentation(document);

    for (const path of ['/api/v1/catalogos/{tipo}', '/api/v1/ofertas']) {
      const parameters = document.paths[path]?.get?.parameters ?? [];
      expect(parameters).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            name: 'page',
            in: 'query',
            schema: expect.objectContaining({ type: 'integer', default: 1 }),
          }),
          expect.objectContaining({
            name: 'size',
            in: 'query',
            schema: expect.objectContaining({
              type: 'integer',
              default: 20,
              maximum: 100,
            }),
          }),
        ]),
      );
    }

    let endpointCount = 0;
    for (const [path, pathItem] of Object.entries(document.paths)) {
      for (const method of ['get', 'post', 'put', 'patch', 'delete'] as const) {
        const operation = pathItem[method];
        if (!operation) continue;
        endpointCount += 1;
        expect(operation.description).toContain('### Acceso por rol');
        expect(operation.description).toContain('- Administrador:');
        expect(operation.description).toContain('- Candidato:');
        expect(operation.description).toContain('- Organizaciones:');
        expect(operation.summary).toBeTruthy();
        for (const parameter of operation.parameters ?? []) {
          if ('$ref' in parameter) continue;
          expect(
            parameter.description,
            `${method.toUpperCase()} ${path} parameter ${parameter.name}`,
          ).toBeTruthy();
          if (parameter.in === 'path') {
            expect(parameter.required).toBe(true);
            if (
              [
                'id',
                'ofertaId',
                'docId',
                'itemId',
                'candidatoId',
                'habilidadId',
              ].includes(parameter.name) &&
              path !== '/api/v1/admin/habilidades-libres/{id}/incorporacion'
            ) {
              expect(parameter.schema).toEqual(
                expect.objectContaining({ type: 'string', format: 'uuid' }),
              );
            }
          }
        }
        const requestBody = operation.requestBody;
        if (requestBody && !('$ref' in requestBody)) {
          expect(requestBody.required).toBe(true);
          const requestSchema = requestBody.content['application/json']?.schema;
          expect(
            requestSchema,
            `${method.toUpperCase()} ${path} request body`,
          ).toBeDefined();
          expect(
            hasUnspecifiedObjectSchema(
              requestSchema,
              document.components?.schemas,
            ),
            `${method.toUpperCase()} ${path} request body`,
          ).toBe(false);
        }
        expect(
          Object.keys(operation.responses).some((status) =>
            status.startsWith('2'),
          ),
        ).toBe(true);
        expect(operation.responses).toHaveProperty('500');
        for (const [status, errorResponse] of Object.entries(
          operation.responses,
        )) {
          if (
            !/^[45]/.test(status) ||
            !errorResponse ||
            '$ref' in errorResponse
          ) {
            continue;
          }
          expect(
            errorResponse.content?.['application/json']?.schema,
            `${method.toUpperCase()} ${path} error ${status}`,
          ).toBeDefined();
        }
        const successStatus = Object.keys(operation.responses).find((status) =>
          status.startsWith('2'),
        )!;
        const successResponse = operation.responses[successStatus];
        expect(successResponse).toBeDefined();
        if (successResponse && !('$ref' in successResponse)) {
          if (successStatus === '204') {
            expect(successResponse.content).toBeUndefined();
          } else {
            const successSchema =
              successResponse.content?.['application/json']?.schema ??
              successResponse.content?.['text/plain']?.schema;
            expect(successSchema).toBeDefined();
            expect(
              hasUnspecifiedObjectSchema(
                successSchema,
                document.components?.schemas,
              ),
              `${method.toUpperCase()} ${path}`,
            ).toBe(false);
          }
        }
      }
    }
    expect(endpointCount).toBe(106);
    const ownApplicationsResponse =
      document.paths['/api/v1/postulaciones/me']?.get?.responses['200'];
    if (ownApplicationsResponse && !('$ref' in ownApplicationsResponse)) {
      const schema =
        ownApplicationsResponse.content?.['application/json']?.schema;
      const content =
        isRecord(schema) && isRecord(schema.properties)
          ? schema.properties.content
          : undefined;
      const item = isRecord(content) ? content.items : undefined;
      const properties = isRecord(item) ? item.properties : undefined;
      expect(isRecord(properties)).toBe(true);
      if (isRecord(properties)) {
        expect(properties).not.toHaveProperty('confirmada');
        expect(
          isRecord(properties.estado) ? properties.estado.enum : undefined,
        ).toContain('RETIRADA');
        expect(
          isRecord(properties.estado) ? properties.estado.enum : undefined,
        ).toContain('ACEPTADA');
      }
    }
    expect(
      document.paths['/api/v1/admin/catalogos/{tipo}/{id}/desactivacion']?.patch
        ?.responses,
    ).toHaveProperty('409');

    const projectDescription =
      document.paths['/api/v1/candidatos/me/proyectos']?.post?.description;
    expect(projectDescription).toContain(
      '<code class="api-doc-endpoint">PATCH /api/v1/candidatos/me/proyectos</code>',
    );
    expect(projectDescription).toContain(
      '<code class="api-doc-state api-doc-state--warning">SIN_RESPONDER</code>',
    );
    expect(projectDescription).toContain(
      '<code class="api-doc-state api-doc-state--info">TIENE</code>',
    );

    const candidateProfileResponse =
      document.paths['/api/v1/candidatos/me']?.get?.responses['200'];
    expect(candidateProfileResponse).not.toBeUndefined();
    if (candidateProfileResponse && !('$ref' in candidateProfileResponse)) {
      expect(
        candidateProfileResponse.content?.['application/json']?.schema,
      ).toEqual(
        expect.objectContaining({
          properties: expect.objectContaining({
            correo: expect.anything(),
            experiencia: expect.anything(),
            documentos: expect.anything(),
          }),
        }),
      );
    }

    const loginUnauthorized =
      document.paths['/api/v1/auth/login']?.post?.responses['401'];
    expect(loginUnauthorized).not.toBeUndefined();
    if (loginUnauthorized && !('$ref' in loginUnauthorized)) {
      expect(loginUnauthorized.content?.['application/json']?.schema).toEqual(
        expect.objectContaining({
          properties: expect.objectContaining({
            statusCode: expect.anything(),
            message: expect.anything(),
          }),
        }),
      );
    }

    const applicationUnprocessable =
      document.paths['/api/v1/ofertas/{ofertaId}/postulaciones']?.post
        ?.responses['422'];
    expect(applicationUnprocessable).not.toBeUndefined();
    if (applicationUnprocessable && !('$ref' in applicationUnprocessable)) {
      expect(
        applicationUnprocessable.content?.['application/json']?.schema,
      ).toEqual(
        expect.objectContaining({
          properties: expect.objectContaining({
            error: expect.anything(),
            mensaje: expect.anything(),
            detalles: expect.anything(),
          }),
        }),
      );
    }

    const interviewSchema = document.components?.schemas?.CrearEntrevistaDto;
    expect(interviewSchema).toEqual(
      expect.objectContaining({
        required: expect.arrayContaining(['fecha', 'hora', 'modalidad']),
      }),
    );
    expect(
      document.paths['/api/v1/entrevistas/{id}']?.patch?.responses,
    ).toHaveProperty('409');
    const candidateApproval =
      document.paths['/api/v1/admin/denuncias-candidatos/{id}/aprobacion']
        ?.patch?.requestBody;
    expect(candidateApproval).toBeUndefined();
  });

  it('rechaza UUID inválidos en rutas protegidas', async () => {
    await api()
      .get('/api/v1/admin/verificaciones/no-es-uuid')
      .set(authorized(adminToken))
      .expect(400);
  });

  it('el login solo acepta el campo correo', async () => {
    await api()
      .post('/api/v1/auth/login')
      .send({ email: emails.admin, password })
      .expect(400);
  });

  it('limita login y registro por IP según las ventanas configuradas', async () => {
    const loginIp = `2001:db8:${requestIpPrefix}::f001`;
    for (let intento = 0; intento < 10; intento += 1) {
      await api()
        .post('/api/v1/auth/login')
        .set('X-Forwarded-For', loginIp)
        .send({ correo: emails.admin, password })
        .expect(200);
    }
    await api()
      .post('/api/v1/auth/login')
      .set('X-Forwarded-For', loginIp)
      .send({ correo: emails.admin, password })
      .expect(429);

    const registrationIp = `2001:db8:${requestIpPrefix}::f002`;
    const registration = {
      correo: emails.registrationThrottle,
      password,
      nombres: 'Prueba',
      apellidos: 'Límite',
    };
    await api()
      .post('/api/v1/auth/registro/candidato')
      .set('X-Forwarded-For', registrationIp)
      .send(registration)
      .expect(201);
    for (let intento = 1; intento < 5; intento += 1) {
      await api()
        .post('/api/v1/auth/registro/candidato')
        .set('X-Forwarded-For', registrationIp)
        .send(registration)
        .expect(409);
    }
    await api()
      .post('/api/v1/auth/registro/candidato')
      .set('X-Forwarded-For', registrationIp)
      .send(registration)
      .expect(429);
  });

  it('devuelve un solo campo access_token al iniciar sesión', async () => {
    const login = await api()
      .post('/api/v1/auth/login')
      .send({ correo: emails.admin, password })
      .expect(200);

    expect(login.body.access_token).toEqual(expect.any(String));
    expect(login.body).not.toHaveProperty('token');
  });

  it('Consulta catalogos publicos', async () => {
    await ejecutarCatalogosPublicos(flowState);
  });

  it('Gestiona perfiles y documentos de candidatos', async () => {
    await ejecutarPerfilCandidato(flowState);
  });

  it('Registra y verifica organizaciones', async () => {
    await ejecutarVerificacionOrganizacion(flowState);
  });

  it('Publica y valida ofertas', async () => {
    await ejecutarOfertasPrincipales(flowState);
  });

  it('Gestiona postulaciones', async () => {
    await ejecutarPostulacion(flowState);
  });

  it('Programa entrevistas', async () => {
    await ejecutarEntrevistas(flowState);
  });

  it('Gestiona ofertas adicionales', async () => {
    await ejecutarOfertasAdicionales(flowState);
  });

  it('Busca y valida candidatos', async () => {
    await ejecutarBusquedaCandidatos(flowState);
  });

  it('Envia invitaciones y acepta postulaciones', async () => {
    await ejecutarInvitacionesIniciales(flowState);
  });

  it('Gestiona estados de postulaciones', async () => {
    await ejecutarEstadosPostulacion(flowState);
  });

  it('Cancela, rechaza y vence invitaciones', async () => {
    await ejecutarInvitacionesFinales(flowState);
  });

  it('Consulta notificaciones', async () => {
    await ejecutarNotificaciones(flowState);
  });

  it('Administra catalogos', async () => {
    await ejecutarAdministracionCatalogos(flowState);
  });

  it('Administra usuarios y denuncias', async () => {
    await ejecutarAdministracion(flowState);
  });

  it('Cierra sesiones y valida limites de autenticacion', async () => {
    await ejecutarCierreSesionYLimites(flowState);
  });

  async function crearCatalogo(
    tipo: string,
    nombre: string,
    extras: Record<string, unknown> = {},
  ): Promise<{ id: string; nombre: string }> {
    const fullName = `${runId} ${nombre}`;
    catalogNames.push(fullName);
    const response = await api()
      .post(`/api/v1/admin/catalogos/${tipo}`)
      .set(authorized(adminToken))
      .send({ nombre: fullName, ...extras })
      .expect(201);
    return { id: response.body.id as string, nombre: fullName };
  }

  async function registrarCandidato(
    email: string,
    apellido: string,
    catalogs?: {
      universidadId: string;
      carreraId: string;
      ciudadId: string;
      habilidadId: string;
    },
  ): Promise<{ id: string; token: string }> {
    await api()
      .post('/api/v1/auth/registro/candidato')
      .send({
        correo: email,
        password,
        nombres: runId,
        apellidos: apellido,
      })
      .expect(201);
    const login = await api()
      .post('/api/v1/auth/login')
      .send({ correo: email, password })
      .expect(200);
    const token = login.body.access_token as string;
    const profile = await api()
      .get('/api/v1/candidatos/me')
      .set(authorized(token))
      .expect(200);
    if (catalogs) {
      await api()
        .patch('/api/v1/candidatos/me')
        .set(authorized(token))
        .send({
          telefono: '70000003',
          universidadId: catalogs.universidadId,
          carreraId: catalogs.carreraId,
          ciudadId: catalogs.ciudadId,
          estadoAcademico: 'EGRESADO',
          anioEgreso: 2025,
        })
        .expect(200);
      await api()
        .post('/api/v1/candidatos/me/habilidades')
        .set(authorized(token))
        .send({ habilidadId: catalogs.habilidadId })
        .expect(201);
      for (const section of ['experiencia', 'proyectos', 'voluntariado']) {
        await api()
          .patch(`/api/v1/candidatos/me/${section}`)
          .set(authorized(token))
          .send({ respuesta: 'NINGUNA' })
          .expect(200);
      }
    }
    return { id: profile.body.id as string, token };
  }
});
