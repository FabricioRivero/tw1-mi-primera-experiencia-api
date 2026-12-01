import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEmail,
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
} from 'class-validator';
import { TipoHabilidad } from '../../generated/prisma/enums.js';

export class CrearDenunciaDto {
  @ApiProperty({
    minLength: 3,
    maxLength: 200,
    example: 'Información inexacta',
  })
  @IsString()
  @MinLength(3)
  @MaxLength(200)
  motivo!: string;

  @ApiProperty({
    minLength: 10,
    maxLength: 2000,
    example: 'La información publicada requiere revisión.',
  })
  @IsString()
  @MinLength(10)
  @MaxLength(2000)
  descripcion!: string;
}

export class ResolverDenunciaDto {
  @ApiPropertyOptional({
    minLength: 5,
    maxLength: 2000,
    description:
      'Justificación de la resolución. Es obligatoria al retirar o reactivar una oferta, desestimar una denuncia o rechazar una denuncia contra un candidato. La aprobación de denuncia de candidato no acepta cuerpo.',
  })
  @IsOptional()
  @IsString()
  @MinLength(5)
  @MaxLength(2000)
  resolucion?: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description:
      'ID de la denuncia asociada a la oferta. Obligatorio para suspender, retirar o reactivar una oferta.',
  })
  @IsOptional()
  @IsUUID()
  denunciaId?: string;
}

export class CrearCatalogoDto {
  @ApiProperty({ example: 'Empresa privada' })
  @IsString()
  @MinLength(2)
  @MaxLength(150)
  nombre!: string;

  @ApiPropertyOptional({ example: 'Organización del sector privado.' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  descripcion?: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'ID padre para catálogos jerárquicos.',
  })
  @IsOptional()
  @IsUUID()
  parentId?: string;

  @ApiPropertyOptional({
    enum: TipoHabilidad,
    description: 'Solo se usa para el catálogo habilidades.',
  })
  @IsOptional()
  @IsEnum(TipoHabilidad)
  tipoHabilidad?: TipoHabilidad;
}

export class ActualizarCatalogoDto {
  @ApiPropertyOptional({
    example: 'Empresa privada',
    minLength: 2,
    maxLength: 150,
  })
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(150)
  nombre?: string;

  @ApiPropertyOptional({ example: 'Organización del sector privado.' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  descripcion?: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'ID padre para catálogos jerárquicos.',
  })
  @IsOptional()
  @IsUUID()
  parentId?: string;
}

export class CrearAdministradorDto {
  @ApiProperty({ example: 'admin2@ejemplo.com' })
  @IsEmail()
  correo!: string;

  @ApiProperty({
    minLength: 12,
    maxLength: 72,
    writeOnly: true,
    example: 'UnaClave-larga-123',
  })
  @IsString()
  @MinLength(12)
  @MaxLength(72)
  password!: string;

  @ApiProperty({
    example: 'Administrador de soporte',
    minLength: 2,
    maxLength: 150,
  })
  @IsString()
  @MinLength(2)
  @MaxLength(150)
  nombre!: string;
}

export class IncorporarHabilidadDto {
  @ApiProperty({ enum: TipoHabilidad, example: 'CONOCIMIENTO' })
  @IsEnum(TipoHabilidad)
  tipo!: TipoHabilidad;
}
