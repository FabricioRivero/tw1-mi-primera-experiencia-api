import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsBoolean,
  IsArray,
  IsEnum,
  IsDateString,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  ValidateIf,
  ValidateNested,
  Max,
  MaxLength,
  Matches,
  Min,
  MinLength,
} from 'class-validator';
import {
  ClasificacionRequisito,
  TipoRequisito,
} from '../../generated/prisma/enums.js';
import { DOCUMENTOS_CANDIDATO_PERMITIDOS_EN_OFERTAS } from '../documentos-permitidos.constants.js';

export class RequisitoOportunidadDto {
  @ApiProperty({ enum: TipoRequisito })
  @IsEnum(TipoRequisito)
  tipo!: TipoRequisito;

  @ApiProperty({ minLength: 2, maxLength: 1000 })
  @IsString()
  @MinLength(2)
  @MaxLength(1000)
  descripcion!: string;

  @ApiPropertyOptional({ maxLength: 500 })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  valorEsperado?: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description:
      'ID de habilidad o conocimiento cuando el tipo de requisito lo requiere.',
  })
  @ValidateIf(
    (requisito: RequisitoOportunidadDto) =>
      requisito.tipo === 'HABILIDAD' || requisito.tipo === 'CONOCIMIENTO',
  )
  @IsUUID()
  habilidadId?: string;

  @ApiProperty({ enum: ClasificacionRequisito })
  @IsEnum(ClasificacionRequisito)
  clasificacion!: ClasificacionRequisito;
}

export class DocumentoSolicitadoOportunidadDto {
  @ApiProperty({
    format: 'uuid',
    enum: DOCUMENTOS_CANDIDATO_PERMITIDOS_EN_OFERTAS.map(
      ({ tipoDocumentoId }) => tipoDocumentoId,
    ),
  })
  @IsUUID()
  tipoDocumentoId!: string;

  @ApiProperty()
  @IsBoolean()
  obligatorio!: boolean;
}

export class CrearOportunidadDto {
  @ApiProperty({ maxLength: 200 })
  @IsString()
  @MinLength(3)
  @MaxLength(200)
  titulo!: string;

  @ApiProperty({ maxLength: 5000 })
  @IsString()
  @MinLength(10)
  @MaxLength(5000)
  descripcion!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  tipoOportunidadId!: string;

  @ApiPropertyOptional({ type: [String], format: 'uuid' })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(100)
  @IsUUID(undefined, { each: true })
  carreraIds?: string[];

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  abiertaATodasLasCarreras?: boolean;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  modalidadId!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  ubicacionId!: string;

  @ApiProperty({ minimum: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(10000)
  vacantes!: number;

  @ApiProperty({
    example: '2026-12-15',
    format: 'date',
    description:
      'Fecha local de Bolivia (America/La_Paz), inclusiva hasta las 23:59:59.999.',
  })
  @IsDateString({ strict: true, strictSeparator: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  fechaLimite!: string;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  esRemunerada?: boolean;

  @ApiPropertyOptional({ type: [RequisitoOportunidadDto] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => RequisitoOportunidadDto)
  requisitos?: RequisitoOportunidadDto[];

  @ApiPropertyOptional({
    type: [DocumentoSolicitadoOportunidadDto],
    maxItems: 3,
    description:
      'Solo admite currículum vitae, carta de presentación y certificado académico.',
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(3)
  @ValidateNested({ each: true })
  @Type(() => DocumentoSolicitadoOportunidadDto)
  documentosSolicitados?: DocumentoSolicitadoOportunidadDto[];

  @ApiPropertyOptional({ minimum: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  monto?: number;

  @ApiPropertyOptional({ maxLength: 100 })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  duracion?: string;

  @ApiPropertyOptional({ maxLength: 200 })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  horario?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 168 })
  @IsOptional()
  @Transform(({ value }) => Number(value))
  @IsInt()
  @Min(1)
  @Max(168)
  horasSemanales?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  fechaInicioEstimada?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  beneficios?: string;
}

export class ActualizarOportunidadDto extends PartialType(
  CrearOportunidadDto,
) {}

export class ListarOportunidadesDto {
  @ApiPropertyOptional({ type: Number, minimum: 1, default: 1 })
  @IsOptional()
  @Transform(({ value }) => Number(value))
  @IsInt()
  @Min(1)
  page = 1;

  @ApiPropertyOptional({
    type: Number,
    minimum: 1,
    maximum: 100,
    default: 20,
  })
  @IsOptional()
  @Transform(({ value }) => Number(value))
  @IsInt()
  @Min(1)
  @Max(100)
  size = 20;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  q?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  tipoOportunidadId?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  modalidadId?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  ubicacionId?: string;
}
