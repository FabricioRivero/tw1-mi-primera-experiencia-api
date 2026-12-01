import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client.js';
import type {
  TipoCatalogo,
  TipoHabilidad,
} from '../src/generated/prisma/enums.js';
import { PasswordService } from '../src/auth/password.service.js';

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error('DATABASE_URL no está definida. Copia .env.example a .env.');
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString }),
});

type CatalogoDemo = {
  id: string;
  tipo: TipoCatalogo;
  nombre: string;
  descripcion: string;
  tipoHabilidad?: TipoHabilidad;
};

async function crearCatalogosDemo(): Promise<void> {
  const catalogos: CatalogoDemo[] = [
    {
      id: '00000000-0000-4000-8000-00000000a001',
      tipo: 'UNIVERSIDAD',
      nombre: 'Universidad Demo del Sur',
      descripcion: 'Universidad de ejemplo para pruebas locales.',
    },
    {
      id: '00000000-0000-4000-8000-00000000a002',
      tipo: 'UNIVERSIDAD',
      nombre: 'Universidad Demo Andina',
      descripcion: 'Universidad de ejemplo para pruebas locales.',
    },
    {
      id: '00000000-0000-4000-8000-00000000a101',
      tipo: 'CARRERA',
      nombre: 'Ingeniería de Sistemas',
      descripcion: 'Carrera de ejemplo para pruebas locales.',
    },
    {
      id: '00000000-0000-4000-8000-00000000a102',
      tipo: 'CARRERA',
      nombre: 'Administración de Empresas',
      descripcion: 'Carrera de ejemplo para pruebas locales.',
    },
    {
      id: '00000000-0000-4000-8000-00000000a103',
      tipo: 'CARRERA',
      nombre: 'Derecho',
      descripcion: 'Carrera de ejemplo para pruebas locales.',
    },
    {
      id: '00000000-0000-4000-8000-00000000a201',
      tipo: 'CIUDAD',
      nombre: 'Sucre',
      descripcion: 'Ciudad de ejemplo para pruebas locales.',
    },
    {
      id: '00000000-0000-4000-8000-00000000a202',
      tipo: 'CIUDAD',
      nombre: 'La Paz',
      descripcion: 'Ciudad de ejemplo para pruebas locales.',
    },
    {
      id: '00000000-0000-4000-8000-00000000a203',
      tipo: 'CIUDAD',
      nombre: 'Cochabamba',
      descripcion: 'Ciudad de ejemplo para pruebas locales.',
    },
    {
      id: '00000000-0000-4000-8000-00000000a301',
      tipo: 'DEPARTAMENTO',
      nombre: 'Chuquisaca',
      descripcion: 'Departamento de ejemplo para pruebas locales.',
    },
    {
      id: '00000000-0000-4000-8000-00000000a302',
      tipo: 'DEPARTAMENTO',
      nombre: 'La Paz',
      descripcion: 'Departamento de ejemplo para pruebas locales.',
    },
    {
      id: '00000000-0000-4000-8000-00000000a303',
      tipo: 'DEPARTAMENTO',
      nombre: 'Cochabamba',
      descripcion: 'Departamento de ejemplo para pruebas locales.',
    },
    {
      id: '00000000-0000-4000-8000-00000000a401',
      tipo: 'TIPO_OPORTUNIDAD',
      nombre: 'Pasantía',
      descripcion: 'Tipo de oportunidad de ejemplo.',
    },
    {
      id: '00000000-0000-4000-8000-00000000a402',
      tipo: 'TIPO_OPORTUNIDAD',
      nombre: 'Primer empleo',
      descripcion: 'Tipo de oportunidad de ejemplo.',
    },
    {
      id: '00000000-0000-4000-8000-00000000a403',
      tipo: 'TIPO_OPORTUNIDAD',
      nombre: 'Empleo temporal',
      descripcion: 'Tipo de oportunidad de ejemplo.',
    },
    {
      id: '00000000-0000-4000-8000-00000000a501',
      tipo: 'MODALIDAD',
      nombre: 'Presencial',
      descripcion: 'Modalidad de ejemplo.',
    },
    {
      id: '00000000-0000-4000-8000-00000000a502',
      tipo: 'MODALIDAD',
      nombre: 'Híbrida',
      descripcion: 'Modalidad de ejemplo.',
    },
    {
      id: '00000000-0000-4000-8000-00000000a503',
      tipo: 'MODALIDAD',
      nombre: 'Remota',
      descripcion: 'Modalidad de ejemplo.',
    },
    {
      id: '00000000-0000-4000-8000-00000000a601',
      tipo: 'HABILIDAD',
      tipoHabilidad: 'HABILIDAD',
      nombre: 'TypeScript',
      descripcion: 'Habilidad técnica de ejemplo.',
    },
    {
      id: '00000000-0000-4000-8000-00000000a602',
      tipo: 'HABILIDAD',
      tipoHabilidad: 'HABILIDAD',
      nombre: 'Comunicación',
      descripcion: 'Habilidad interpersonal de ejemplo.',
    },
    {
      id: '00000000-0000-4000-8000-00000000a603',
      tipo: 'HABILIDAD',
      tipoHabilidad: 'CONOCIMIENTO',
      nombre: 'PostgreSQL',
      descripcion: 'Conocimiento técnico de ejemplo.',
    },
    {
      id: '00000000-0000-4000-8000-00000000a604',
      tipo: 'HABILIDAD',
      tipoHabilidad: 'CONOCIMIENTO',
      nombre: 'Excel',
      descripcion: 'Conocimiento de ejemplo.',
    },
    {
      id: '00000000-0000-4000-8000-00000000a701',
      tipo: 'TIPO_ORGANIZACION',
      nombre: 'Empresa privada',
      descripcion: 'Tipo de organización de ejemplo.',
    },
    {
      id: '00000000-0000-4000-8000-00000000a702',
      tipo: 'TIPO_ORGANIZACION',
      nombre: 'Institución pública',
      descripcion: 'Tipo de organización de ejemplo.',
    },
    {
      id: '00000000-0000-4000-8000-00000000a703',
      tipo: 'TIPO_ORGANIZACION',
      nombre: 'Organización sin fines de lucro',
      descripcion: 'Tipo de organización de ejemplo.',
    },
    {
      id: '00000000-0000-4000-8000-00000000a801',
      tipo: 'RUBRO',
      nombre: 'Tecnología',
      descripcion: 'Rubro de ejemplo.',
    },
    {
      id: '00000000-0000-4000-8000-00000000a802',
      tipo: 'RUBRO',
      nombre: 'Salud',
      descripcion: 'Rubro de ejemplo.',
    },
    {
      id: '00000000-0000-4000-8000-00000000a803',
      tipo: 'RUBRO',
      nombre: 'Educación',
      descripcion: 'Rubro de ejemplo.',
    },
    {
      id: '00000000-0000-4000-8000-00000000a901',
      tipo: 'TIPO_DOCUMENTO',
      nombre: 'Currículum vitae',
      descripcion: 'Tipo de documento de ejemplo.',
    },
    {
      id: '00000000-0000-4000-8000-00000000a902',
      tipo: 'TIPO_DOCUMENTO',
      nombre: 'Carta de presentación',
      descripcion: 'Tipo de documento de ejemplo.',
    },
    {
      id: '00000000-0000-4000-8000-00000000a903',
      tipo: 'TIPO_DOCUMENTO',
      nombre: 'Certificado académico',
      descripcion: 'Tipo de documento de ejemplo.',
    },
    {
      id: '00000000-0000-4000-8000-00000000a904',
      tipo: 'TIPO_DOCUMENTO',
      nombre: 'Registro legal de la organización',
      descripcion:
        'Matrícula de Comercio, personería jurídica, resolución de creación o documento equivalente según el tipo de entidad.',
    },
    {
      id: '00000000-0000-4000-8000-00000000a905',
      tipo: 'TIPO_DOCUMENTO',
      nombre: 'Acreditación de representación legal',
      descripcion:
        'Poder, nombramiento o resolución que acredita a la persona representante.',
    },
    {
      id: '00000000-0000-4000-8000-00000000a906',
      tipo: 'TIPO_DOCUMENTO',
      nombre: 'Constancia de inscripción al NIT',
      descripcion: 'Constancia del NIT declarado en el registro de la organización.',
    },
  ];

  for (const catalogo of catalogos) {
    const { id, ...data } = catalogo;
    await prisma.catalogo.upsert({
      where: { id },
      update: { ...data, activo: true },
      create: { id, ...data },
    });
  }
}

