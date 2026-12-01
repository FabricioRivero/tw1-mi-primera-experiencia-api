import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsDateString,
  IsEnum,
  IsOptional,
  IsString,
  IsUrl,
  Matches,
} from 'class-validator';
import { ModalidadEntrevista } from '../../generated/prisma/enums.js';

export class ActualizarEntrevistaDto {
  @ApiPropertyOptional({
    format: 'date',
    example: '2026-12-11',
    description:
      'Nueva fecha en formato YYYY-MM-DD; si se omite, conserva la actual. La combinación resultante de fecha y hora debe ser futura.',
  })
  @IsOptional()
  @IsDateString()
  fecha?: string;

  @ApiPropertyOptional({
    example: '16:00',
    pattern: '^([01]\\d|2[0-3]):[0-5]\\d$',
    description:
      'Nueva hora en formato de 24 horas HH:mm; si se omite, conserva la actual.',
  })
  @IsOptional()
  @IsString()
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/)
  hora?: string;

  @ApiPropertyOptional({
    enum: ModalidadEntrevista,
    description: 'Nueva modalidad de la entrevista.',
  })
  @IsOptional()
  @IsEnum(ModalidadEntrevista)
  modalidad?: ModalidadEntrevista;

  @ApiPropertyOptional({
    type: String,
    example: 'https://meet.example.com/entrevista',
    nullable: true,
    description: 'Envía null para quitar el enlace de reunión.',
  })
  @IsOptional()
  @IsUrl()
  enlaceReunion?: string | null;
}
