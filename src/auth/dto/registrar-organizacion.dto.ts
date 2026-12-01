import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsEmail,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  MinLength,
  ValidateNested,
} from 'class-validator';

class DocumentoOrganizacionRegistroDto {
  @ApiProperty({
    format: 'uuid',
    example: '00000000-0000-4000-8000-00000000a904',
    description: 'Usa el ID activo de GET /api/v1/catalogos/tipos-documento.',
  })
  @IsUUID()
  tipoDocumentoId!: string;

  @ApiProperty({
    example: 'registro.pdf',
    description:
      'Nombre simulado terminado en .pdf. No se carga el archivo real.',
  })
  @IsString()
  @MaxLength(255)
  @Matches(/^[\w .()'-]+\.pdf$/i, {
    message: 'El nombre simulado del documento debe terminar en .pdf.',
  })
  nombreArchivo!: string;
}

export class RegistrarOrganizacionDto {
  @ApiProperty({
    example: 'cuenta@saludvida.org.bo',
    description: 'Correo para iniciar sesión.',
  })
  @IsEmail()
  @MaxLength(254)
  correo!: string;

  @ApiProperty({
    example: 'UnaClave-larga-123',
    minLength: 12,
    maxLength: 72,
    writeOnly: true,
  })
  @IsString()
  @MinLength(12)
  @MaxLength(72)
  password!: string;

  @ApiProperty({ example: 'Clínica Salud y Vida S.R.L.', maxLength: 200 })
  @IsString()
  @MinLength(2)
  @MaxLength(200)
  razonSocial!: string;

  @ApiProperty({
    format: 'uuid',
    example: '00000000-0000-4000-8000-000000000001',
    description:
      'Usa el ID activo de GET /api/v1/catalogos/tipos-organizacion.',
  })
  @IsUUID()
  tipoOrganizacionId!: string;

  @ApiProperty({
    format: 'uuid',
    example: '00000000-0000-4000-8000-000000000002',
    description: 'Usa el ID activo de GET /api/v1/catalogos/rubros.',
  })
  @IsUUID()
  rubroId!: string;

  @ApiProperty({ example: '1023456028', maxLength: 30 })
  @IsString()
  @MinLength(1)
  @MaxLength(30)
  nit!: string;

  @ApiProperty({
    example: 'contacto@saludvida.org.bo',
    description:
      'Correo institucional de contacto; puede ser igual al correo de inicio de sesión.',
  })
  @IsEmail()
  @MaxLength(254)
  correoInstitucional!: string;

  @ApiProperty({ example: '22456789', maxLength: 30 })
  @IsString()
  @MinLength(7)
  @MaxLength(30)
  telefono!: string;

  @ApiProperty({
    format: 'uuid',
    example: '00000000-0000-4000-8000-000000000003',
    description: 'Usa el ID activo de GET /api/v1/catalogos/ciudades.',
  })
  @IsUUID()
  ciudadId!: string;

  @ApiProperty({ example: 'Carlos Mendoza Rojas', maxLength: 150 })
  @IsString()
  @MinLength(2)
  @MaxLength(150)
  representante!: string;

  @ApiProperty({
    type: [DocumentoOrganizacionRegistroDto],
    example: [
      {
        tipoDocumentoId: '00000000-0000-4000-8000-00000000a904',
        nombreArchivo: 'registro-legal.pdf',
      },
      {
        tipoDocumentoId: '00000000-0000-4000-8000-00000000a905',
        nombreArchivo: 'representacion-legal.pdf',
      },
      {
        tipoDocumentoId: '00000000-0000-4000-8000-00000000a906',
        nombreArchivo: 'constancia-nit.pdf',
      },
    ],
    description:
      'Incluye un documento simulado de cada tipo requerido: registro legal, representación legal y constancia del NIT. Solo se permite un archivo por tipo; no repitas tipoDocumentoId.',
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(10)
  @ValidateNested({ each: true })
  @Type(() => DocumentoOrganizacionRegistroDto)
  documentos!: DocumentoOrganizacionRegistroDto[];
}