async function upsertPermiso(codigo: string, descripcion: string) {
  return prisma.permiso.upsert({
    where: { codigo },
    update: { descripcion },
    create: { codigo, descripcion },
  });
}

async function asignarPermiso(rolId: number, permisoId: number) {
  await prisma.rolPermiso.upsert({
    where: {
      rolId_permisoId: { rolId, permisoId },
    },
    update: {},
    create: { rolId, permisoId },
  });
}

async function crearOrganizacionDemo(
  organizationRoleId: number,
  cuenta: {
    email: string;
    password: string;
    nombrePublico: string;
    razonSocial: string;
    tipoOrganizacionId: string;
    rubroId: string;
    nit: string;
    telefono: string;
    representante: string;
  },
): Promise<string> {
  const existing = await prisma.usuario.findUnique({
    where: { email: cuenta.email },
    include: { rol: { select: { nombre: true } }, organizacion: true },
  });
  let userId: number;
  if (existing) {
    if (existing.rol?.nombre !== 'ORGANIZACION' || !existing.organizacion) {
      throw new Error(
        `${cuenta.email} ya existe y no es una cuenta de organización de prueba.`,
      );
    }
    userId = existing.id;
  } else {
    const created = await prisma.usuario.create({
      data: {
        email: cuenta.email,
        passwordHash: await new PasswordService().hash(cuenta.password),
        nombrePublico: cuenta.nombrePublico,
        rolId: organizationRoleId,
        organizacion: {
          create: {
            razonSocial: cuenta.razonSocial,
            correoInstitucional: cuenta.email,
            telefono: cuenta.telefono,
            representante: cuenta.representante,
          },
        },
      },
    });
    userId = created.id;
  }

  const organization = await prisma.organizacion.update({
    where: { usuarioId: userId },
    data: {
      razonSocial: cuenta.razonSocial,
      tipoOrganizacionId: cuenta.tipoOrganizacionId,
      rubroId: cuenta.rubroId,
      nit: cuenta.nit,
      correoInstitucional: cuenta.email,
      telefono: cuenta.telefono,
      ciudadId: '00000000-0000-4000-8000-00000000a201',
      representante: cuenta.representante,
      estadoVerificacion: 'VERIFICADA',
    },
  });
  return organization.id;
}

