import { expect } from 'vitest';
import type { E2eFlowState } from './e2e-flow-state.js';

export async function ejecutarOfertasPrincipales(
  state: E2eFlowState,
): Promise<void> {
  state.offer = await state
    .api()
    .post('/api/v1/organizaciones/me/ofertas')
    .set(state.authorized(state.organizationToken))
    .send(state.offerInput)
    .expect(201);

  state.offerId = state.offer.body.id as string;

  state.offerCreationNotifications = await state
    .api()
    .get('/api/v1/notificaciones?size=100')
    .set(state.authorized(state.organizationToken))
    .expect(200);

  expect(state.offerCreationNotifications.body.content).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        tipo: 'OFERTA_CREADA',
        enlace: `/ofertas/${state.offerId}`,
      }),
    ]),
  );

  state.publicOffers = await state
    .api()
    .get(`/api/v1/ofertas?q=${encodeURIComponent(state.runId)}`)
    .expect(200);

  expect(
    state.publicOffers.body.content.some(
      (item: { id: string }) => item.id === state.offerId,
    ),
  ).toBe(true);

  state.listedOffer = state.publicOffers.body.content.find(
    (item: { id: string }) => item.id === state.offerId,
  );

  expect(state.listedOffer).not.toHaveProperty('createdAt');

  expect(state.listedOffer).not.toHaveProperty('updatedAt');

  state.publicOfferDetails = await state
    .api()
    .get(`/api/v1/ofertas/${state.offerId}`)
    .expect(200);

  expect(state.publicOfferDetails.body).not.toHaveProperty('createdAt');

  expect(state.publicOfferDetails.body).not.toHaveProperty('updatedAt');

  await state
    .api()
    .get('/api/v1/organizaciones/me/ofertas')
    .set(state.authorized(state.organizationToken))
    .expect(200);

  await state
    .api()
    .patch(`/api/v1/ofertas/${state.offerId}/pausa`)
    .set(state.authorized(state.organizationToken))
    .expect(200);

  await state.api().get(`/api/v1/ofertas/${state.offerId}`).expect(404);

  await state
    .api()
    .patch(`/api/v1/ofertas/${state.offerId}/reactivacion`)
    .set(state.authorized(state.organizationToken))
    .expect(200);

  await state
    .api()
    .patch(`/api/v1/ofertas/${state.offerId}/plazo`)
    .set(state.authorized(state.organizationToken))
    .send({ fechaLimite: state.futureDate(45) })
    .expect(200);

  await state
    .api()
    .patch(`/api/v1/ofertas/${state.offerId}`)
    .set(state.authorized(state.organizationToken))
    .send({ titulo: `${state.runId} Oportunidad Editada` })
    .expect(200);

  await state
    .api()
    .patch(`/api/v1/ofertas/${state.offerId}`)
    .set(state.authorized(state.organizationToken))
    .send({
      documentosSolicitados: [
        {
          tipoDocumentoId: '00000000-0000-4000-8000-00000000a904',
          obligatorio: true,
        },
      ],
    })
    .expect(400);

  state.offerAfterPatch = await state
    .api()
    .get(`/api/v1/ofertas/${state.offerId}`)
    .expect(200);

  expect(state.offerAfterPatch.body.requisitos).toHaveLength(2);

  expect(state.offerAfterPatch.body.documentosSolicitados).toHaveLength(3);

  await state
    .api()
    .delete(`/api/v1/candidatos/me/habilidades/${state.habilidadExcluyente.id}`)
    .set(state.authorized(state.candidateToken))
    .expect(200);

  await state
    .api()
    .post('/api/v1/candidatos/me/habilidades')
    .set(state.authorized(state.candidateToken))
    .send({ habilidadId: state.habilidad.id })
    .expect(201);

  state.validationBeforeSkills = await state
    .api()
    .post(`/api/v1/ofertas/${state.offerId}/postulaciones/validacion`)
    .set(state.authorized(state.candidateToken))
    .expect(200);

  expect(state.validationBeforeSkills.body.cumple).toBe(false);

  expect(state.validationBeforeSkills.body.incumple).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        descripcion: 'Manejo de PostgreSQL.',
      }),
      expect.objectContaining({
        descripcion: 'Conocimientos de pruebas.',
      }),
    ]),
  );

  expect(state.validationBeforeSkills.body.incumple).toHaveLength(2);

  expect(state.validationBeforeSkills.body.faltaCompletar).toHaveLength(0);

  await state
    .api()
    .delete(`/api/v1/candidatos/me/habilidades/${state.habilidad.id}`)
    .set(state.authorized(state.candidateToken))
    .expect(200);

  await state
    .api()
    .post('/api/v1/candidatos/me/habilidades')
    .set(state.authorized(state.candidateToken))
    .send({ habilidadId: state.habilidadExcluyente.id })
    .expect(201);

  await state
    .api()
    .post('/api/v1/candidatos/me/habilidades')
    .set(state.authorized(state.candidateToken))
    .send({ habilidadId: state.conocimiento.id })
    .expect(201);

  await state
    .api()
    .patch('/api/v1/candidatos/me/habilidades/otras')
    .set(state.authorized(state.candidateToken))
    .send({ otrasHabilidades: `${state.runId} libre` })
    .expect(200);

  state.validationAfterSkills = await state
    .api()
    .post(`/api/v1/ofertas/${state.offerId}/postulaciones/validacion`)
    .set(state.authorized(state.candidateToken))
    .expect(200);

  expect(state.validationAfterSkills.body.cumple).toBe(true);

  expect(state.validationAfterSkills.body.incumple).toEqual([]);

  expect(state.validationAfterSkills.body.faltaCompletar).toEqual([]);

  await state
    .api()
    .post(`/api/v1/ofertas/${state.offerId}/postulaciones`)
    .set(state.authorized(state.candidateToken))
    .send({ documentoIds: [state.candidateCv.body.id] })
    .expect(409);

  state.candidateLetter2 = await state
    .api()
    .post('/api/v1/candidatos/me/documentos')
    .set(state.authorized(state.candidateToken))
    .send({
      tipoDocumentoId: state.tipoDocumentoCarta.id,
      nombreArchivo: `${state.runId}-carta-final.pdf`,
    })
    .expect(201);
}

