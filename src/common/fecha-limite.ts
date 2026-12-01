import { BadRequestException } from '@nestjs/common';

const FECHA_LOCAL_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export function fechaLimiteBolivia(fecha: string): Date {
  const fechaValidacion = new Date(`${fecha}T12:00:00.000Z`);
  if (
    !FECHA_LOCAL_REGEX.test(fecha) ||
    Number.isNaN(fechaValidacion.getTime()) ||
    fechaValidacion.toISOString().slice(0, 10) !== fecha
  ) {
    throw new BadRequestException(
      'La fecha límite debe tener el formato válido YYYY-MM-DD.',
    );
  }

  return new Date(`${fecha}T23:59:59.999-04:00`);
}