async function crearCuentasDemo(
  candidateRoleId: number,
  organizationRoleId: number,
): Promise<{
  organizacionTecnologiaId: string;
  organizacionEducacionId: string;
}> {
  const passwords = new PasswordService();
  const candidateEmail = 'postulante@ejemplo.com';
  const candidate = await prisma.usuario.findUnique({
    where: { email: candidateEmail },
    include: { rol: { select: { nombre: true } }, candidato: true },
  });
  if (candidate) {
    if (candidate.rol?.nombre !== 'CANDIDATO' || !candidate.candidato) {
      throw new Error(
        `${candidateEmail} ya existe y no es una cuenta de candidato de prueba.`,
      );
    }
  } else {
    await prisma.usuario.create({
      data: {
        email: candidateEmail,
        passwordHash: await passwords.hash('Postulante-2026!'),
        nombrePublico: 'Postulante de Prueba',
        rolId: candidateRoleId,
        candidato: {
          create: {
            nombres: 'Postulante',
            apellidos: 'De Prueba',
            telefono: '70000000',
          },
        },
      },
    });
  }

  const organizacionTecnologiaId = await crearOrganizacionDemo(
    organizationRoleId,
    {
      email: 'organizacion@ejemplo.com',
      password: 'Organizacion-2026!',
      nombrePublico: 'Organización Tecnológica Demo',
      razonSocial: 'Organización Tecnológica Demo S.R.L.',
      tipoOrganizacionId: '00000000-0000-4000-8000-00000000a701',
      rubroId: '00000000-0000-4000-8000-00000000a801',
      nit: 'DEMO-ORG-001',
      telefono: '70000001',
      representante: 'Representante Tecnología Demo',
    },
  );
  const organizacionEducacionId = await crearOrganizacionDemo(
    organizationRoleId,
    {
      email: 'organizacion2@ejemplo.com',
      password: 'Organizacion2-2026!',
      nombrePublico: 'Fundación Educación Demo',
      razonSocial: 'Fundación Educación Demo',
      tipoOrganizacionId: '00000000-0000-4000-8000-00000000a703',
      rubroId: '00000000-0000-4000-8000-00000000a803',
      nit: 'DEMO-ORG-002',
      telefono: '70000002',
      representante: 'Representante Educación Demo',
    },
  );
  return { organizacionTecnologiaId, organizacionEducacionId };
}

