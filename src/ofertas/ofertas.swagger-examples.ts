import type { ExampleObject } from '@nestjs/swagger';

export const EJEMPLO_FECHA_LIMITE = '2027-01-31';

export const EJEMPLOS_EXTENDER_PLAZO = {
  extenderPlazo: {
    summary: 'Extender la fecha límite',
    value: { fechaLimite: EJEMPLO_FECHA_LIMITE },
  },
} satisfies Record<string, ExampleObject>;
