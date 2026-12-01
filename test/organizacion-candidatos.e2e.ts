import { expect } from 'vitest';
import type { E2eFlowState } from './e2e-flow-state.js';

export async function ejecutarBusquedaCandidatos(
  state: E2eFlowState,
): Promise<void> {
  state.catalogsForCandidates = {
    universidadId: state.universidad.id,
    carreraId: state.carrera.id,
    ciudadId: state.ciudad.id,
    habilidadId: state.habilidad.id,
  };

  state.candidate2 = await state.registrarCandidato(
    state.emails.candidate2,
    'Secundaria',
    state.catalogsForCandidates,
  );

  state.candidate2Token = state.candidate2.token;

  state.candidate2Id = state.candidate2.id;

  state.candidate3 = await state.registrarCandidato(
    state.emails.candidate3,
    'Terciaria',
  );

  state.candidate4 = await state.registrarCandidato(
    state.emails.candidate4,
    'Cuaternaria',
    state.catalogsForCandidates,
  );

  state.incompleteProfileValidation = await state
    .api()
    .post(
      `/api/v1/ofertas/${state.secondOffer.body.id}/postulaciones/validacion`,
    )
    .set(state.authorized(state.candidate3.token))
    .expect(200);

  expect(state.incompleteProfileValidation.body.cumple).toBe(false);

  expect(state.incompleteProfileValidation.body.incumple).toEqual([]);

  expect(state.incompleteProfileValidation.body.faltaCompletar).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ campo: 'telefono' }),
      expect.objectContaining({ campo: 'universidadId' }),
      expect.objectContaining({ campo: 'carreraId' }),
      expect.objectContaining({ campo: 'ciudadId' }),
      expect.objectContaining({ campo: 'habilidadIds' }),
      expect.objectContaining({ campo: 'estadoAcademico' }),
      expect.objectContaining({ campo: 'experiencia' }),
      expect.objectContaining({ campo: 'proyectos' }),
      expect.objectContaining({ campo: 'voluntariado' }),
    ]),
  );

  expect(state.incompleteProfileValidation.body.faltaCompletar).toHaveLength(9);

  state.incompleteAndUnqualifiedValidation = await state
    .api()
    .post(`/api/v1/ofertas/${state.offerId}/postulaciones/validacion`)
    .set(state.authorized(state.candidate3.token))
    .expect(200);

  expect(state.incompleteAndUnqualifiedValidation.body.cumple).toBe(false);

  expect(state.incompleteAndUnqualifiedValidation.body.incumple).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        descripcion: 'Manejo de PostgreSQL.',
      }),
      expect.objectContaining({
        descripcion: 'Conocimientos de pruebas.',
      }),
    ]),
  );

  expect(state.incompleteAndUnqualifiedValidation.body.incumple).toHaveLength(
    2,
  );

  expect(state.incompleteAndUnqualifiedValidation.body.faltaCompletar).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ campo: 'telefono' }),
      expect.objectContaining({ campo: 'universidadId' }),
      expect.objectContaining({ campo: 'carreraId' }),
      expect.objectContaining({ campo: 'ciudadId' }),
      expect.objectContaining({ campo: 'habilidadIds' }),
      expect.objectContaining({ campo: 'estadoAcademico' }),
      expect.objectContaining({ campo: 'experiencia' }),
      expect.objectContaining({ campo: 'proyectos' }),
      expect.objectContaining({ campo: 'voluntariado' }),
    ]),
  );

  expect(
    state.incompleteAndUnqualifiedValidation.body.faltaCompletar,
  ).toHaveLength(9);

  await state
    .api()
    .post(`/api/v1/ofertas/${state.secondOffer.body.id}/postulaciones`)
    .set(state.authorized(state.candidate3.token))
    .send({})
    .expect(422);

  state.candidateSearch = await state
    .api()
    .get(`/api/v1/candidatos?q=${encodeURIComponent(state.runId)}`)
    .set(state.authorized(state.organizationToken))
    .expect(200);

  expect(state.candidateSearch.body.totalElements).toBeGreaterThanOrEqual(4);

  state.candidate2OwnProfile = await state
    .api()
    .get('/api/v1/candidatos/me')
    .set(state.authorized(state.candidate2Token))
    .expect(200);

  state.candidate2VisibleProfile = await state
    .api()
    .get(`/api/v1/candidatos/${state.candidate2Id}`)
    .set(state.authorized(state.organizationToken))
    .expect(200);

  expect(state.candidate2VisibleProfile.body).toEqual(
    state.candidate2OwnProfile.body,
  );

  expect(
    state.candidateSearch.body.content.find(
      (profile: { id: string }) => profile.id === state.candidate2Id,
    ),
  ).toEqual(state.candidate2OwnProfile.body);
}
