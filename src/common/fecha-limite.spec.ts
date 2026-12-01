import { BadRequestException } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import { fechaLimiteBolivia } from './fecha-limite.js';

describe('fechaLimiteBolivia', () => {
  it('representa el final del día local de Bolivia como instante UTC', () => {
    expect(fechaLimiteBolivia('2026-11-23').toISOString()).toBe(
      '2026-11-24T03:59:59.999Z',
    );
  });

  it('permite postular hasta el último milisegundo del día local', () => {
    const limite = fechaLimiteBolivia('2026-11-23');

    expect(limite.getTime()).toBeGreaterThan(
      new Date('2026-11-24T03:59:59.998Z').getTime(),
    );
    expect(limite.getTime()).toBeLessThan(
      new Date('2026-11-24T04:00:00.000Z').getTime(),
    );
  });

  it('rechaza fechas inválidas y valores con hora', () => {
    expect(() => fechaLimiteBolivia('2026-02-31')).toThrow(BadRequestException);
    expect(() => fechaLimiteBolivia('2026-11-23T12:00:00Z')).toThrow(
      BadRequestException,
    );
  });
});
