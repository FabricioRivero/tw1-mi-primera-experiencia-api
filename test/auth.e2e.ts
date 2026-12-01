import { expect } from 'vitest';
import type { E2eFlowState } from './e2e-flow-state.js';

export async function ejecutarCierreSesionYLimites(
  state: E2eFlowState,
): Promise<void> {
  for (let attempt = 1; attempt < 5; attempt += 1) {
    await state
      .api()
      .post('/api/v1/auth/login')
      .send({
        correo: state.emails.throttle,
        password: 'Clave-Incorrecta-2026!',
      })
      .expect(401);
  }

  await state
    .api()
    .post('/api/v1/auth/login')
    .send({ correo: state.emails.throttle, password: 'Clave-Incorrecta-2026!' })
    .expect(429);

  expect(state.createdAdmin.body.rol).toBe('ADMINISTRADOR');
}
