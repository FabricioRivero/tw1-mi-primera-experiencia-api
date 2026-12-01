import { expect } from 'vitest';
import type { E2eFlowState } from './e2e-flow-state.js';

export async function ejecutarVerificacionOrganizacion(
  state: E2eFlowState,
): Promise<void> {
  state.documentosConTipoDuplicado = [
    ...state.documentosOrganizacion('tipo-duplicado'),
    {
      tipoDocumentoId: state.tiposDocumentoRequeridosOrganizacion[0],
      nombreArchivo: `${state.runId}-registro-legal-duplicado.pdf`,
    },
  ];

  await state
    .api()
    .post('/api/v1/auth/registro/organizacion')
    .send({
      correo: `${state.runId}-documentos-duplicados@example.invalid`,
      password: state.password,
      razonSocial: `${state.runId} Organización con documentos duplicados`,
      tipoOrganizacionId: state.tipoOrganizacion.id,
      rubroId: state.rubro.id,
      nit: `${Date.now()}04`,
      correoInstitucional: `${state.runId}-documentos-duplicados@example.invalid`,
      telefono: '22456789',
      ciudadId: state.ciudad.id,
      representante: 'Representante Principal',
      documentos: state.documentosConTipoDuplicado,
    })
    .expect(400);

  state.organizationRegistration = await state
    .api()
    .post('/api/v1/auth/registro/organizacion')
    .send({
      correo: state.emails.organization,
      password: state.password,
      razonSocial: `${state.runId} Organización`,
      tipoOrganizacionId: state.tipoOrganizacion.id,
      rubroId: state.rubro.id,
      nit: `${Date.now()}01`,
      correoInstitucional: state.emails.organization,
      telefono: '22456789',
      ciudadId: state.ciudad.id,
      representante: 'Representante Principal',
      documentos: state.documentosOrganizacion('principal'),
    })
    .expect(201);

  expect(state.organizationRegistration.body.estadoVerificacion).toBe(
    'PENDIENTE_DE_VERIFICACION',
  );

  state.organizationLogin = await state
    .api()
    .post('/api/v1/auth/login')
    .send({ correo: state.emails.organization, password: state.password })
    .expect(200);

  state.organizationToken = state.organizationLogin.body.access_token as string;

  state.organizationProfile = await state
    .api()
    .get('/api/v1/organizaciones/me')
    .set(state.authorized(state.organizationToken))
    .expect(200);

  expect(state.organizationProfile.body.razonSocial).toContain(state.runId);

  await state
    .api()
    .patch('/api/v1/organizaciones/me')
    .set(state.authorized(state.organizationToken))
    .send({
      razonSocial: `${state.runId} Organización Editada`,
      nit: `${Date.now()}02`,
    })
    .expect(200);

  state.registrationDocuments = await state
    .api()
    .get('/api/v1/organizaciones/me/documentos')
    .set(state.authorized(state.organizationToken))
    .expect(200);

  state.registrationDocumentsByType = new Map<string, string>(
    state.registrationDocuments.body.map(
      (document: { id: string; tipoDocumentoId: string }) => [
        document.tipoDocumentoId,
        document.id,
      ],
    ),
  );

  state.verificationDocumentIds =
    state.tiposDocumentoRequeridosOrganizacion.map(
      (tipoDocumentoId: string) => {
        const documentId =
          state.registrationDocumentsByType.get(tipoDocumentoId);
        if (!documentId) {
          throw new Error(`Falta documento de tipo ${tipoDocumentoId}.`);
        }
        return documentId;
      },
    );

  state.verificationDocumentId = state.verificationDocumentIds[0];

  await state
    .api()
    .put(`/api/v1/organizaciones/me/documentos/${state.verificationDocumentId}`)
    .set(state.authorized(state.organizationToken))
    .send({
      tipoDocumentoId: state.tiposDocumentoRequeridosOrganizacion[0],
      nombreArchivo: `${state.runId}-registro-legal-reemplazado.pdf`,
    })
    .expect(200);

  await state
    .api()
    .post('/api/v1/organizaciones/me/documentos')
    .set(state.authorized(state.organizationToken))
    .send({
      tipoDocumentoId: state.tipoDocumentoCv.id,
      nombreArchivo: `${state.runId}-org-documento-no-permitido.pdf`,
    })
    .expect(404);

  await state
    .api()
    .put(`/api/v1/organizaciones/me/documentos/${state.verificationDocumentId}`)
    .set(state.authorized(state.organizationToken))
    .send({
      tipoDocumentoId: state.tiposDocumentoRequeridosOrganizacion[1],
      nombreArchivo: `${state.runId}-org-documento-tipo-duplicado.pdf`,
    })
    .expect(409);

  await state
    .api()
    .delete(
      `/api/v1/organizaciones/me/documentos/${state.verificationDocumentId}`,
    )
    .set(state.authorized(state.organizationToken))
    .expect(404);

  state.offerInput = {
    titulo: `${state.runId} Oportunidad Principal`,
    descripcion:
      'Oportunidad usada para probar el flujo completo de postulaciones.',
    tipoOportunidadId: state.tipoOferta.id,
    carreraIds: [state.carrera.id],
    abiertaATodasLasCarreras: false,
    modalidadId: state.modalidad.id,
    ubicacionId: state.ciudad.id,
    vacantes: 1,
    fechaLimite: state.futureDate(35),
    requisitos: [
      {
        tipo: 'HABILIDAD',
        descripcion: 'Manejo de PostgreSQL.',
        habilidadId: state.habilidadExcluyente.id,
        clasificacion: 'EXCLUYENTE',
      },
      {
        tipo: 'CONOCIMIENTO',
        descripcion: 'Conocimientos de pruebas.',
        habilidadId: state.conocimiento.id,
        clasificacion: 'EXCLUYENTE',
      },
    ],
    documentosSolicitados: [
      { tipoDocumentoId: state.tipoDocumentoCv.id, obligatorio: true },
      { tipoDocumentoId: state.tipoDocumentoCarta.id, obligatorio: true },
      { tipoDocumentoId: state.tipoDocumentoAcademico.id, obligatorio: false },
    ],
  };

  await state
    .api()
    .post('/api/v1/organizaciones/me/ofertas')
    .set(state.authorized(state.organizationToken))
    .send(state.offerInput)
    .expect(403);

  state.pendingVerificationRequests = await state
    .api()
    .get('/api/v1/admin/verificaciones?estado=PENDIENTE_DE_VERIFICACION')
    .set(state.authorized(state.adminToken))
    .expect(200);

  state.initialVerification = state.pendingVerificationRequests.body.find(
    (request: {
      id: string;
      organizacion: {
        razonSocial: string;
      };
    }) =>
      request.organizacion.razonSocial ===
      `${state.runId} Organización Editada`,
  );

  if (!state.initialVerification) {
    throw new Error('No se creó la solicitud al registrar la organización.');
  }

  state.verification1Id = state.initialVerification.id as string;

  await state
    .api()
    .post('/api/v1/organizaciones/me/verificacion')
    .set(state.authorized(state.organizationToken))
    .send({ documentoIds: state.verificationDocumentIds })
    .expect(409);

  await state
    .api()
    .get(`/api/v1/admin/verificaciones/${state.verification1Id}`)
    .set(state.authorized(state.adminToken))
    .expect(200);

  await state
    .api()
    .get(
      `/api/v1/admin/verificaciones/${state.verification1Id}/documentos/${state.verificationDocumentId}`,
    )
    .set(state.authorized(state.adminToken))
    .expect(200);

  await state
    .api()
    .patch(`/api/v1/admin/verificaciones/${state.verification1Id}/correcciones`)
    .set(state.authorized(state.adminToken))
    .send({ observaciones: 'Adjuntar un documento actualizado.' })
    .expect(200);

  state.correctionNotifications = await state
    .api()
    .get('/api/v1/notificaciones')
    .set(state.authorized(state.organizationToken))
    .expect(200);

  expect(
    state.correctionNotifications.body.content.some(
      (notification: { mensaje: string }) =>
        notification.mensaje.includes('Adjuntar un documento actualizado.'),
    ),
  ).toBe(true);

  await state
    .api()
    .post('/api/v1/organizaciones/me/verificacion')
    .set(state.authorized(state.organizationToken))
    .send({ documentoIds: [state.verificationDocumentId] })
    .expect(400);

  await state
    .api()
    .post('/api/v1/organizaciones/me/verificacion')
    .set(state.authorized(state.organizationToken))
    .send({
      documentoIds: [
        state.verificationDocumentId,
        state.verificationDocumentId,
      ],
    })
    .expect(400);

  state.verification2 = await state
    .api()
    .post('/api/v1/organizaciones/me/verificacion')
    .set(state.authorized(state.organizationToken))
    .send({ documentoIds: state.verificationDocumentIds })
    .expect(201);

  await state
    .api()
    .put(
      `/api/v1/organizaciones/me/documentos/${state.verificationDocumentIds[2]}`,
    )
    .set(state.authorized(state.organizationToken))
    .send({
      tipoDocumentoId: state.tipoDocumentoCv.id,
      nombreArchivo: `${state.runId}-constancia-mal-clasificada.pdf`,
    })
    .expect(200);

  await state
    .api()
    .patch(
      `/api/v1/admin/verificaciones/${state.verification2.body.id}/aprobacion`,
    )
    .set(state.authorized(state.adminToken))
    .expect(409);

  await state
    .api()
    .put(
      `/api/v1/organizaciones/me/documentos/${state.verificationDocumentIds[2]}`,
    )
    .set(state.authorized(state.organizationToken))
    .send({
      tipoDocumentoId: state.tiposDocumentoRequeridosOrganizacion[2],
      nombreArchivo: `${state.runId}-constancia-nit-corregida.pdf`,
    })
    .expect(200);

  state.approvalResult = await state
    .api()
    .patch(
      `/api/v1/admin/verificaciones/${state.verification2.body.id}/aprobacion`,
    )
    .set(state.authorized(state.adminToken))
    .expect(200);

  expect(state.approvalResult.body.estado).toBe('VERIFICADA');

  expect(state.approvalResult.body.observaciones).toBeNull();

  state.updatedOrganizationContacts = await state
    .api()
    .patch('/api/v1/organizaciones/me')
    .set(state.authorized(state.organizationToken))
    .send({
      correoInstitucional: `${state.runId}-contacto@example.invalid`,
      telefono: '22450001',
      ciudadId: state.ciudad.id,
      representante: 'Representante actualizado',
    })
    .expect(200);

  expect(state.updatedOrganizationContacts.body.estadoVerificacion).toBe(
    'VERIFICADA',
  );

  expect(state.updatedOrganizationContacts.body.telefono).toBe('22450001');

  await state
    .api()
    .patch('/api/v1/organizaciones/me')
    .set(state.authorized(state.organizationToken))
    .send({ correoInstitucional: 'no-es-un-correo' })
    .expect(400);

  await state
    .api()
    .put(
      `/api/v1/organizaciones/me/documentos/${state.verificationDocumentIds[0]}`,
    )
    .set(state.authorized(state.organizationToken))
    .send({
      tipoDocumentoId: state.tiposDocumentoRequeridosOrganizacion[0],
      nombreArchivo: `${state.runId}-registro-legal-tardio.pdf`,
    })
    .expect(409);

  await state
    .api()
    .patch('/api/v1/organizaciones/me')
    .set(state.authorized(state.organizationToken))
    .send({
      nit: `${Date.now()}03`,
      telefono: '22450002',
    })
    .expect(409);

  state.organizationAfterRejectedUpdate = await state
    .api()
    .get('/api/v1/organizaciones/me')
    .set(state.authorized(state.organizationToken))
    .expect(200);

  expect(state.organizationAfterRejectedUpdate.body.nit).toBe(
    state.updatedOrganizationContacts.body.nit,
  );

  expect(state.organizationAfterRejectedUpdate.body.telefono).toBe('22450001');

  await state
    .api()
    .get(`/api/v1/candidatos/${state.candidateId}`)
    .set(state.authorized(state.organizationToken))
    .expect(200);

  await state
    .api()
    .get('/api/v1/candidatos/no-es-uuid')
    .set(state.authorized(state.organizationToken))
    .expect(400);

  await state
    .api()
    .get(
      `/api/v1/candidatos/${state.candidateId}/documentos/${state.candidateCv.body.id}`,
    )
    .set(state.authorized(state.organizationToken))
    .expect(200);

  await state
    .api()
    .post('/api/v1/auth/registro/organizacion')
    .send({
      correo: state.emails.organization2,
      password: state.password,
      razonSocial: `${state.runId} Organización Rechazada`,
      tipoOrganizacionId: state.tipoOrganizacion.id,
      rubroId: state.rubro.id,
      nit: `${Date.now()}02`,
      correoInstitucional: state.emails.organization2,
      telefono: '22456780',
      ciudadId: state.ciudad.id,
      representante: 'Representante Alterno',
      documentos: state.documentosOrganizacion('rechazado'),
    })
    .expect(201);

  state.organization2Login = await state
    .api()
    .post('/api/v1/auth/login')
    .send({ correo: state.emails.organization2, password: state.password })
    .expect(200);

  state.organization2Token = state.organization2Login.body
    .access_token as string;

  state.organization2Documents = await state
    .api()
    .get('/api/v1/organizaciones/me/documentos')
    .set(state.authorized(state.organization2Token))
    .expect(200);

  state.organization2PendingRequests = await state
    .api()
    .get('/api/v1/admin/verificaciones?estado=PENDIENTE_DE_VERIFICACION')
    .set(state.authorized(state.adminToken))
    .expect(200);

  state.verificationToReject = state.organization2PendingRequests.body.find(
    (request: {
      id: string;
      organizacion: {
        razonSocial: string;
      };
    }) =>
      request.organizacion.razonSocial ===
      `${state.runId} Organización Rechazada`,
  );

  if (!state.verificationToReject) {
    throw new Error(
      'No se creó la solicitud al registrar la segunda organización.',
    );
  }

  state.rejectionResult = await state
    .api()
    .patch(
      `/api/v1/admin/verificaciones/${state.verificationToReject.id}/rechazo`,
    )
    .set(state.authorized(state.adminToken))
    .send({ observaciones: 'No se pudo validar la documentación.' })
    .expect(200);

  expect(state.rejectionResult.body.estado).toBe('RECHAZADA');

  await state
    .api()
    .get('/api/v1/organizaciones/me')
    .set(state.authorized(state.organization2Token))
    .expect(403);

  state.organization2Relogin = await state
    .api()
    .post('/api/v1/auth/login')
    .send({ correo: state.emails.organization2, password: state.password })
    .expect(403);

  expect(state.organization2Relogin.body.message).toContain(
    'No se pudo validar la documentación.',
  );

  await state
    .api()
    .post('/api/v1/organizaciones/me/verificacion')
    .set(state.authorized(state.organization2Token))
    .send({
      documentoIds: state.organization2Documents.body.map(
        (document: { id: string }) => document.id,
      ),
    })
    .expect(403);

  await state
    .api()
    .post('/api/v1/organizaciones/me/ofertas')
    .set(state.authorized(state.organizationToken))
    .send({
      ...state.offerInput,
      tipoOportunidadId: '00000000-0000-4000-8000-000000000001',
    })
    .expect(400);

  await state
    .api()
    .post('/api/v1/organizaciones/me/ofertas')
    .set(state.authorized(state.organizationToken))
    .send({
      ...state.offerInput,
      documentosSolicitados: [
        {
          tipoDocumentoId: '00000000-0000-4000-8000-00000000a904',
          obligatorio: true,
        },
      ],
    })
    .expect(400);
}