async function crearOportunidadesDemo(organizaciones: {
  organizacionTecnologiaId: string;
  organizacionEducacionId: string;
}): Promise<void> {
  const fechaLimite = new Date();
  fechaLimite.setDate(fechaLimite.getDate() + 60);
  const fechaInicioEstimada = new Date();
  fechaInicioEstimada.setDate(fechaInicioEstimada.getDate() + 14);
  const oportunidades = [
    {
      id: '00000000-0000-4000-8000-00000000b001',
      organizacionId: organizaciones.organizacionTecnologiaId,
      titulo: 'Pasantía de desarrollo de software',
      descripcion:
        'Apoya al equipo en el desarrollo y prueba de aplicaciones web. Ideal para estudiantes que buscan su primera experiencia profesional.',
      tipoOportunidadId: '00000000-0000-4000-8000-00000000a401',
      carreraIds: [] as string[],
      abiertaATodasLasCarreras: true,
      modalidadId: '00000000-0000-4000-8000-00000000a502',
      ubicacionId: '00000000-0000-4000-8000-00000000a201',
      vacantes: 3,
      fechaLimite,
      esRemunerada: true,
      monto: 1200,
      duracion: '3 meses',
      horario: 'Medio tiempo',
      horasSemanales: 20,
      fechaInicioEstimada,
      beneficios: 'Acompañamiento de un mentor y experiencia práctica.',
      documentosSolicitados: [
        {
          tipoDocumentoId: '00000000-0000-4000-8000-00000000a901',
          obligatorio: true,
        },
      ],
    },
    {
      id: '00000000-0000-4000-8000-00000000b002',
      organizacionId: organizaciones.organizacionEducacionId,
      titulo: 'Asistente de apoyo educativo',
      descripcion:
        'Colabora en la preparación de materiales y actividades de apoyo para estudiantes en programas educativos.',
      tipoOportunidadId: '00000000-0000-4000-8000-00000000a402',
      carreraIds: [] as string[],
      abiertaATodasLasCarreras: true,
      modalidadId: '00000000-0000-4000-8000-00000000a501',
      ubicacionId: '00000000-0000-4000-8000-00000000a201',
      vacantes: 2,
      fechaLimite,
      esRemunerada: false,
      duracion: '6 meses',
      horario: 'Tiempo completo',
      horasSemanales: 40,
      fechaInicioEstimada,
      beneficios: 'Capacitación y participación en proyectos educativos.',
      documentosSolicitados: [],
    },
  ];

  for (const oportunidad of oportunidades) {
    const { id, documentosSolicitados, ...data } = oportunidad;
    await prisma.oportunidad.upsert({
      where: { id },
      update: {
        ...data,
        estado: 'ABIERTA',
        suspendidaPorModeracion: false,
        cerradaPorVacantes: false,
        documentosSolicitados: {
          deleteMany: {},
          create: documentosSolicitados,
        },
      },
      create: {
        id,
        ...data,
        documentosSolicitados: { create: documentosSolicitados },
      },
    });
  }
}

