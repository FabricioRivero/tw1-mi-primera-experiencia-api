import { IsEnum, IsOptional } from 'class-validator';
import { EstadoVerificacion } from '../../generated/prisma/enums.js';

export class FiltroVerificacionDto {
  @IsOptional()
  @IsEnum(EstadoVerificacion)
  estado?: EstadoVerificacion;
}
