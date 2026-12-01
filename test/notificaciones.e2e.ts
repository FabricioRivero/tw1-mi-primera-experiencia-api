import { expect } from 'vitest';
import type { E2eFlowState } from './e2e-flow-state.js';

export async function ejecutarNotificaciones(
  state: E2eFlowState,
): Promise<void> {
  state.notifications = await state
    .api()
    .get('/api/v1/notificaciones')
    .set(state.authorized(state.candidateToken))
    .expect(200);

  expect(state.notifications.body.totalElements).toBeGreaterThan(0);

  state.candidateDatabaseUser = await state.prisma.usuario.findUniqueOrThrow({
    where: { publicId: state.candidateLogin.body.usuario.id as string },
    select: { id: true },
  });

  expect(
    state.notifications.body.content.every(
      (notification: { usuarioId: number }) =>
        notification.usuarioId === state.candidateDatabaseUser.id,
    ),
  ).toBe(true);
}
