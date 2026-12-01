import type { ExampleObject } from '@nestjs/swagger';

export function resolverDenunciaSchema(
  required: ('denunciaId' | 'resolucion')[],
) {
  return {
    type: 'object' as const,
    required,
    properties: {
      denunciaId: {
        type: 'string',
        format: 'uuid',
        description: 'ID de la denuncia asociada a esta oferta.',
      },
      resolucion: {
        type: 'string',
        minLength: 5,
        maxLength: 2000,
        description: 'Justificación de la decisión administrativa.',
      },
    },
  };
}

export const EJEMPLOS_RESOLVER_DENUNCIA = {
  retirarOferta: {
    summary: 'Retirar la oferta y resolver la denuncia',
    value: {
      denunciaId: '00000000-0000-4000-8000-000000000030',
      resolucion: 'Se confirmó el incumplimiento denunciado.',
    },
  },
  reactivarOferta: {
    summary: 'Reactivar la oferta y desestimar la denuncia',
    value: {
      denunciaId: '00000000-0000-4000-8000-000000000030',
      resolucion: 'La revisión concluyó sin infracción.',
    },
  },
  desestimar: {
    summary: 'Desestimar una denuncia',
    value: { resolucion: 'No se encontraron elementos que la sustenten.' },
  },
  rechazar: {
    summary: 'Desestimar una denuncia',
    value: { resolucion: 'No se confirmó la denuncia.' },
  },
} satisfies Record<string, ExampleObject>;
