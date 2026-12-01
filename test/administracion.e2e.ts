import { expect } from 'vitest';
import type { E2eFlowState } from './e2e-flow-state.js';

export async function ejecutarAdministracion(
  state: E2eFlowState,
): Promise<void> {
  state.createdAdmin = await state
    .api()
    .post('/api/v1/admin/administradores')
    .set(state.authorized(state.adminToken))
    .send({
      correo: state.emails.createdAdmin,
      password: state.password,
      nombre: `${state.runId} Segundo Admin`,
    })
    .expect(201);

  state.createdAdminLogin = await state
    .api()
    .post('/api/v1/auth/login')
    .send({ correo: state.emails.createdAdmin, password: state.password })
    .expect(200);

  await state
    .api()
    .get('/api/v1/admin/usuarios/candidatos')
    .set(state.authorized(state.createdAdminLogin.body.access_token as string))
    .expect(200);

  state.listedAdminCandidates = await state
    .api()
    .get('/api/v1/admin/usuarios/candidatos')
    .set(state.authorized(state.adminToken))
    .expect(200);

  expect(
    state.listedAdminCandidates.body.content.every(
      (user: { tipo: string }) => user.tipo === 'CANDIDATO',
    ),
  ).toBe(true);

  state.listedAdminOrganizations = await state
    .api()
    .get('/api/v1/admin/usuarios/organizaciones')
    .set(state.authorized(state.adminToken))
    .expect(200);

  expect(
    state.listedAdminOrganizations.body.content.every(
      (user: { tipo: string }) => user.tipo === 'ORGANIZACION',
    ),
  ).toBe(true);

  state.listedOrganizationAccount =
    state.listedAdminOrganizations.body.content.find(
      (user: { correo: string }) => user.correo === state.emails.organization,
    );

  if (!state.listedOrganizationAccount) {
    throw new Error('No se encontró la cuenta de organización en el listado.');
  }

  state.suspendedOrganizationAccount = await state
    .api()
    .patch(
      `/api/v1/admin/usuarios/${state.listedOrganizationAccount.id}/suspension`,
    )
    .set(state.authorized(state.adminToken))
    .expect(200);

  expect(state.suspendedOrganizationAccount.body.estadoCuenta).toBe(
    'SUSPENDIDA',
  );

  await state
    .api()
    .patch(
      `/api/v1/admin/usuarios/${state.listedOrganizationAccount.id}/reactivacion`,
    )
    .set(state.authorized(state.adminToken))
    .expect(200);

  await state
    .api()
    .get('/api/v1/admin/administradores')
    .set(state.authorized(state.adminToken))
    .expect(200);

  await state
    .api()
    .get(`/api/v1/admin/usuarios/${state.candidateLogin.body.usuario.id}`)
    .set(state.authorized(state.adminToken))
    .expect(200);

  state.adminUsers = await state
    .api()
    .get(
      `/api/v1/admin/usuarios/candidatos?q=${encodeURIComponent(state.runId)}`,
    )
    .set(state.authorized(state.adminToken))
    .expect(200);

  expect(state.adminUsers.body.totalElements).toBeGreaterThanOrEqual(3);

  state.offerReport = await state
    .api()
    .post(`/api/v1/ofertas/${state.secondOffer.body.id}/denuncias`)
    .set(state.authorized(state.candidateToken))
    .send({
      motivo: 'Información inexacta',
      descripcion: 'La información de esta oportunidad requiere revisión.',
    })
    .expect(201);

  await state
    .api()
    .get('/api/v1/admin/denuncias-ofertas')
    .set(state.authorized(state.adminToken))
    .expect(200);

  await state
    .api()
    .get(`/api/v1/admin/denuncias-ofertas/${state.offerReport.body.id}`)
    .set(state.authorized(state.adminToken))
    .expect(200);

  await state
    .api()
    .patch(`/api/v1/admin/ofertas/${state.secondOffer.body.id}/suspension`)
    .set(state.authorized(state.adminToken))
    .send({ denunciaId: state.offerReport.body.id })
    .expect(200);

  await state
    .api()
    .patch(`/api/v1/postulaciones/${state.invitedApplication.body.id}/estado`)
    .set(state.authorized(state.organizationToken))
    .send({ estado: 'EN_REVISION' })
    .expect(409);

  await state
    .api()
    .delete(`/api/v1/postulaciones/${state.invitedApplication.body.id}`)
    .set(state.authorized(state.candidate2Token))
    .expect(409);

  await state
    .api()
    .patch(`/api/v1/admin/ofertas/${state.secondOffer.body.id}/reactivacion`)
    .set(state.authorized(state.adminToken))
    .send({
      denunciaId: state.offerReport.body.id,
      resolucion: 'La revisión concluyó sin infracción.',
    })
    .expect(200);

  state.candidateReport = await state
    .api()
    .post(`/api/v1/candidatos/${state.candidateId}/denuncias`)
    .set(state.authorized(state.organizationToken))
    .send({
      motivo: 'Datos inconsistentes',
      descripcion: 'La información declarada debe ser revisada.',
    })
    .expect(201);

  await state
    .api()
    .get('/api/v1/admin/denuncias-candidatos')
    .set(state.authorized(state.adminToken))
    .expect(200);

  await state
    .api()
    .get(`/api/v1/admin/denuncias-candidatos/${state.candidateReport.body.id}`)
    .set(state.authorized(state.adminToken))
    .expect(200);

  await state
    .api()
    .patch(
      `/api/v1/admin/denuncias-candidatos/${state.candidateReport.body.id}/rechazo`,
    )
    .set(state.authorized(state.adminToken))
    .send({ resolucion: 'No se confirmó la denuncia.' })
    .expect(200);

  state.candidateReportToApprove = await state
    .api()
    .post(`/api/v1/candidatos/${state.candidateId}/denuncias`)
    .set(state.authorized(state.organizationToken))
    .send({
      motivo: 'Revisión adicional',
      descripcion: 'Se solicita una investigación del perfil.',
    })
    .expect(201);

  state.approvedCandidateReport = await state
    .api()
    .patch(
      `/api/v1/admin/denuncias-candidatos/${state.candidateReportToApprove.body.id}/aprobacion`,
    )
    .set(state.authorized(state.adminToken))
    .expect(200);

  expect(state.approvedCandidateReport.body.estado).toBe('RESUELTA');

  expect(state.approvedCandidateReport.body.resolucion).toBeNull();

  await state
    .api()
    .get(`/api/v1/candidatos/${state.candidateId}`)
    .set(state.authorized(state.organizationToken))
    .expect(404);

  await state
    .api()
    .get(
      `/api/v1/candidatos/${state.candidateId}/documentos/${state.candidateCv.body.id}`,
    )
    .set(state.authorized(state.organizationToken))
    .expect(404);

  await state
    .api()
    .get('/api/v1/candidatos/me')
    .set(state.authorized(state.candidateToken))
    .expect(403);

  state.candidatePublicId = state.candidateLogin.body.usuario.id as string;

  await state
    .api()
    .patch(`/api/v1/admin/usuarios/${state.candidatePublicId}/reactivacion`)
    .set(state.authorized(state.adminToken))
    .expect(200);

  state.reactivatedLogin = await state
    .api()
    .post('/api/v1/auth/login')
    .send({ correo: state.emails.candidate, password: state.password })
    .expect(200);

  state.candidateToken = state.reactivatedLogin.body.access_token as string;

  state.reportToDismiss = await state
    .api()
    .post(`/api/v1/ofertas/${state.offerId}/denuncias`)
    .set(state.authorized(state.candidateToken))
    .send({
      motivo: 'Consulta de revisión',
      descripcion: 'Esta denuncia se cerrará como desestimada.',
    })
    .expect(201);

  await state
    .api()
    .patch(
      `/api/v1/admin/denuncias-ofertas/${state.reportToDismiss.body.id}/desestimacion`,
    )
    .set(state.authorized(state.adminToken))
    .send({ resolucion: 'No se encontraron elementos que la sustenten.' })
    .expect(200);

  state.reportToWithdraw = await state
    .api()
    .post(`/api/v1/ofertas/${state.secondOffer.body.id}/denuncias`)
    .set(state.authorized(state.candidateToken))
    .send({
      motivo: 'Incumplimiento confirmado',
      descripcion:
        'Se confirmó un incumplimiento de las condiciones publicadas.',
    })
    .expect(201);

  await state
    .api()
    .patch(`/api/v1/admin/ofertas/${state.secondOffer.body.id}/retiro`)
    .set(state.authorized(state.adminToken))
    .send({
      denunciaId: state.reportToWithdraw.body.id,
      resolucion: 'La oportunidad fue retirada.',
    })
    .expect(200);

  await state
    .api()
    .get(`/api/v1/ofertas/${state.secondOffer.body.id}`)
    .expect(404);

  await state
    .api()
    .patch(`/api/v1/admin/usuarios/${state.candidatePublicId}/suspension`)
    .set(state.authorized(state.adminToken))
    .expect(200);

  await state
    .api()
    .post('/api/v1/auth/login')
    .send({ correo: state.emails.candidate, password: state.password })
    .expect(403);

  await state
    .api()
    .patch(`/api/v1/admin/usuarios/${state.candidatePublicId}/reactivacion`)
    .set(state.authorized(state.adminToken))
    .expect(200);

  await state
    .api()
    .post('/api/v1/auth/logout')
    .set(state.authorized(state.candidateToken))
    .expect(204);

  await state
    .api()
    .get('/api/v1/auth/me')
    .set(state.authorized(state.candidateToken))
    .expect(401);

  await state
    .api()
    .post('/api/v1/auth/registro/candidato')
    .send({
      correo: state.emails.throttle,
      password: state.password,
      nombres: 'Prueba',
      apellidos: 'Límite',
    })
    .expect(201);
}
