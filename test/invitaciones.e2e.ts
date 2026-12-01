import { expect } from 'vitest';
import type { E2eFlowState } from './e2e-flow-state.js';

export async function ejecutarInvitacionesIniciales(
  state: E2eFlowState,
): Promise<void> {
  state.invitation = await state
    .api()
    .post(`/api/v1/candidatos/${state.candidate2Id}/invitaciones`)
    .set(state.authorized(state.organizationToken))
    .send({ ofertaId: state.secondOffer.body.id })
    .expect(201);

  expect(state.invitation.body.estado).toBe('PENDIENTE');

  await state
    .api()
    .post(`/api/v1/candidatos/${state.candidate2Id}/invitaciones`)
    .set(state.authorized(state.organizationToken))
    .send({ ofertaId: state.secondOffer.body.id })
    .expect(409);

  state.invitationNotifications = await state
    .api()
    .get('/api/v1/notificaciones?size=100')
    .set(state.authorized(state.candidate2Token))
    .expect(200);

  expect(state.invitationNotifications.body.content).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        tipo: 'INVITACION_RECIBIDA',
        enlace: `/ofertas/${state.secondOffer.body.id}`,
      }),
    ]),
  );

  state.sentInvitations = await state
    .api()
    .get('/api/v1/organizaciones/me/invitaciones')
    .set(state.authorized(state.organizationToken))
    .expect(200);

  expect(state.sentInvitations.body.content).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        id: state.invitation.body.id,
        ofertaId: state.secondOffer.body.id,
      }),
    ]),
  );

  state.receivedInvitations = await state
    .api()
    .get('/api/v1/invitaciones/me')
    .set(state.authorized(state.candidate2Token))
    .expect(200);

  expect(state.receivedInvitations.body.content).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        id: state.invitation.body.id,
        oferta: {
          id: state.secondOffer.body.id,
          titulo: state.secondOffer.body.titulo,
          organizacion: expect.objectContaining({
            razonSocial: expect.any(String),
          }),
        },
      }),
    ]),
  );

  state.invitedApplication = await state
    .api()
    .post(`/api/v1/ofertas/${state.secondOffer.body.id}/postulaciones`)
    .set(state.authorized(state.candidate2Token))
    .send({})
    .expect(201);

  expect(state.invitedApplication.body.origen).toBe('INVITACION');

  expect(state.invitedApplication.body.estado).toBe('ENVIADA');

  expect(state.invitedApplication.body.invitacionId).toBe(
    state.invitation.body.id,
  );

  state.acceptedInvitations = await state
    .api()
    .get('/api/v1/invitaciones/me')
    .set(state.authorized(state.candidate2Token))
    .expect(200);

  expect(state.acceptedInvitations.body.content).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        id: state.invitation.body.id,
        estado: 'ACEPTADA',
      }),
    ]),
  );
}

export async function ejecutarInvitacionesFinales(
  state: E2eFlowState,
): Promise<void> {
  await state
    .api()
    .post(`/api/v1/candidatos/${state.candidate4.id}/invitaciones`)
    .set(state.authorized(state.organizationToken))
    .send({ ofertaId: state.secondOffer.body.id })
    .expect(409);

  state.invitationToCancel = await state
    .api()
    .post(`/api/v1/candidatos/${state.candidate4.id}/invitaciones`)
    .set(state.authorized(state.organizationToken))
    .send({ ofertaId: state.offerId })
    .expect(201);

  state.cancellation = await state
    .api()
    .delete(
      `/api/v1/organizaciones/me/invitaciones/${state.invitationToCancel.body.id}`,
    )
    .set(state.authorized(state.organizationToken))
    .expect(200);

  expect(state.cancellation.body).toEqual({
    id: state.invitationToCancel.body.id,
    ofertaId: state.offerId,
    eliminada: true,
  });

  state.candidate4Invitations = await state
    .api()
    .get('/api/v1/invitaciones/me')
    .set(state.authorized(state.candidate4.token))
    .expect(200);

  expect(
    state.candidate4Invitations.body.content.some(
      (item: { id: string }) => item.id === state.invitationToCancel.body.id,
    ),
  ).toBe(false);

  state.rejectedInvite = await state
    .api()
    .post(`/api/v1/candidatos/${state.candidate3.id}/invitaciones`)
    .set(state.authorized(state.organizationToken))
    .send({ ofertaId: state.secondOffer.body.id })
    .expect(201);

  await state
    .api()
    .patch(`/api/v1/invitaciones/${state.rejectedInvite.body.id}/rechazo`)
    .set(state.authorized(state.candidate3.token))
    .expect(200);

  state.invitationToExpire = await state
    .api()
    .post(`/api/v1/candidatos/${state.candidate3.id}/invitaciones`)
    .set(state.authorized(state.organizationToken))
    .send({ ofertaId: state.offerId })
    .expect(201);

  await state
    .api()
    .patch(`/api/v1/ofertas/${state.offerId}/cierre`)
    .set(state.authorized(state.organizationToken))
    .expect(200);

  state.expiredCandidateInvitations = await state
    .api()
    .get('/api/v1/invitaciones/me')
    .set(state.authorized(state.candidate3.token))
    .expect(200);

  expect(state.expiredCandidateInvitations.body.content).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        id: state.invitationToExpire.body.id,
        estado: 'VENCIDA',
      }),
    ]),
  );
}
