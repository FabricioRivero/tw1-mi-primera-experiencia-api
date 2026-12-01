import type { ExampleObject } from '@nestjs/swagger';

export const EJEMPLOS_POSTULACION = {
  sinDocumentos: {
    summary: 'Oferta sin documentos requeridos',
    value: { documentoIds: [] },
  },
  conDocumentos: {
    summary: 'Oferta que requiere documentos',
    value: {
      documentoIds: [
        '00000000-0000-4000-8000-000000000020',
        '00000000-0000-4000-8000-000000000021',
      ],
    },
  },
} satisfies Record<string, ExampleObject>;