export async function ejecutarOfertasAdicionales(
  state: E2eFlowState,
): Promise<void> {
  state.reopenedOffer = await state
    .api()
    .get(`/api/v1/ofertas/${state.offerId}`)
    .expect(200);

  expect(state.reopenedOffer.body.estado).toBe('ABIERTA');

  expect(state.reopenedOffer.body.vacantesCubiertas).toBe(0);

  expect(state.reopenedOffer.body.cerradaPorVacantes).toBe(false);

  await state
    .api()
    .post(`/api/v1/ofertas/${state.offerId}/postulaciones`)
    .set(state.authorized(state.candidateToken))
    .send({
      documentoIds: [state.candidateCv.body.id, state.candidateLetter2.body.id],
    })
    .expect(409);

  state.secondOffer = await state
    .api()
    .post('/api/v1/organizaciones/me/ofertas')
    .set(state.authorized(state.organizationToken))
    .send({
      ...state.offerInput,
      titulo: `${state.runId} Oportunidad Invitaciones`,
      requisitos: [],
      documentosSolicitados: [],
      carreraIds: [],
      abiertaATodasLasCarreras: true,
    })
    .expect(201);

  state.secondOfferDeadline = await state.prisma.oportunidad.findUniqueOrThrow({
    where: { id: state.secondOffer.body.id },
    select: { fechaLimite: true },
  });

  await state.prisma.oportunidad.update({
    where: { id: state.secondOffer.body.id },
    data: { fechaLimite: new Date('2020-01-01T00:00:00.000Z') },
  });

  await state
    .api()
    .get(`/api/v1/ofertas/${state.secondOffer.body.id}`)
    .expect(404);

  await state.prisma.oportunidad.update({
    where: { id: state.secondOffer.body.id },
    data: { fechaLimite: state.secondOfferDeadline.fechaLimite },
  });

  state.thirdOffer = await state
    .api()
    .post('/api/v1/organizaciones/me/ofertas')
    .set(state.authorized(state.organizationToken))
    .send({
      ...state.offerInput,
      titulo: `${state.runId} Oportunidad Cierre Manual`,
      requisitos: [],
      documentosSolicitados: [],
      carreraIds: [],
      abiertaATodasLasCarreras: true,
    })
    .expect(201);

  await state
    .api()
    .patch(`/api/v1/ofertas/${state.thirdOffer.body.id}/cierre`)
    .set(state.authorized(state.organizationToken))
    .expect(200);
}