async function main(): Promise<void> {
  const candidateRole = await prisma.rol.upsert({
    where: { nombre: 'CANDIDATO' },
    update: { descripcion: 'Persona que busca pasantías o empleo.' },
    create: {
      nombre: 'CANDIDATO',
      descripcion: 'Persona que busca pasantías o empleo.',
    },
  });

  const organizationRole = await prisma.rol.upsert({
    where: { nombre: 'ORGANIZACION' },
    update: { descripcion: 'Organización que publica oportunidades.' },
    create: {
      nombre: 'ORGANIZACION',
      descripcion: 'Organización que publica oportunidades.',
    },
  });

  const administratorRole = await prisma.rol.upsert({
    where: { nombre: 'ADMINISTRADOR' },
    update: { descripcion: 'Administrador de la plataforma.' },
    create: {
      nombre: 'ADMINISTRADOR',
      descripcion: 'Administrador de la plataforma.',
    },
  });

  const candidatosAdministrar = await upsertPermiso(
    'candidatos:administrar',
    'Administrar el perfil propio de candidato.',
  );
  const organizacionesAdministrar = await upsertPermiso(
    'organizaciones:administrar',
    'Administrar el perfil y documentos de la organización propia.',
  );
  const oportunidadesLeer = await upsertPermiso(
    'oportunidades:leer',
    'Consultar oportunidades publicadas.',
  );
  const oportunidadesAdministrar = await upsertPermiso(
    'oportunidades:administrar',
    'Administrar oportunidades propias.',
  );
  const postulacionesSistemaAdministrar = await upsertPermiso(
    'postulaciones-sistema:administrar',
    'Postular y administrar postulaciones propias.',
  );
  const postulacionesCandidato = await upsertPermiso(
    'postulaciones:candidato',
    'Validar, enviar y administrar las postulaciones del candidato autenticado.',
  );
  const postulacionesOrganizacion = await upsertPermiso(
    'postulaciones:organizacion',
    'Consultar y administrar las postulaciones de ofertas propias.',
  );
  const adminAdministrar = await upsertPermiso(
    'admin:administrar',
    'Administrar verificaciones, denuncias, usuarios y catálogos.',
  );
  const authSesion = await upsertPermiso(
    'auth:sesion',
    'Consultar y cerrar la sesión autenticada.',
  );
  const candidatosConsultar = await upsertPermiso(
    'candidatos:consultar',
    'Consultar perfiles de candidatos para procesos de selección.',
  );
  const invitacionesGestionar = await upsertPermiso(
    'invitaciones:gestionar',
    'Enviar y administrar invitaciones de la organización.',
  );
  const invitacionesResponder = await upsertPermiso(
    'invitaciones:responder',
    'Consultar y responder invitaciones recibidas.',
  );
  const entrevistasLeer = await upsertPermiso(
    'entrevistas:leer',
    'Consultar entrevistas propias.',
  );
  const entrevistasGestionar = await upsertPermiso(
    'entrevistas:gestionar',
    'Programar y actualizar entrevistas de postulaciones propias.',
  );
  const notificacionesLeer = await upsertPermiso(
    'notificaciones:leer',
    'Consultar las notificaciones propias.',
  );
  const denunciasCrear = await upsertPermiso(
    'denuncias:crear',
    'Reportar ofertas conforme a las reglas del sistema.',
  );
  const denunciasCandidato = await upsertPermiso(
    'denuncias:candidato',
    'Reportar candidatos si la organización verificada tiene relación con ellos.',
  );

  for (const permiso of [
    candidatosAdministrar,
    oportunidadesLeer,
    postulacionesSistemaAdministrar,
    postulacionesCandidato,
    authSesion,
    invitacionesResponder,
    entrevistasLeer,
    notificacionesLeer,
    denunciasCrear,
  ]) {
    await asignarPermiso(candidateRole.id, permiso.id);
  }

  for (const permiso of [
    organizacionesAdministrar,
    oportunidadesLeer,
    oportunidadesAdministrar,
    postulacionesSistemaAdministrar,
    postulacionesOrganizacion,
    authSesion,
    candidatosConsultar,
    invitacionesGestionar,
    entrevistasLeer,
    entrevistasGestionar,
    notificacionesLeer,
    denunciasCrear,
    denunciasCandidato,
  ]) {
    await asignarPermiso(organizationRole.id, permiso.id);
  }

  for (const permiso of [
    adminAdministrar,
    authSesion,
    notificacionesLeer,
    denunciasCrear,
  ]) {
    await asignarPermiso(administratorRole.id, permiso.id);
  }

  if (process.env.NODE_ENV !== 'production') {
    await crearCatalogosDemo();
    const organizacionesDemo = await crearCuentasDemo(
      candidateRole.id,
      organizationRole.id,
    );
    await crearOportunidadesDemo(organizacionesDemo);
  }

  const initialAdminEmail =
    process.env.INITIAL_ADMIN_EMAIL?.trim().toLowerCase();
  const initialAdminPassword = process.env.INITIAL_ADMIN_PASSWORD;
  const initialAdminName =
    process.env.INITIAL_ADMIN_NAME?.trim() || 'Administrador';
  if (initialAdminEmail || initialAdminPassword) {
    if (
      !initialAdminEmail ||
      !initialAdminPassword ||
      initialAdminPassword.length < 12
    ) {
      throw new Error(
        'Configura INITIAL_ADMIN_EMAIL y INITIAL_ADMIN_PASSWORD (mínimo 12 caracteres) para crear el administrador inicial.',
      );
    }
    const existingAdmin = await prisma.usuario.findUnique({
      where: { email: initialAdminEmail },
      include: { rol: { select: { nombre: true } } },
    });
    if (!existingAdmin) {
      const passwordHash = await new PasswordService().hash(
        initialAdminPassword,
      );
      await prisma.usuario.create({
        data: {
          email: initialAdminEmail,
          passwordHash,
          nombrePublico: initialAdminName,
          rolId: administratorRole.id,
        },
      });
    } else if (existingAdmin.rol?.nombre !== 'ADMINISTRADOR') {
      throw new Error(
        'INITIAL_ADMIN_EMAIL ya pertenece a una cuenta que no tiene rol ADMINISTRADOR.',
      );
    }
  }

  console.log('Roles, permisos y datos demo iniciales disponibles.');
}

try {
  await main();
} finally {
  await prisma.$disconnect();
}
