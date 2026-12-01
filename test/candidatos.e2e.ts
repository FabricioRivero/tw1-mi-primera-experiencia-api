import { expect } from 'vitest';
import type { E2eFlowState } from './e2e-flow-state.js';

export async function ejecutarPerfilCandidato(
  state: E2eFlowState,
): Promise<void> {
  state.candidateLogin = await state
    .api()
    .post('/api/v1/auth/login')
    .send({ correo: state.emails.candidate, password: state.password })
    .expect(200);

  state.candidateToken = state.candidateLogin.body.access_token as string;

  await state
    .api()
    .get('/api/v1/admin/usuarios/candidatos')
    .set(state.authorized(state.candidateToken))
    .expect(403);

  state.candidateSession = await state
    .api()
    .get('/api/v1/auth/me')
    .set(state.authorized(state.candidateToken))
    .expect(200);

  expect(state.candidateSession.body.rol).toBe('CANDIDATO');

  state.candidateProfile = await state
    .api()
    .get('/api/v1/candidatos/me')
    .set(state.authorized(state.candidateToken))
    .expect(200);

  state.candidateId = state.candidateProfile.body.id as string;

  state.updatedCandidateProfile = await state
    .api()
    .patch('/api/v1/candidatos/me')
    .set(state.authorized(state.candidateToken))
    .send({
      nombres: `${state.runId} Candidata`,
      telefono: '70000002',
      universidadId: state.universidad.id,
      carreraId: state.carrera.id,
      ciudadId: state.ciudad.id,
      estadoAcademico: 'ESTUDIANTE_ACTIVO',
      periodoTipo: 'SEMESTRE',
      periodoNumero: 8,
    })
    .expect(200);

  expect(state.updatedCandidateProfile.body.id).toBe(state.candidateId);

  expect(state.updatedCandidateProfile.body).not.toHaveProperty('usuarioId');

  await state
    .api()
    .patch(
      `/api/v1/admin/catalogos/universidades/${state.universidad.id}/desactivacion`,
    )
    .set(state.authorized(state.adminToken))
    .expect(409);

  await state
    .api()
    .patch('/api/v1/candidatos/me')
    .set(state.authorized(state.candidateToken))
    .send({ periodoTipo: 'SEMESTRE', periodoNumero: 13 })
    .expect(400);

  await state
    .api()
    .patch('/api/v1/candidatos/me')
    .set(state.authorized(state.candidateToken))
    .send({ periodoTipo: 'ANIO', periodoNumero: 7 })
    .expect(400);

  await state
    .api()
    .patch('/api/v1/candidatos/me')
    .set(state.authorized(state.candidateToken))
    .send({ universidadId: '3fa85f64-5717-4562-b3fc-2c963f66afa6' })
    .expect(400);

  await state
    .api()
    .patch('/api/v1/candidatos/me')
    .set(state.authorized(state.candidateToken))
    .send({ estadoAcademico: 'EGRESADO', anioEgreso: 2019 })
    .expect(400);

  state.firstCandidateSkill = await state
    .api()
    .post('/api/v1/candidatos/me/habilidades')
    .set(state.authorized(state.candidateToken))
    .send({ habilidadId: state.habilidad.id })
    .expect(201);

  expect(state.firstCandidateSkill.body.habilidades).toEqual([
    expect.objectContaining({ id: state.habilidad.id, tipo: 'HABILIDAD' }),
  ]);

  state.secondCandidateSkill = await state
    .api()
    .post('/api/v1/candidatos/me/habilidades')
    .set(state.authorized(state.candidateToken))
    .send({ habilidadId: state.habilidadExcluyente.id })
    .expect(201);

  expect(state.secondCandidateSkill.body.habilidades).toHaveLength(2);

  state.candidateProfileWithSkills = await state
    .api()
    .get('/api/v1/candidatos/me')
    .set(state.authorized(state.candidateToken))
    .expect(200);

  expect(state.candidateProfileWithSkills.body.habilidades).toEqual(
    expect.arrayContaining([state.habilidad.id, state.habilidadExcluyente.id]),
  );

  await state
    .api()
    .post('/api/v1/candidatos/me/habilidades')
    .set(state.authorized(state.candidateToken))
    .send({ habilidadId: state.habilidadExcluyente.id })
    .expect(409);

  state.removedCandidateSkill = await state
    .api()
    .delete(`/api/v1/candidatos/me/habilidades/${state.habilidad.id}`)
    .set(state.authorized(state.candidateToken))
    .expect(200);

  expect(state.removedCandidateSkill.body.habilidades).toEqual([
    expect.objectContaining({ id: state.habilidadExcluyente.id }),
  ]);

  await state
    .api()
    .delete(`/api/v1/candidatos/me/habilidades/${state.habilidad.id}`)
    .set(state.authorized(state.candidateToken))
    .expect(404);

  state.updatedFreeSkills = await state
    .api()
    .patch('/api/v1/candidatos/me/habilidades/otras')
    .set(state.authorized(state.candidateToken))
    .send({ otrasHabilidades: `${state.runId} actualizado` })
    .expect(200);

  expect(state.updatedFreeSkills.body.habilidades).toEqual(
    state.removedCandidateSkill.body.habilidades,
  );

  await state
    .api()
    .delete('/api/v1/candidatos/me/habilidades/otras')
    .set(state.authorized(state.candidateToken))
    .expect(200)
    .expect({ mensaje: 'Texto libre de habilidades eliminado.' });

  state.candidateAfterFreeTextDelete = await state
    .api()
    .get('/api/v1/candidatos/me')
    .set(state.authorized(state.candidateToken))
    .expect(200);

  expect(state.candidateAfterFreeTextDelete.body.otrasHabilidades).toBeNull();

  expect(state.candidateAfterFreeTextDelete.body.habilidades).toEqual([
    state.habilidadExcluyente.id,
  ]);

  await state
    .api()
    .post('/api/v1/candidatos/me/experiencia')
    .set(state.authorized(state.candidateToken))
    .send({
      cargo: 'Desarrolladora',
      organizacion: 'Universidad',
      fechaInicio: '2025-01-01',
    })
    .expect(409);

  for (const section of ['experiencia', 'proyectos', 'voluntariado']) {
    await state
      .api()
      .patch(`/api/v1/candidatos/me/${section}`)
      .set(state.authorized(state.candidateToken))
      .send({ respuesta: 'NINGUNA' })
      .expect(200);
  }

  await state
    .api()
    .post('/api/v1/candidatos/me/experiencia')
    .set(state.authorized(state.candidateToken))
    .send({
      cargo: 'Desarrolladora',
      organizacion: 'Universidad',
      fechaInicio: '2025-01-01',
    })
    .expect(409);

  await state
    .api()
    .post('/api/v1/candidatos/me/proyectos')
    .set(state.authorized(state.candidateToken))
    .send({
      titulo: 'Proyecto QA',
      descripcion: 'Proyecto de integración.',
      fechaInicio: '2025-02-01',
    })
    .expect(409);

  await state
    .api()
    .post('/api/v1/candidatos/me/voluntariado')
    .set(state.authorized(state.candidateToken))
    .send({
      organizacion: 'Comunidad',
      rol: 'Voluntaria',
      fechaInicio: '2025-03-01',
    })
    .expect(409);

  state.candidateAfterRejectedSectionPosts = await state
    .api()
    .get('/api/v1/candidatos/me')
    .set(state.authorized(state.candidateToken))
    .expect(200);

  expect(
    state.candidateAfterRejectedSectionPosts.body.experiencia.respuesta,
  ).toBe('NINGUNA');

  expect(
    state.candidateAfterRejectedSectionPosts.body.proyectos.respuesta,
  ).toBe('NINGUNA');

  expect(
    state.candidateAfterRejectedSectionPosts.body.voluntariado.respuesta,
  ).toBe('NINGUNA');

  await state
    .api()
    .patch('/api/v1/candidatos/me/experiencia')
    .set(state.authorized(state.candidateToken))
    .send({ respuesta: 'TIENE' })
    .expect(200);

  state.experience = await state
    .api()
    .post('/api/v1/candidatos/me/experiencia')
    .set(state.authorized(state.candidateToken))
    .send({
      cargo: 'Desarrolladora',
      organizacion: 'Universidad',
      fechaInicio: '2025-01-01',
    })
    .expect(201);

  await state
    .api()
    .post('/api/v1/candidatos/me/experiencia')
    .set(state.authorized(state.candidateToken))
    .send({
      cargo: 'Asistente de desarrollo',
      organizacion: 'Empresa de prueba',
      fechaInicio: '2025-02-01',
    })
    .expect(201);

  await state
    .api()
    .patch('/api/v1/candidatos/me/experiencia')
    .set(state.authorized(state.candidateToken))
    .send({ respuesta: 'NINGUNA' })
    .expect(409);

  state.experienceAfterRejectedNone = await state
    .api()
    .get('/api/v1/candidatos/me/experiencia')
    .set(state.authorized(state.candidateToken))
    .expect(200);

  expect(state.experienceAfterRejectedNone.body).toHaveLength(2);

  expect(state.experienceAfterRejectedNone.body[0]).not.toHaveProperty(
    'createdAt',
  );

  expect(state.experienceAfterRejectedNone.body[0]).not.toHaveProperty(
    'updatedAt',
  );

  state.profileWithExperience = await state
    .api()
    .get('/api/v1/candidatos/me')
    .set(state.authorized(state.candidateToken))
    .expect(200);

  expect(
    state.profileWithExperience.body.experiencia.items[0],
  ).not.toHaveProperty('createdAt');

  expect(
    state.profileWithExperience.body.experiencia.items[0],
  ).not.toHaveProperty('updatedAt');

  await state
    .api()
    .patch(`/api/v1/candidatos/me/experiencia/${state.experience.body.id}`)
    .set(state.authorized(state.candidateToken))
    .send({ descripcion: 'Experiencia de prueba.' })
    .expect(200);

  await state
    .api()
    .delete(`/api/v1/candidatos/me/experiencia/${state.experience.body.id}`)
    .set(state.authorized(state.candidateToken))
    .expect(200);

  await state
    .api()
    .delete('/api/v1/candidatos/me/experiencia')
    .set(state.authorized(state.candidateToken))
    .expect(200)
    .expect({
      mensaje: 'Registros de experiencia eliminados.',
      eliminados: 1,
    });

  await state
    .api()
    .get('/api/v1/candidatos/me/experiencia')
    .set(state.authorized(state.candidateToken))
    .expect(200)
    .expect([]);

  await state
    .api()
    .patch('/api/v1/candidatos/me/experiencia')
    .set(state.authorized(state.candidateToken))
    .send({ respuesta: 'NINGUNA' })
    .expect(200);

  await state
    .api()
    .patch('/api/v1/candidatos/me/proyectos')
    .set(state.authorized(state.candidateToken))
    .send({ respuesta: 'TIENE' })
    .expect(200);

  state.project = await state
    .api()
    .post('/api/v1/candidatos/me/proyectos')
    .set(state.authorized(state.candidateToken))
    .send({
      titulo: 'Proyecto QA',
      descripcion: 'Proyecto de integración.',
      fechaInicio: '2025-02-01',
    })
    .expect(201);

  await state
    .api()
    .post('/api/v1/candidatos/me/proyectos')
    .set(state.authorized(state.candidateToken))
    .send({
      titulo: 'Proyecto secundario QA',
      descripcion: 'Segundo proyecto de integración.',
      fechaInicio: '2025-03-01',
    })
    .expect(201);

  await state
    .api()
    .patch('/api/v1/candidatos/me/proyectos')
    .set(state.authorized(state.candidateToken))
    .send({ respuesta: 'NINGUNA' })
    .expect(409);

  state.profileWithProject = await state
    .api()
    .get('/api/v1/candidatos/me')
    .set(state.authorized(state.candidateToken))
    .expect(200);

  expect(state.profileWithProject.body.proyectos.items[0]).not.toHaveProperty(
    'createdAt',
  );

  expect(state.profileWithProject.body.proyectos.items[0]).not.toHaveProperty(
    'updatedAt',
  );

  await state
    .api()
    .patch(`/api/v1/candidatos/me/proyectos/${state.project.body.id}`)
    .set(state.authorized(state.candidateToken))
    .send({ enlace: 'https://example.invalid/proyecto' })
    .expect(200);

  await state
    .api()
    .delete(`/api/v1/candidatos/me/proyectos/${state.project.body.id}`)
    .set(state.authorized(state.candidateToken))
    .expect(200);

  await state
    .api()
    .delete('/api/v1/candidatos/me/proyectos')
    .set(state.authorized(state.candidateToken))
    .expect(200)
    .expect({
      mensaje: 'Registros de proyectos eliminados.',
      eliminados: 1,
    });

  await state
    .api()
    .get('/api/v1/candidatos/me/proyectos')
    .set(state.authorized(state.candidateToken))
    .expect(200)
    .expect([]);

  await state
    .api()
    .patch('/api/v1/candidatos/me/proyectos')
    .set(state.authorized(state.candidateToken))
    .send({ respuesta: 'NINGUNA' })
    .expect(200);

  await state
    .api()
    .patch('/api/v1/candidatos/me/voluntariado')
    .set(state.authorized(state.candidateToken))
    .send({ respuesta: 'TIENE' })
    .expect(200);

  state.volunteer = await state
    .api()
    .post('/api/v1/candidatos/me/voluntariado')
    .set(state.authorized(state.candidateToken))
    .send({
      organizacion: 'Comunidad',
      rol: 'Voluntaria',
      fechaInicio: '2025-03-01',
    })
    .expect(201);

  await state
    .api()
    .post('/api/v1/candidatos/me/voluntariado')
    .set(state.authorized(state.candidateToken))
    .send({
      organizacion: 'Otra comunidad',
      rol: 'Apoyo',
      fechaInicio: '2025-04-01',
    })
    .expect(201);

  await state
    .api()
    .patch('/api/v1/candidatos/me/voluntariado')
    .set(state.authorized(state.candidateToken))
    .send({ respuesta: 'NINGUNA' })
    .expect(409);

  state.profileWithVolunteer = await state
    .api()
    .get('/api/v1/candidatos/me')
    .set(state.authorized(state.candidateToken))
    .expect(200);

  expect(
    state.profileWithVolunteer.body.voluntariado.items[0],
  ).not.toHaveProperty('createdAt');

  expect(
    state.profileWithVolunteer.body.voluntariado.items[0],
  ).not.toHaveProperty('updatedAt');

  await state
    .api()
    .patch(`/api/v1/candidatos/me/voluntariado/${state.volunteer.body.id}`)
    .set(state.authorized(state.candidateToken))
    .send({ descripcion: 'Actividad comunitaria.' })
    .expect(200);

  await state
    .api()
    .delete(`/api/v1/candidatos/me/voluntariado/${state.volunteer.body.id}`)
    .set(state.authorized(state.candidateToken))
    .expect(200);

  await state
    .api()
    .delete('/api/v1/candidatos/me/voluntariado')
    .set(state.authorized(state.candidateToken))
    .expect(200)
    .expect({
      mensaje: 'Registros de voluntariado eliminados.',
      eliminados: 1,
    });

  await state
    .api()
    .get('/api/v1/candidatos/me/voluntariado')
    .set(state.authorized(state.candidateToken))
    .expect(200)
    .expect([]);

  await state
    .api()
    .patch('/api/v1/candidatos/me/voluntariado')
    .set(state.authorized(state.candidateToken))
    .send({ respuesta: 'NINGUNA' })
    .expect(200);

  for (const section of ['experiencia', 'proyectos', 'voluntariado']) {
    await state
      .api()
      .patch(`/api/v1/candidatos/me/${section}`)
      .set(state.authorized(state.candidateToken))
      .send({ respuesta: 'NINGUNA' })
      .expect(200);
  }

  state.candidateCv = await state
    .api()
    .post('/api/v1/candidatos/me/documentos')
    .set(state.authorized(state.candidateToken))
    .send({
      tipoDocumentoId: state.tipoDocumentoCv.id,
      nombreArchivo: `${state.runId}-cv.pdf`,
    })
    .expect(201);

  expect(state.candidateCv.body.nombreArchivo).toMatch(/\.pdf$/i);

  expect(state.candidateCv.body.formato).toBe('pdf');

  expect(state.candidateCv.body.tamanioBytes).toBeGreaterThan(0);

  expect(state.candidateCv.body).not.toHaveProperty('esCV');

  await state
    .api()
    .post('/api/v1/candidatos/me/documentos')
    .set(state.authorized(state.candidateToken))
    .send({
      tipoDocumentoId: state.tipoDocumentoCv.id,
      nombreArchivo: `${state.runId}-cv-duplicado.pdf`,
    })
    .expect(409);

  state.candidateDocuments = await state
    .api()
    .get('/api/v1/candidatos/me/documentos')
    .set(state.authorized(state.candidateToken))
    .expect(200);

  expect(state.candidateDocuments.body[0]).not.toHaveProperty('esCV');

  await state
    .api()
    .post('/api/v1/candidatos/me/documentos')
    .set(state.authorized(state.candidateToken))
    .send({
      tipoDocumentoId: state.tipoDocumentoCv.id,
      nombreArchivo: `${state.runId}-cv.txt`,
    })
    .expect(400);

  await state
    .api()
    .put(`/api/v1/candidatos/me/documentos/${state.candidateCv.body.id}`)
    .set(state.authorized(state.candidateToken))
    .send({
      tipoDocumentoId: state.tipoDocumentoCv.id,
      nombreArchivo: `${state.runId}-cv-v2.pdf`,
      esCV: true,
    })
    .expect(400);

  await state
    .api()
    .get('/api/v1/candidatos/me/documentos')
    .set(state.authorized(state.candidateToken))
    .expect(200);

  state.updatedCandidateDocument = await state
    .api()
    .put(`/api/v1/candidatos/me/documentos/${state.candidateCv.body.id}`)
    .set(state.authorized(state.candidateToken))
    .send({
      tipoDocumentoId: state.tipoDocumentoCv.id,
      nombreArchivo: `${state.runId}-cv-v2.pdf`,
    })
    .expect(200);

  expect(state.updatedCandidateDocument.body).not.toHaveProperty('esCV');

  state.candidateLetter = await state
    .api()
    .post('/api/v1/candidatos/me/documentos')
    .set(state.authorized(state.candidateToken))
    .send({
      tipoDocumentoId: state.tipoDocumentoCarta.id,
      nombreArchivo: `${state.runId}-carta.pdf`,
    })
    .expect(201);

  await state
    .api()
    .post('/api/v1/candidatos/me/documentos')
    .set(state.authorized(state.candidateToken))
    .send({
      tipoDocumentoId: state.tipoDocumentoCarta.id,
      nombreArchivo: `${state.runId}-carta-duplicada.pdf`,
    })
    .expect(409);

  await state
    .api()
    .put(`/api/v1/candidatos/me/documentos/${state.candidateCv.body.id}`)
    .set(state.authorized(state.candidateToken))
    .send({
      tipoDocumentoId: state.tipoDocumentoCarta.id,
      nombreArchivo: `${state.runId}-cv-a-carta.pdf`,
    })
    .expect(409);

  await state
    .api()
    .delete(`/api/v1/candidatos/me/documentos/${state.candidateLetter.body.id}`)
    .set(state.authorized(state.candidateToken))
    .expect(200);

  await state
    .api()
    .post('/api/v1/auth/registro/organizacion')
    .send({
      correo: `${state.runId}-sin-nit@example.com`,
      password: state.password,
      razonSocial: `${state.runId} Organización sin NIT`,
      tipoOrganizacionId: state.tipoOrganizacion.id,
      rubroId: state.rubro.id,
      correoInstitucional: `${state.runId}-sin-nit@example.com`,
      telefono: '22456789',
      ciudadId: state.ciudad.id,
      representante: 'Representante Principal',
      documentos: state.documentosOrganizacion('sin-nit'),
    })
    .expect(400);

  await state
    .api()
    .post('/api/v1/auth/registro/organizacion')
    .send({
      correo: `${state.runId}-doc-faltante@example.com`,
      password: state.password,
      razonSocial: `${state.runId} Organización con documento faltante`,
      tipoOrganizacionId: state.tipoOrganizacion.id,
      rubroId: state.rubro.id,
      nit: `${Date.now()}03`,
      correoInstitucional: `${state.runId}-doc-faltante@example.com`,
      telefono: '22456789',
      ciudadId: state.ciudad.id,
      representante: 'Representante Principal',
      documentos: state.documentosOrganizacion('incompleto').slice(0, 2),
    })
    .expect(400);
}
