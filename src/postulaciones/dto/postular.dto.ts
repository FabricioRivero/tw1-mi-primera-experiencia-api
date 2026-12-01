import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  IsIn,
  IsArray,
  IsOptional,
  IsUUID,
} from 'class-validator';
import type { EstadoPostulacionSistema } from '../../generated/prisma/enums.js';

export const ESTADOS_POSTULACION_GESTIONABLES_POR_ORGANIZACION = [
  'EN_REVISION',
  'PRESELECCIONADA',
  'EN_ENTREVISTA',
  'SELECCIONADA',
  'NO_SELECCIONADA',
] as const;

export class PostularDto {
  @ApiPropertyOptional({
    type: [String],
    format: 'uuid',
    description:
      'IDs de tus documentos requeridos por la oferta. Se obtienen de GET /api/v1/candidatos/me/documentos.',
    example: ['00000000-0000-4000-8000-000000000020'],
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @IsUUID(undefined, { each: true })
  documentoIds: string[] = [];
}

export class CambiarEstadoPostulacionDto {
  @ApiProperty({
    enum: ESTADOS_POSTULACION_GESTIONABLES_POR_ORGANIZACION,
    example: 'EN_REVISION',
    description:
      'Estado que la organización puede solicitar. ACEPTADA y RETIRADA son estados exclusivos del candidato.',
  })
  @IsIn(ESTADOS_POSTULACION_GESTIONABLES_POR_ORGANIZACION)
  estado!: EstadoPostulacionSistema;
}
