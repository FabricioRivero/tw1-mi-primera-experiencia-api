import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsDateString,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';

export class ItemPerfilDto {
  @ApiPropertyOptional({
    description: 'Requerido en experiencia.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(150)
  cargo?: string;

  @ApiPropertyOptional({
    description: 'Requerido en experiencia y voluntariado.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  organizacion?: string;

  @ApiPropertyOptional({
    description: 'Requerido en proyectos; opcional en las demás secciones.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  descripcion?: string;

  @ApiPropertyOptional({
    example: '2025-02-01',
    description: 'Requerida en las tres secciones.',
  })
  @IsOptional()
  @IsDateString()
  fechaInicio?: string;

  @ApiPropertyOptional({
    example: '2025-07-31',
    description: 'Opcional; no puede ser anterior a fechaInicio.',
  })
  @IsOptional()
  @IsDateString()
  fechaFin?: string;

  @ApiPropertyOptional({
    description: 'Requerido en proyectos.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  titulo?: string;

  @ApiPropertyOptional({
    description: 'Enlace opcional del proyecto.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  enlace?: string;

  @ApiPropertyOptional({
    description: 'Requerido en voluntariado.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(150)
  rol?: string;
}

export class ExperienciaItemDto {
  @ApiProperty({ example: 'Desarrolladora junior', maxLength: 150 })
  @IsOptional()
  @IsString()
  @MaxLength(150)
  cargo?: string;

  @ApiProperty({ example: 'Empresa de ejemplo', maxLength: 200 })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  organizacion?: string;

  @ApiProperty({ format: 'date', example: '2025-02-01' })
  @IsOptional()
  @IsDateString()
  fechaInicio?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  fechaFin?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  descripcion?: string;
}

export class ProyectoItemDto {
  @ApiProperty({ example: 'Sistema de inventario', maxLength: 200 })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  titulo?: string;

  @ApiProperty({ example: 'Aplicación web para administrar inventario.' })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  descripcion?: string;

  @ApiProperty({ format: 'date', example: '2025-03-01' })
  @IsOptional()
  @IsDateString()
  fechaInicio?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  fechaFin?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  enlace?: string;
}

export class VoluntariadoItemDto {
  @ApiProperty({ example: 'Comunidad de ejemplo', maxLength: 200 })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  organizacion?: string;

  @ApiProperty({ example: 'Voluntaria', maxLength: 150 })
  @IsOptional()
  @IsString()
  @MaxLength(150)
  rol?: string;

  @ApiProperty({ format: 'date', example: '2025-01-10' })
  @IsOptional()
  @IsDateString()
  fechaInicio?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  fechaFin?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  descripcion?: string;
}

export class ActualizarRespuestaSeccionDto {
  @ApiProperty({
    enum: ['TIENE', 'NINGUNA'],
    example: 'TIENE',
    description:
      'Usa TIENE antes de registrar elementos. NINGUNA solo se acepta cuando la sección no tiene registros.',
  })
  @IsIn(['TIENE', 'NINGUNA'])
  respuesta!: 'TIENE' | 'NINGUNA';
}

export class CrearDocumentoSimuladoDto {
  @ApiProperty({
    format: 'uuid',
    description: 'ID activo de GET /api/v1/catalogos/tipos-documento.',
  })
  @IsUUID()
  tipoDocumentoId!: string;

  @ApiProperty({
    example: 'cv_maria_quispe.pdf',
    description:
      'Nombre simulado terminado en .pdf; no se carga un archivo real.',
  })
  @IsString()
  @MaxLength(255)
  nombreArchivo!: string;
}
