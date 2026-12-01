import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEmail,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';

export class RegistrarCandidatoDto {
  @ApiProperty({ example: 'maria.quispe@ucb.edu.bo' })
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

  @ApiProperty({ example: 'María Fernanda', maxLength: 100 })
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  nombres!: string;

  @ApiProperty({ example: 'Quispe Mamani', maxLength: 100 })
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  apellidos!: string;

  @ApiPropertyOptional({ example: '71234567', maxLength: 20 })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  telefono?: string;
}
