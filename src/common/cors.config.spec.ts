import { describe, expect, it, vi } from 'vitest';
import { configurarCors } from './cors.config.js';

describe('configurarCors', () => {
  it('mantiene CORS deshabilitado cuando no se permiten orígenes', () => {
    const app = { enableCors: vi.fn() };

    configurarCors(app, '');
    configurarCors(app, undefined);

    expect(app.enableCors).not.toHaveBeenCalled();
  });

  it('habilita solo los orígenes http(s) configurados', () => {
    const app = { enableCors: vi.fn() };

    configurarCors(
      app,
      'https://frontend.example, http://localhost:5173,https://frontend.example',
    );

    expect(app.enableCors).toHaveBeenCalledWith({
      origin: ['https://frontend.example', 'http://localhost:5173'],
    });
  });

  it('rechaza comodines y URLs con rutas', () => {
    const app = { enableCors: vi.fn() };

    expect(() => configurarCors(app, '*')).toThrow('Origen CORS inválido');
    expect(() => configurarCors(app, 'https://frontend.example/app')).toThrow(
      'sin rutas',
    );
  });
});
