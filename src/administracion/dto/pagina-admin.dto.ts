import { Transform } from 'class-transformer';
import { IsEnum, IsInt, IsOptional, IsString, Max, Min } from 'class-validator';
import { EstadoCuenta, EstadoDenuncia } from '../../generated/prisma/enums.js';

export class PaginaAdminDto {
  @IsOptional()
  @Transform(({ value }) => Number(value))
  @IsInt()
  @Min(1)
  page = 1;

  @IsOptional()
  @Transform(({ value }) => Number(value))
  @IsInt()
  @Min(1)
  @Max(100)
  size = 20;

  @IsOptional()
  @IsEnum(EstadoCuenta)
  estadoCuenta?: EstadoCuenta;

  @IsOptional()
  @IsString()
  q?: string;

  @IsOptional()
  @IsEnum(EstadoDenuncia)
  estado?: EstadoDenuncia;
}
