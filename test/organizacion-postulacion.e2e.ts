import { expect } from 'vitest';
import type { E2eFlowState } from './e2e-flow-state.js';

export async function ejecutarEstadosPostulacion(
  state: E2eFlowState,
): Promise<void> {
  state.withdrawableApplication = await state
    .api()
    .post(`/api/v1/ofertas/${state.secondOffer.body.id}/postulaciones`)
    .set(state.authorized(state.candidate4.token))
    .send({})
    .expect(201);

  await state
    .api()
    .delete(`/api/v1/postulaciones/${state.withdrawableApplication.body.id}`)
    .set(state.authorized(state.candidate4.token))
    .expect(200);

  state.withdrawnApplication = await state
    .api()
    .get(`/api/v1/postulaciones/${state.withdrawableApplication.body.id}`)
    .set(state.authorized(state.candidate4.token))
    .expect(200);

  expect(state.withdrawnApplication.body.estado).toBe('RETIRADA');

  await state
    .api()
    .post(`/api/v1/ofertas/${state.secondOffer.body.id}/postulaciones`)
    .set(state.authorized(state.candidate4.token))
    .send({})
    .expect(409);

  await state
    .api()
    .patch(`/api/v1/ofertas/${state.secondOffer.body.id}`)
    .set(state.authorized(state.organizationToken))
    .send({ modalidadId: state.modalidadAlternativa.id })
    .expect(200);

  state.candidate2ChangeNotifications = await state
    .api()
    .get('/api/v1/notificaciones?size=100')
    .set(state.authorized(state.candidate2Token))
    .expect(200);

  expect(state.candidate2ChangeNotifications.body.content).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        mensaje: expect.stringContaining('tuvo cambios en modalidad'),
        enlace: `/postulaciones/${state.invitedApplication.body.id}`,
      }),
    ]),
  );

  state.candidate4ChangeNotifications = await state
    .api()
    .get('/api/v1/notificaciones?size=100')
    .set(state.authorized(state.candidate4.token))
    .expect(200);

  expect(
    state.candidate4ChangeNotifications.body.content.some(
      (notification: { mensaje: string }) =>
        notification.mensaje.includes('tuvo cambios en modalidad'),
    ),
  ).toBe(false);

  state.acceptanceOffer = await state
    .api()
    .post('/api/v1/organizaciones/me/ofertas')
    .set(state.authorized(state.organizationToken))
    .send({
      ...state.offerInput,
      titulo: `${state.runId} Oportunidad de aceptación`,
      vacantes: 3,
      requisitos: [],
      documentosSolicitados: [],
      carreraIds: [],
      abiertaATodasLasCarreras: true,
    })
    .expect(201);

  state.acceptanceApplication = await state
    .api()
    .post(`/api/v1/ofertas/${state.acceptanceOffer.body.id}/postulaciones`)
    .set(state.authorized(state.candidate2Token))
    .send({})
    .expect(201);

  await state
    .api()
    .patch(
      `/api/v1/postulaciones/${state.acceptanceApplication.body.id}/estado`,
    )
    .set(state.authorized(state.organizationToken))
    .send({ estado: 'PRESELECCIONADA' })
    .expect(200);

  await state
    .api()
    .patch(
      `/api/v1/postulaciones/${state.acceptanceApplication.body.id}/estado`,
    )
    .set(state.authorized(state.organizationToken))
    .send({ estado: 'SELECCIONADA' })
    .expect(200);

  state.acceptedApplication = await state
    .api()
    .patch(
      `/api/v1/postulaciones/${state.acceptanceApplication.body.id}/aceptacion`,
    )
    .set(state.authorized(state.candidate2Token))
    .expect(200);

  expect(state.acceptedApplication.body.estado).toBe('ACEPTADA');

  state.notSelectedApplication = await state
    .api()
    .post(`/api/v1/ofertas/${state.acceptanceOffer.body.id}/postulaciones`)
    .set(state.authorized(state.candidate4.token))
    .send({})
    .expect(201);

  await state
    .api()
    .patch(
      `/api/v1/postulaciones/${state.notSelectedApplication.body.id}/estado`,
    )
    .set(state.authorized(state.organizationToken))
    .send({ estado: 'NO_SELECCIONADA' })
    .expect(200);
}
