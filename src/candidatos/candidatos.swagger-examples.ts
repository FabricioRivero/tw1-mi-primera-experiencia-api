import type { ExampleObject } from '@nestjs/swagger';

export const EJEMPLOS_ACTUALIZAR_PERFIL_CANDIDATO = {
  estudianteSemestre: {
    summary: 'Estudiante activo por semestre',
    value: {
      nombres: 'María Fernanda',
      apellidos: 'Quispe Mamani',
      telefono: '71234567',
      universidadId: '00000000-0000-4000-8000-00000000a001',
      carreraId: '00000000-0000-4000-8000-00000000a101',
      ciudadId: '00000000-0000-4000-8000-00000000a201',
      estadoAcademico: 'ESTUDIANTE_ACTIVO',
      periodoTipo: 'SEMESTRE',
      periodoNumero: 8,
    },
  },
  estudianteAnio: {
    summary: 'Estudiante activo por año',
    value: {
      nombres: 'María Fernanda',
      apellidos: 'Quispe Mamani',
      telefono: '71234567',
      universidadId: '00000000-0000-4000-8000-00000000a001',
      carreraId: '00000000-0000-4000-8000-00000000a101',
      ciudadId: '00000000-0000-4000-8000-00000000a201',
      estadoAcademico: 'ESTUDIANTE_ACTIVO',
      periodoTipo: 'ANIO',
      periodoNumero: 3,
    },
  },
  egresado: {
    summary: 'Egresado',
    value: {
      nombres: 'María Fernanda',
      apellidos: 'Quispe Mamani',
      telefono: '71234567',
      universidadId: '00000000-0000-4000-8000-00000000a001',
      carreraId: '00000000-0000-4000-8000-00000000a101',
      ciudadId: '00000000-0000-4000-8000-00000000a201',
      estadoAcademico: 'EGRESADO',
      anioEgreso: 2024,
    },
  },
  titulado: {
    summary: 'Titulado',
    value: {
      nombres: 'María Fernanda',
      apellidos: 'Quispe Mamani',
      telefono: '71234567',
      universidadId: '00000000-0000-4000-8000-00000000a001',
      carreraId: '00000000-0000-4000-8000-00000000a101',
      ciudadId: '00000000-0000-4000-8000-00000000a201',
      estadoAcademico: 'TITULADO',
      anioTitulacion: 2024,
    },
  },
} satisfies Record<string, ExampleObject>;

export const EJEMPLOS_CREAR_EXPERIENCIA = {
  agregarExperiencia: {
    summary: 'Agregar una experiencia',
    value: {
      cargo: 'Desarrolladora junior',
      organizacion: 'Empresa de ejemplo',
      fechaInicio: '2025-02-01',
      fechaFin: '2025-07-31',
      descripcion: 'Apoyé en el desarrollo de una API.',
    },
  },
} satisfies Record<string, ExampleObject>;

export const EJEMPLOS_ACTUALIZAR_EXPERIENCIA = {
  actualizarExperiencia: {
    summary: 'Actualizar campos de una experiencia',
    value: { descripcion: 'Descripción actualizada.' },
  },
} satisfies Record<string, ExampleObject>;

export const EJEMPLOS_CREAR_PROYECTO = {
  agregarProyecto: {
    summary: 'Agregar un proyecto',
    value: {
      titulo: 'Sistema de inventario',
      descripcion: 'Aplicación web para administrar inventario.',
      fechaInicio: '2025-03-01',
      fechaFin: '2025-06-30',
      enlace: 'https://example.com/proyecto',
    },
  },
} satisfies Record<string, ExampleObject>;

export const EJEMPLOS_ACTUALIZAR_PROYECTO = {
  actualizarProyecto: {
    summary: 'Actualizar campos de un proyecto',
    value: { enlace: 'https://example.com/proyecto-actualizado' },
  },
} satisfies Record<string, ExampleObject>;

export const EJEMPLOS_CREAR_VOLUNTARIADO = {
  agregarVoluntariado: {
    summary: 'Agregar un voluntariado',
    value: {
      organizacion: 'Comunidad de ejemplo',
      rol: 'Voluntaria',
      fechaInicio: '2025-01-10',
      fechaFin: '2025-04-10',
      descripcion: 'Apoyo en actividades comunitarias.',
    },
  },
} satisfies Record<string, ExampleObject>;

export const EJEMPLOS_ACTUALIZAR_VOLUNTARIADO = {
  actualizarVoluntariado: {
    summary: 'Actualizar campos de un voluntariado',
    value: { descripcion: 'Descripción actualizada.' },
  },
} satisfies Record<string, ExampleObject>;

export const EJEMPLOS_CREAR_DOCUMENTO_CANDIDATO = {
  curriculum: {
    summary: 'Registrar un CV simulado',
    value: {
      tipoDocumentoId: '00000000-0000-4000-8000-00000000a901',
      nombreArchivo: 'cv_maria_quispe.pdf',
    },
  },
  cartaPresentacion: {
    summary: 'Registrar una carta de presentación simulada',
    value: {
      tipoDocumentoId: '00000000-0000-4000-8000-00000000a902',
      nombreArchivo: 'carta_presentacion_maria_quispe.pdf',
    },
  },
  certificadoAcademico: {
    summary: 'Registrar un certificado académico simulado',
    value: {
      tipoDocumentoId: '00000000-0000-4000-8000-00000000a903',
      nombreArchivo: 'certificado_academico_maria_quispe.pdf',
    },
  },
} satisfies Record<string, ExampleObject>;
