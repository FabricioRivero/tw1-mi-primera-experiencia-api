import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsDateString,
  IsEnum,
  IsOptional,
  IsString,
  IsUrl,
  Matches,
} from 'class-validator';
import { ModalidadEntrevista } from '../../generated/prisma/enums.js';

export class CrearEntrevistaDto {
  @ApiProperty({
    format: 'date',
    example: '2026-12-10',
    description: 'Fecha futura de la entrevista.',
  })
  @IsDateString()
  fecha!: string;

  @ApiProperty({
    example: '15:30',
    pattern: '^([01]\\d|2[0-3]):[0-5]\\d$',
    description: 'Hora futura en formato de 24 horas HH:mm.',
  })
  @IsString()
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/)
  hora!: string;

  @ApiProperty({ enum: ModalidadEntrevista, example: 'VIRTUAL' })
  @IsEnum(ModalidadEntrevista)
  modalidad!: ModalidadEntrevista;

  @ApiPropertyOptional({
    example: 'https://meet.example.com/entrevista',
    description: 'Enlace opcional de la reunión virtual.',
  })
  @IsOptional()
  @IsUrl()
  enlaceReunion?: string;
}
