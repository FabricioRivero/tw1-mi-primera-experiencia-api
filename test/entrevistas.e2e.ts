import { expect } from 'vitest';
import type { E2eFlowState } from './e2e-flow-state.js';

export async function ejecutarEntrevistas(state: E2eFlowState): Promise<void> {
  state.interview = await state
    .api()
    .post(`/api/v1/postulaciones/${state.applicationId}/entrevistas`)
    .set(state.authorized(state.organizationToken))
    .send({
      fecha: state.futureDate(3),
      hora: '15:00',
      modalidad: 'VIRTUAL',
      enlaceReunion: 'https://example.invalid/entrevista',
    })
    .expect((response: { status: number; body: unknown }) => {
      if (response.status !== 201) {
        throw new Error(
          `No se pudo programar la entrevista: ${JSON.stringify(response.body)}`,
        );
      }
    })
    .expect(201);

  state.candidateInterviewNotifications = await state
    .api()
    .get('/api/v1/notificaciones?size=100')
    .set(state.authorized(state.candidateToken))
    .expect(200);

  expect(state.candidateInterviewNotifications.body.content).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        tipo: 'ENTREVISTA_PROGRAMADA',
        enlace: `/postulaciones/${state.applicationId}`,
      }),
    ]),
  );

  state.organizationInterviewNotifications = await state
    .api()
    .get('/api/v1/notificaciones?size=100')
    .set(state.authorized(state.organizationToken))
    .expect(200);

  expect(state.organizationInterviewNotifications.body.content).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        tipo: 'ENTREVISTA_PROGRAMADA',
        mensaje: expect.stringContaining('Programaste una entrevista'),
        enlace: `/postulaciones/${state.applicationId}`,
      }),
    ]),
  );

  await state
    .api()
    .get(`/api/v1/entrevistas/${state.interview.body.id}`)
    .set(state.authorized(state.candidateToken))
    .expect(200);

  await state
    .api()
    .get('/api/v1/entrevistas')
    .set(state.authorized(state.organizationToken))
    .expect(200);

  await state
    .api()
    .patch(`/api/v1/entrevistas/${state.interview.body.id}`)
    .set(state.authorized(state.organizationToken))
    .send({ fecha: '2020-01-01' })
    .expect(409);

  await state
    .api()
    .patch(`/api/v1/entrevistas/${state.interview.body.id}`)
    .set(state.authorized(state.organizationToken))
    .send({ hora: '16:00' })
    .expect(200);

  await state
    .api()
    .patch(`/api/v1/postulaciones/${state.applicationId}/estado`)
    .set(state.authorized(state.organizationToken))
    .send({ estado: 'SELECCIONADA' })
    .expect(200);

  await state.api().get(`/api/v1/ofertas/${state.offerId}`).expect(404);

  await state
    .api()
    .patch(`/api/v1/postulaciones/${state.applicationId}/rechazo-oportunidad`)
    .set(state.authorized(state.candidateToken))
    .expect(200);
}
