import { expect } from 'vitest';
import type { E2eFlowState } from './e2e-flow-state.js';

export async function ejecutarPostulacion(state: E2eFlowState): Promise<void> {
  state.application = await state
    .api()
    .post(`/api/v1/ofertas/${state.offerId}/postulaciones`)
    .set(state.authorized(state.candidateToken))
    .send({
      documentoIds: [state.candidateCv.body.id, state.candidateLetter2.body.id],
    })
    .expect(201);

  state.applicationId = state.application.body.id as string;

  expect(state.application.body.estado).toBe('ENVIADA');

  await state
    .api()
    .patch(`/api/v1/postulaciones/${state.applicationId}/estado`)
    .set(state.authorized(state.organizationToken))
    .send({ estado: 'ACEPTADA' })
    .expect(400);

  state.applicationNotifications = await state
    .api()
    .get('/api/v1/notificaciones?size=100')
    .set(state.authorized(state.candidateToken))
    .expect(200);

  expect(state.applicationNotifications.body.content).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        tipo: 'POSTULACION_ENVIADA',
        enlace: `/postulaciones/${state.applicationId}`,
      }),
    ]),
  );

  await state
    .api()
    .post(`/api/v1/ofertas/${state.offerId}/postulaciones`)
    .set(state.authorized(state.candidateToken))
    .send({
      documentoIds: [state.candidateCv.body.id, state.candidateLetter2.body.id],
    })
    .expect(409);

  state.applicationDocumentId = state.application.body.documentos[0]
    .id as string;

  await state
    .api()
    .get('/api/v1/postulaciones/me')
    .set(state.authorized(state.candidateToken))
    .expect(200);

  state.applicationDetails = await state
    .api()
    .get(`/api/v1/postulaciones/${state.applicationId}`)
    .set(state.authorized(state.candidateToken))
    .expect(200);

  state.expectNoTimestamps(state.applicationDetails.body);

  await state
    .api()
    .get(
      `/api/v1/postulaciones/${state.applicationId}/documentos/${state.applicationDocumentId}`,
    )
    .set(state.authorized(state.candidateToken))
    .expect(200);

  state.candidateOfferApplications = await state
    .api()
    .get(`/api/v1/ofertas/${state.offerId}/postulaciones`)
    .set(state.authorized(state.candidateToken))
    .expect(403);

  expect(state.candidateOfferApplications.body.message).toEqual(
    expect.stringMatching(
      /Solo las organizaciones pueden consultar|No tienes permisos para realizar esta operación/,
    ),
  );

  await state
    .api()
    .get(`/api/v1/ofertas/${state.offerId}/postulaciones`)
    .set(state.authorized(state.organizationToken))
    .expect(200);

  await state
    .api()
    .patch(`/api/v1/ofertas/${state.offerId}`)
    .set(state.authorized(state.organizationToken))
    .send({
      titulo: `${state.runId} Oportunidad con Historial`,
      requisitos: state.offerInput.requisitos,
    })
    .expect(200);

  state.versions = await state
    .api()
    .get(`/api/v1/ofertas/${state.offerId}/versiones`)
    .set(state.authorized(state.organizationToken))
    .expect(200);

  expect(state.versions.body.length).toBeGreaterThan(0);

  expect(
    state.versions.body.some(
      (version: { esCambioSustancial: boolean }) =>
        version.esCambioSustancial === false,
    ),
  ).toBe(true);

  await state
    .api()
    .patch(`/api/v1/postulaciones/${state.applicationId}/estado`)
    .set(state.authorized(state.organizationToken))
    .send({ estado: 'PRESELECCIONADA' })
    .expect(200);
}
