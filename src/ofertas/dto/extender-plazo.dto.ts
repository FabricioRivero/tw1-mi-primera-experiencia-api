import { ApiProperty } from '@nestjs/swagger';
import { IsDateString, Matches } from 'class-validator';
import { EJEMPLO_FECHA_LIMITE } from '../ofertas.swagger-examples.js';

export class ExtenderPlazoDto {
  @ApiProperty({
    format: 'date',
    example: EJEMPLO_FECHA_LIMITE,
    description:
      'Fecha local de Bolivia (America/La_Paz), inclusiva hasta las 23:59:59.999; debe estar en el futuro.',
  })
  @IsDateString({ strict: true, strictSeparator: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  fechaLimite!: string;
}
