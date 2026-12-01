import { expect } from 'vitest';
import type { E2eFlowState } from './e2e-flow-state.js';

export async function ejecutarCatalogosPublicos(
  state: E2eFlowState,
): Promise<void> {
  await state.api().get('/api/v1/candidatos/me').expect(401);

  state.universidad = await state.crearCatalogo('universidades', 'Universidad');

  state.carrera = await state.crearCatalogo(
    'carreras',
    'Ingeniería de Sistemas',
  );

  state.ciudad = await state.crearCatalogo('ciudades', 'Sucre');

  state.tipoOferta = await state.crearCatalogo('tipos-oportunidad', 'Pasantía');

  state.modalidad = await state.crearCatalogo('modalidades', 'Híbrida');

  state.modalidadAlternativa = await state.crearCatalogo(
    'modalidades',
    'Presencial',
  );

  state.tipoDocumentoCv = {
    id: '00000000-0000-4000-8000-00000000a901',
  };

  state.tipoDocumentoCarta = {
    id: '00000000-0000-4000-8000-00000000a902',
  };

  state.tipoDocumentoAcademico = {
    id: '00000000-0000-4000-8000-00000000a903',
  };

  state.tipoOrganizacion = await state.crearCatalogo(
    'tipos-organizacion',
    'Empresa',
  );

  state.rubro = await state.crearCatalogo('rubros', 'Tecnología');

  state.habilidad = await state.crearCatalogo('habilidades', 'TypeScript', {
    tipoHabilidad: 'HABILIDAD',
  });

  state.habilidadExcluyente = await state.crearCatalogo(
    'habilidades',
    'PostgreSQL',
    { tipoHabilidad: 'HABILIDAD' },
  );

  state.conocimiento = await state.crearCatalogo(
    'habilidades',
    'Pruebas automatizadas',
    { tipoHabilidad: 'CONOCIMIENTO' },
  );

  state.publicCatalog = await state
    .api()
    .get(`/api/v1/catalogos/habilidades?q=${encodeURIComponent(state.runId)}`)
    .expect(200);

  expect(state.publicCatalog.body.content).toHaveLength(3);

  state.publicSkills = await state
    .api()
    .get('/api/v1/catalogos/habilidades?page=1&size=100')
    .expect(200);

  expect(
    state.publicSkills.body.content.some(
      (item: { id: string }) => item.id === state.habilidad.id,
    ),
  ).toBe(true);

  await state.api().get('/api/v1/catalogos/tipo-inexistente').expect(400);

  await state
    .api()
    .post('/api/v1/auth/registro/candidato')
    .send({
      correo: state.emails.candidate,
      password: state.password,
      nombres: 'Candidata',
      apellidos: 'Principal',
    })
    .expect(201);
}

export async function ejecutarAdministracionCatalogos(
  state: E2eFlowState,
): Promise<void> {
  state.freeSkills = await state
    .api()
    .get('/api/v1/admin/habilidades-libres')
    .set(state.authorized(state.adminToken))
    .expect(200);

  state.freeSkill = state.freeSkills.body.find(
    (item: { nombre: string }) => item.nombre === `${state.runId} libre`,
  );

  expect(state.freeSkill).toBeDefined();

  state.catalogNames.push(`${state.runId} libre`);

  state.incorporatedSkill = await state
    .api()
    .post(
      `/api/v1/admin/habilidades-libres/${state.freeSkill.id}/incorporacion`,
    )
    .set(state.authorized(state.adminToken))
    .send({ tipo: 'CONOCIMIENTO' })
    .expect(201);

  expect(state.incorporatedSkill.body.tipoHabilidad).toBe('CONOCIMIENTO');

  await state
    .api()
    .get('/api/v1/admin/catalogos/habilidades')
    .set(state.authorized(state.adminToken))
    .expect(200);

  state.catalogToManage = await state.crearCatalogo(
    'departamentos',
    'Departamento temporal',
  );

  state.catalogToConflictWith = await state.crearCatalogo(
    'departamentos',
    'Departamento alternativo',
  );

  await state
    .api()
    .post('/api/v1/admin/catalogos/departamentos')
    .set(state.authorized(state.adminToken))
    .send({ nombre: state.catalogToManage.nombre })
    .expect(409);

  await state
    .api()
    .patch(`/api/v1/admin/catalogos/departamentos/${state.catalogToManage.id}`)
    .set(state.authorized(state.adminToken))
    .send({ nombre: state.catalogToConflictWith.nombre })
    .expect(409);

  await state
    .api()
    .get(`/api/v1/admin/catalogos/departamentos/${state.catalogToManage.id}`)
    .set(state.authorized(state.adminToken))
    .expect(200);

  await state
    .api()
    .patch(`/api/v1/admin/catalogos/departamentos/${state.catalogToManage.id}`)
    .set(state.authorized(state.adminToken))
    .send({ descripcion: 'Actualizado.' })
    .expect(200);

  await state
    .api()
    .patch(
      `/api/v1/admin/catalogos/departamentos/${state.catalogToManage.id}/desactivacion`,
    )
    .set(state.authorized(state.adminToken))
    .expect(200);

  state.inactivePublicCatalog = await state
    .api()
    .get('/api/v1/catalogos/departamentos')
    .expect(200);

  expect(
    state.inactivePublicCatalog.body.content.some(
      (item: { id: string }) => item.id === state.catalogToManage.id,
    ),
  ).toBe(false);

  state.inactiveAdminCatalog = await state
    .api()
    .get('/api/v1/admin/catalogos/departamentos')
    .set(state.authorized(state.adminToken))
    .expect(200);

  expect(
    state.inactiveAdminCatalog.body.some(
      (item: { id: string; activo: boolean }) =>
        item.id === state.catalogToManage.id && !item.activo,
    ),
  ).toBe(true);

  await state
    .api()
    .patch(
      `/api/v1/admin/catalogos/departamentos/${state.catalogToManage.id}/reactivacion`,
    )
    .set(state.authorized(state.adminToken))
    .expect(200);

  state.reactivatedPublicCatalog = await state
    .api()
    .get('/api/v1/catalogos/departamentos')
    .expect(200);

  expect(
    state.reactivatedPublicCatalog.body.content.some(
      (item: { id: string }) => item.id === state.catalogToManage.id,
    ),
  ).toBe(true);
}
