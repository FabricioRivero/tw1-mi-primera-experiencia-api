import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import {
  EstadoAcademico,
  TipoPeriodoAcademico,
} from '../../generated/prisma/enums.js';

export class ActualizarPerfilCandidatoDto {
  @ApiPropertyOptional({ maxLength: 100 })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  nombres?: string;

  @ApiPropertyOptional({ maxLength: 100 })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  apellidos?: string;

  @ApiPropertyOptional({ maxLength: 20 })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  telefono?: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description:
      'ID activo de GET /api/v1/catalogos/universidades; necesario para postular.',
  })
  @IsOptional()
  @IsUUID()
  universidadId?: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description:
      'ID activo de GET /api/v1/catalogos/carreras; necesario para postular.',
  })
  @IsOptional()
  @IsUUID()
  carreraId?: string;

  @ApiPropertyOptional({
    enum: EstadoAcademico,
    description:
      'El estado determina qué dato académico corresponde completar.',
  })
  @IsOptional()
  @IsEnum(EstadoAcademico)
  estadoAcademico?: EstadoAcademico;

  @ApiPropertyOptional({
    enum: TipoPeriodoAcademico,
    description: 'Unidad del período actual; solo para estudiantes activos.',
  })
  @IsOptional()
  @IsEnum(TipoPeriodoAcademico)
  periodoTipo?: TipoPeriodoAcademico;

  @ApiPropertyOptional({
    minimum: 1,
    maximum: 12,
    description:
      'Período actual: de 1 a 12 si es SEMESTRE, o de 1 a 6 si es ANIO.',
  })
  @IsOptional()
  @Transform(({ value }) => Number(value))
  @IsInt()
  @Min(1)
  @Max(12)
  periodoNumero?: number;

  @ApiPropertyOptional({
    minimum: 2020,
    maximum: new Date().getFullYear(),
    description: 'Año de egreso; desde 2020 hasta el año actual.',
  })
  @IsOptional()
  @Transform(({ value }) => Number(value))
  @IsInt()
  @Min(2020)
  @Max(new Date().getFullYear())
  anioEgreso?: number;

  @ApiPropertyOptional({
    minimum: 2020,
    maximum: new Date().getFullYear(),
    description: 'Año de titulación; desde 2020 hasta el año actual.',
  })
  @IsOptional()
  @Transform(({ value }) => Number(value))
  @IsInt()
  @Min(2020)
  @Max(new Date().getFullYear())
  anioTitulacion?: number;

  @ApiPropertyOptional({
    format: 'uuid',
    description:
      'ID activo de GET /api/v1/catalogos/ciudades; necesario para postular.',
  })
  @IsOptional()
  @IsUUID()
  ciudadId?: string;
}

export class AgregarHabilidadCandidatoDto {
  @ApiProperty({
    format: 'uuid',
    description: 'ID activo obtenido de GET /api/v1/catalogos/habilidades.',
  })
  @IsUUID()
  habilidadId!: string;
}

export class ActualizarOtrasHabilidadesCandidatoDto {
  @ApiPropertyOptional({
    type: String,
    maxLength: 1000,
    nullable: true,
    description: 'Texto libre opcional; envía null para borrarlo.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  otrasHabilidades?: string | null;
}
