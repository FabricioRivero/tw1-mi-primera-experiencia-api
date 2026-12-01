import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsEmail,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';

export class ActualizarOrganizacionDto {
  @ApiPropertyOptional({ maxLength: 200 })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  razonSocial?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  tipoOrganizacionId?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  rubroId?: string;

  @ApiPropertyOptional({ maxLength: 30 })
  @IsOptional()
  @IsString()
  @MaxLength(30)
  nit?: string;

  @ApiPropertyOptional({ format: 'email', maxLength: 254 })
  @IsOptional()
  @IsString()
  @IsEmail()
  @MaxLength(254)
  correoInstitucional?: string;

  @ApiPropertyOptional({ maxLength: 30 })
  @IsOptional()
  @IsString()
  @MaxLength(30)
  telefono?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  ciudadId?: string;

  @ApiPropertyOptional({ maxLength: 150 })
  @IsOptional()
  @IsString()
  @MaxLength(150)
  representante?: string;
}

export class EnviarVerificacionDto {
  @ApiProperty({
    type: [String],
    format: 'uuid',
    example: ['00000000-0000-4000-8000-000000000020'],
    description:
      'IDs de documentos propios. Incluye los tres tipos requeridos y solo un documento por tipo.',
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayUnique()
  @IsUUID(undefined, { each: true })
  documentoIds!: string[];
}

export class ResolverVerificacionDto {
  @ApiProperty({
    description:
      'Motivo que se comunicará a la organización al solicitar correcciones o rechazar la verificación.',
    maxLength: 2000,
    example: 'Falta adjuntar el documento de representación legal.',
  })
  @IsString()
  @MaxLength(2000)
  observaciones!: string;
}
