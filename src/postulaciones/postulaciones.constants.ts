import type { EstadoPostulacionSistema } from '../generated/prisma/enums.js';

export const ESTADOS_POSTULACION_ACTIVOS: EstadoPostulacionSistema[] = [
  'ENVIADA',
  'EN_REVISION',
  'PRESELECCIONADA',
  'EN_ENTREVISTA',
  'SELECCIONADA',
];
