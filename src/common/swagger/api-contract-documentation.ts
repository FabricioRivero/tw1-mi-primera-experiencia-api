import type {
  OpenAPIObject,
  OperationObject,
  ResponseObject,
  SchemaObject,
} from '@nestjs/swagger';
import { API_RESPONSE_SCHEMAS } from './api-response-schemas.js';

type HttpMethod =
  | 'get'
  | 'post'
  | 'put'
  | 'patch'
  | 'delete'
  | 'options'
  | 'head'
  | 'trace'
  | 'query';

type RoleAccess = {
  administrator: string;
  candidate: string;
  organization: string;
  authentication: 'public' | 'required';
};

const METHODS: HttpMethod[] = [
  'get',
  'post',
  'put',
  'patch',
  'delete',
  'options',
  'head',
  'trace',
  'query',
];

const API_STATE_TONES: Record<string, 'info' | 'warning' | 'danger'> = {
  ACTIVA: 'info',
  SUSPENDIDA: 'danger',
  SIN_RESPONDER: 'warning',
  NINGUNA: 'info',
  TIENE: 'info',
  PENDIENTE: 'warning',
  PENDIENTE_DE_VERIFICACION: 'warning',
  REQUIERE_CORRECCIONES: 'warning',
  VERIFICADA: 'info',
  RECHAZADA: 'danger',
  ABIERTA: 'info',
  PAUSADA: 'warning',
  CERRADA: 'danger',
  ENVIADA: 'info',
  EN_REVISION: 'warning',
  PRESELECCIONADA: 'info',
  EN_ENTREVISTA: 'info',
  SELECCIONADA: 'info',
  NO_SELECCIONADA: 'danger',
  RECHAZO_LA_OFERTA: 'danger',
  ACEPTADA: 'info',
  RETIRADA: 'danger',
  VENCIDA: 'danger',
  EN_INVESTIGACION: 'warning',
  RESUELTA: 'info',
  DESESTIMADA: 'danger',
};

function formatDescription(description: string): string {
  const markdownCode: string[] = [];
  const protectedDescription = description.replace(/`[^`]*`/g, (code) => {
    const placeholder = `@@API_DOC_CODE_${markdownCode.length}@@`;
    markdownCode.push(code);
    return placeholder;
  });
  const endpointsFormatted = protectedDescription.replace(
    /\b(GET|POST|PUT|PATCH|DELETE)\s+(\/api\/v1(?:\/[A-Za-z0-9_{}.-]+)*)/g,
    '<code class="api-doc-endpoint">$1 $2</code>',
  );
  const statePattern = new RegExp(
    `\\b(${Object.keys(API_STATE_TONES).join('|')})\\b`,
    'g',
  );
  const statesFormatted = endpointsFormatted.replace(
    statePattern,
    (state) =>
      `<code class="api-doc-state api-doc-state--${API_STATE_TONES[state]}">${state}</code>`,
  );

  return statesFormatted.replace(
    /@@API_DOC_CODE_(\d+)@@/g,
    (_, index: string) => markdownCode[Number(index)],
  );
}

const ERROR_RESPONSE_SCHEMA: SchemaObject = {
  type: 'object',
  properties: {
    statusCode: { type: 'integer' },
    message: {
      oneOf: [
        { type: 'string' },
        { type: 'array', items: { type: 'string' } },
        { type: 'object', additionalProperties: true },
      ],
    },
    error: { type: 'string' },
  },
  required: ['statusCode', 'message'],
};

const POSTULATION_ERROR_SCHEMA: SchemaObject = {
  type: 'object',
  properties: {
    error: {
      type: 'string',
      enum: ['PERFIL_INCOMPLETO', 'REQUISITO_EXCLUYENTE_INCUMPLIDO'],
    },
    mensaje: { type: 'string' },
    detalles: {
      oneOf: [
        { type: 'array', items: { type: 'string' } },
        {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              descripcion: { type: 'string' },
              requisitoId: { type: 'string', format: 'uuid', nullable: true },
            },
            required: ['descripcion', 'requisitoId'],
          },
        },
      ],
    },
  },
  required: ['error', 'mensaje', 'detalles'],
};

const PUBLIC_ACCESS: RoleAccess = {
  administrator: 'Con acceso; no requiere iniciar sesión.',
  candidate: 'Con acceso; no requiere iniciar sesión.',
  organization: 'Con acceso; no requiere iniciar sesión.',
  authentication: 'public',
};

const AUTHENTICATED_ACCESS: RoleAccess = {
  administrator: 'Con acceso con sesión activa.',
  candidate: 'Con acceso con sesión activa.',
  organization: 'Con acceso con sesión activa.',
  authentication: 'required',
};

const CANDIDATE_ACCESS: RoleAccess = {
  administrator: 'Sin acceso.',
  candidate: 'Con acceso con sesión activa de candidato.',
  organization: 'Sin acceso.',
  authentication: 'required',
};

const ORGANIZATION_ACCESS: RoleAccess = {
  administrator: 'Sin acceso.',
  candidate: 'Sin acceso.',
  organization:
    'Con acceso con sesión activa de organización; algunas operaciones requieren verificación.',
  authentication: 'required',
};

const VERIFIED_ORGANIZATION_ACCESS: RoleAccess = {
  administrator: 'Sin acceso.',
  candidate: 'Sin acceso.',
  organization: 'Con acceso solo si la organización está verificada.',
  authentication: 'required',
};

const ADMIN_ACCESS: RoleAccess = {
  administrator: 'Con acceso con sesión activa de administrador.',
  candidate: 'Sin acceso.',
  organization: 'Sin acceso.',
  authentication: 'required',
};

const CANDIDATE_ORGANIZATION_ACCESS: RoleAccess = {
  administrator: 'Sin acceso.',
  candidate: 'Con acceso si es dueño de la postulación.',
  organization: 'Con acceso si es dueña de la oferta.',
  authentication: 'required',
};

const OWNERS_ACCESS: RoleAccess = {
  administrator: 'Sin acceso.',
  candidate: 'Con acceso si es dueño de la postulación.',
  organization: 'Con acceso si es dueña de la oferta.',
  authentication: 'required',
};

function routeAccess(method: HttpMethod, path: string): RoleAccess {
  if (path === '/api/v1' || path === '/api/v1/') return PUBLIC_ACCESS;
  if (path.startsWith('/api/v1/admin/')) return ADMIN_ACCESS;

  if (
    path === '/api/v1/auth/registro/candidato' ||
    path === '/api/v1/auth/registro/organizacion' ||
    path === '/api/v1/auth/login' ||
    path.startsWith('/api/v1/catalogos/')
  ) {
    return PUBLIC_ACCESS;
  }
  if (path === '/api/v1/auth/me' || path === '/api/v1/auth/logout') {
    return AUTHENTICATED_ACCESS;
  }

  if (path.startsWith('/api/v1/candidatos/me/')) return CANDIDATE_ACCESS;
  if (path === '/api/v1/candidatos/me') return CANDIDATE_ACCESS;
  if (path.startsWith('/api/v1/organizaciones/me/invitaciones/')) {
    return VERIFIED_ORGANIZATION_ACCESS;
  }
  if (path === '/api/v1/organizaciones/me/invitaciones') {
    return VERIFIED_ORGANIZATION_ACCESS;
  }
  if (path.startsWith('/api/v1/organizaciones/me/')) {
    return ORGANIZATION_ACCESS;
  }
  if (path === '/api/v1/organizaciones/me') return ORGANIZATION_ACCESS;

  if (path === '/api/v1/ofertas' && method === 'get') return PUBLIC_ACCESS;
  if (path === '/api/v1/ofertas/{id}' && method === 'get') {
    return PUBLIC_ACCESS;
  }
  if (path === '/api/v1/ofertas/{id}') return ORGANIZATION_ACCESS;
  if (path === '/api/v1/ofertas/{id}/denuncias' && method === 'post') {
    return AUTHENTICATED_ACCESS;
  }
  if (path === '/api/v1/ofertas/{ofertaId}/postulaciones') {
    return method === 'get' ? ORGANIZATION_ACCESS : CANDIDATE_ACCESS;
  }
  if (
    path === '/api/v1/ofertas/{ofertaId}/postulaciones/validacion' &&
    method === 'post'
  ) {
    return CANDIDATE_ACCESS;
  }
  if (path.startsWith('/api/v1/ofertas/{id}/')) return ORGANIZATION_ACCESS;

  if (path === '/api/v1/candidatos' && method === 'get') {
    return VERIFIED_ORGANIZATION_ACCESS;
  }
  if (/^\/api\/v1\/candidatos\/\{[^}]+\}$/.test(path) && method === 'get') {
    return VERIFIED_ORGANIZATION_ACCESS;
  }
  if (
    /^\/api\/v1\/candidatos\/\{[^}]+\}\/documentos\/\{[^}]+\}$/.test(path) &&
    method === 'get'
  ) {
    return VERIFIED_ORGANIZATION_ACCESS;
  }
  if (
    /^\/api\/v1\/candidatos\/\{[^}]+\}\/invitaciones$/.test(path) &&
    method === 'post'
  ) {
    return VERIFIED_ORGANIZATION_ACCESS;
  }
  if (
    /^\/api\/v1\/candidatos\/\{[^}]+\}\/denuncias$/.test(path) &&
    method === 'post'
  ) {
    return VERIFIED_ORGANIZATION_ACCESS;
  }

  if (path === '/api/v1/postulaciones/me') return CANDIDATE_ACCESS;
  if (path === '/api/v1/postulaciones/{id}/estado') {
    return ORGANIZATION_ACCESS;
  }
  if (path === '/api/v1/postulaciones/{id}/aceptacion') {
    return CANDIDATE_ACCESS;
  }
  if (path === '/api/v1/postulaciones/{id}/rechazo-oportunidad') {
    return CANDIDATE_ACCESS;
  }
  if (path === '/api/v1/postulaciones/{id}/documentos/{docId}') {
    return OWNERS_ACCESS;
  }
  if (path === '/api/v1/postulaciones/{id}') {
    return method === 'get' ? CANDIDATE_ORGANIZATION_ACCESS : CANDIDATE_ACCESS;
  }
  if (path === '/api/v1/postulaciones/{id}/entrevistas' && method === 'post') {
    return ORGANIZATION_ACCESS;
  }

  if (path === '/api/v1/entrevistas') return CANDIDATE_ORGANIZATION_ACCESS;
  if (path === '/api/v1/entrevistas/{id}') {
    return method === 'get'
      ? CANDIDATE_ORGANIZATION_ACCESS
      : ORGANIZATION_ACCESS;
  }

  if (path === '/api/v1/invitaciones/me') return CANDIDATE_ACCESS;
  if (path === '/api/v1/invitaciones/{id}/rechazo') {
    return CANDIDATE_ACCESS;
  }
  if (path === '/api/v1/notificaciones') return AUTHENTICATED_ACCESS;

  throw new Error(
    `Falta documentar el acceso por rol de ${method.toUpperCase()} ${path}.`,
  );
}

function successStatus(method: HttpMethod, path: string): string {
  if (
    (method === 'post' && path === '/api/v1/auth/login') ||
    (method === 'post' &&
      path === '/api/v1/ofertas/{ofertaId}/postulaciones/validacion')
  ) {
    return '200';
  }
  if (method === 'post' && path === '/api/v1/auth/logout') return '204';
  if (method === 'post') return '201';
  return '200';
}

function successDescription(
  method: HttpMethod,
  path: string,
  status: string,
): string {
  if (status === '204') return 'Operación completada; no devuelve cuerpo.';
  if (path === '/api/v1') {
    return 'Respuesta de texto: Hello World!.';
  }
  if (method === 'post' && path === '/api/v1/auth/login') {
    return 'JSON con access_token, tipo y duración del token, e información pública del usuario.';
  }
  if (method === 'delete' && path === '/api/v1/postulaciones/{id}') {
    return 'JSON con el mensaje de retiro; la postulación se conserva con estado RETIRADA en el historial.';
  }
  if (
    method === 'post' &&
    path === '/api/v1/ofertas/{ofertaId}/postulaciones/validacion'
  ) {
    return 'JSON con cumple, incumple y faltaCompletar.';
  }
  if (isPaginatedList(path, method)) {
    return 'JSON paginado con content, page, size, totalElements y totalPages.';
  }
  if (isArrayList(path, method)) {
    return 'Arreglo JSON con los elementos encontrados; puede estar vacío.';
  }
  if (method === 'get') {
    return 'JSON con los datos del recurso solicitado.';
  }
  if (method === 'delete') {
    return 'JSON con el resultado de la eliminación.';
  }
  if (method === 'post') {
    return 'JSON con los datos del recurso creado.';
  }
  return 'JSON con los datos del recurso actualizado o del resultado de la operación.';
}

function isPaginatedList(path: string, method: HttpMethod): boolean {
  if (method !== 'get') return false;
  return [
    '/api/v1/catalogos/{tipo}',
    '/api/v1/ofertas',
    '/api/v1/candidatos',
    '/api/v1/postulaciones/me',
    '/api/v1/notificaciones',
    '/api/v1/invitaciones/me',
    '/api/v1/organizaciones/me/invitaciones',
    '/api/v1/entrevistas',
    '/api/v1/ofertas/{ofertaId}/postulaciones',
    '/api/v1/admin/denuncias-ofertas',
    '/api/v1/admin/denuncias-candidatos',
    '/api/v1/admin/usuarios/candidatos',
    '/api/v1/admin/usuarios/organizaciones',
  ].includes(path);
}

function isArrayList(path: string, method: HttpMethod): boolean {
  if (method !== 'get') return false;
  return [
    '/api/v1/organizaciones/me/ofertas',
    '/api/v1/organizaciones/me/documentos',
    '/api/v1/candidatos/me/documentos',
    '/api/v1/candidatos/me/experiencia',
    '/api/v1/candidatos/me/proyectos',
    '/api/v1/candidatos/me/voluntariado',
    '/api/v1/ofertas/{id}/versiones',
    '/api/v1/admin/verificaciones',
    '/api/v1/admin/administradores',
    '/api/v1/admin/catalogos/{tipo}',
    '/api/v1/admin/habilidades-libres',
  ].includes(path);
}

function mayReturnConflict(method: HttpMethod, path: string): boolean {
  const key = `${method.toUpperCase()} ${path}`;
  return new Set([
    'POST /api/v1/auth/registro/candidato',
    'POST /api/v1/auth/registro/organizacion',
    'POST /api/v1/admin/administradores',
    'POST /api/v1/admin/catalogos/{tipo}',
    'POST /api/v1/admin/habilidades-libres/{id}/incorporacion',
    'POST /api/v1/organizaciones/me/ofertas',
    'POST /api/v1/organizaciones/me/verificacion',
    'POST /api/v1/candidatos/me/habilidades',
    'POST /api/v1/candidatos/me/experiencia',
    'POST /api/v1/candidatos/me/proyectos',
    'POST /api/v1/candidatos/me/voluntariado',
    'POST /api/v1/candidatos/me/documentos',
    'POST /api/v1/candidatos/{id}/invitaciones',
    'POST /api/v1/ofertas/{ofertaId}/postulaciones',
    'POST /api/v1/postulaciones/{id}/entrevistas',
    'PATCH /api/v1/entrevistas/{id}',
    'PATCH /api/v1/admin/ofertas/{id}/suspension',
    'PATCH /api/v1/admin/ofertas/{id}/retiro',
    'PATCH /api/v1/admin/ofertas/{id}/reactivacion',
    'PATCH /api/v1/admin/denuncias-ofertas/{id}/desestimacion',
    'PATCH /api/v1/admin/denuncias-candidatos/{id}/aprobacion',
    'PATCH /api/v1/admin/denuncias-candidatos/{id}/rechazo',
    'PATCH /api/v1/admin/verificaciones/{id}/aprobacion',
    'PATCH /api/v1/admin/verificaciones/{id}/correcciones',
    'PATCH /api/v1/admin/verificaciones/{id}/rechazo',
    'PATCH /api/v1/admin/catalogos/{tipo}/{id}/reactivacion',
    'PATCH /api/v1/admin/catalogos/{tipo}/{id}/desactivacion',
    'PATCH /api/v1/admin/catalogos/{tipo}/{id}',
    'PATCH /api/v1/ofertas/{id}',
    'PATCH /api/v1/ofertas/{id}/pausa',
    'PATCH /api/v1/ofertas/{id}/reactivacion',
    'PATCH /api/v1/ofertas/{id}/cierre',
    'PATCH /api/v1/ofertas/{id}/plazo',
    'PATCH /api/v1/candidatos/me/experiencia',
    'PATCH /api/v1/candidatos/me/proyectos',
    'PATCH /api/v1/candidatos/me/voluntariado',
    'PUT /api/v1/candidatos/me/documentos/{docId}',
    'PATCH /api/v1/organizaciones/me',
    'PUT /api/v1/organizaciones/me/documentos/{docId}',
    'PATCH /api/v1/postulaciones/{id}/estado',
    'PATCH /api/v1/postulaciones/{id}/aceptacion',
    'PATCH /api/v1/postulaciones/{id}/rechazo-oportunidad',
    'PATCH /api/v1/invitaciones/{id}/rechazo',
    'DELETE /api/v1/postulaciones/{id}',
    'DELETE /api/v1/organizaciones/me/invitaciones/{id}',
  ]).has(key);
}

function documentRequestBody(operation: OperationObject, path: string): void {
  const requestBody = operation.requestBody;
  if (!requestBody || '$ref' in requestBody) return;
  requestBody.required = true;
  if (path === '/api/v1/candidatos/me' && operation.requestBody) {
    requestBody.description =
      'Envía solo los campos del perfil que quieres actualizar; todos son opcionales y se conservan los omitidos.';
  }
  if (path === '/api/v1/organizaciones/me' && operation.requestBody) {
    requestBody.description =
      'Envía solo los campos que quieres actualizar; todos son opcionales y se conservan los omitidos.';
  }
}

function response(
  description: string,
  current?: ResponseObject,
): ResponseObject {
  return {
    ...current,
    description: current?.description
      ? `${current.description}\n\n${description}`
      : description,
  };
}

function addResponse(
  operation: OperationObject,
  status: string,
  description: string,
  schema: SchemaObject = ERROR_RESPONSE_SCHEMA,
): void {
  const existing = operation.responses[status];
  const current =
    existing && !('$ref' in existing) ? existing : { description };
  const currentJson = current.content?.['application/json'];
  operation.responses[status] = {
    ...current,
    description: current.description ?? description,
    content: {
      ...current.content,
      'application/json': {
        ...currentJson,
        schema: currentJson?.schema ?? schema,
      },
    },
  };
}

function documentParameters(operation: OperationObject): void {
  for (const parameter of operation.parameters ?? []) {
    if ('$ref' in parameter) continue;
    const schema =
      parameter.schema && !('$ref' in parameter.schema) ? parameter.schema : {};
    if (
      parameter.in === 'query' &&
      (parameter.name === 'page' || parameter.name === 'size')
    ) {
      parameter.schema = {
        ...schema,
        type: 'integer',
        minimum: 1,
        ...(parameter.name === 'size' ? { maximum: 100 } : {}),
        default: parameter.name === 'page' ? 1 : 20,
      };
    }
    if (parameter.in === 'path') {
      if (!parameter.description) {
        parameter.description = `ID ${parameter.name} del recurso indicado por esta ruta.`;
      }
      if (
        [
          'id',
          'ofertaId',
          'docId',
          'itemId',
          'candidatoId',
          'habilidadId',
        ].includes(parameter.name) &&
        !pathIsFreeSkill(parameter)
      ) {
        const pathSchema =
          parameter.schema && !('$ref' in parameter.schema)
            ? parameter.schema
            : {};
        parameter.schema = { ...pathSchema, type: 'string', format: 'uuid' };
      }
    }
  }
}

function pathIsFreeSkill(parameter: {
  name: string;
  description?: string;
}): boolean {
  return (
    parameter.name === 'id' &&
    (parameter.description?.includes('habilidad libre') ?? false)
  );
}

export function applyApiContractDocumentation(document: OpenAPIObject): void {
  for (const [path, pathItem] of Object.entries(document.paths)) {
    for (const method of METHODS) {
      const operation = pathItem[method];
      if (!operation) continue;

      const access = routeAccess(method, path);
      const accessDescription = [
        '### Acceso por rol',
        `- Administrador: ${access.administrator}`,
        `- Candidato: ${access.candidate}`,
        `- Organizaciones: ${access.organization}`,
        access.authentication === 'required'
          ? 'Se requiere enviar `Authorization: Bearer <token>` de una cuenta activa.'
          : 'Endpoint público; no requiere token.',
      ].join('\n');
      operation.description = formatDescription(
        [operation.description, accessDescription].filter(Boolean).join('\n\n'),
      );

      const success = successStatus(method, path);
      const successText = successDescription(method, path, success);
      const endpoint = `${method.toUpperCase()} ${path}`;
      const responseSchema = API_RESPONSE_SCHEMAS[endpoint];
      if (!responseSchema) {
        throw new Error(
          `Falta el esquema de respuesta exitosa de ${endpoint}.`,
        );
      }
      const existingSuccess = operation.responses[success];
      const successResponse = response(
        `Respuesta exitosa: ${successText}`,
        existingSuccess && !('$ref' in existingSuccess)
          ? existingSuccess
          : undefined,
      );
      if (success !== '204') {
        const contentType =
          path === '/api/v1' ? 'text/plain' : 'application/json';
        successResponse.content = {
          ...successResponse.content,
          [contentType]: {
            ...successResponse.content?.[contentType],
            schema: responseSchema,
          },
        };
      }
      operation.responses[success] = successResponse;

      if (access.authentication === 'required') {
        addResponse(
          operation,
          '401',
          'Falta un Bearer token válido, expiró o fue revocado.',
        );
        addResponse(
          operation,
          '403',
          'La cuenta está suspendida o el rol, estado de verificación o propiedad del recurso no permite la operación.',
        );
      }

      documentParameters(operation);
      documentRequestBody(operation, path);
      const hasInput =
        operation.requestBody !== undefined ||
        (operation.parameters ?? []).some(
          (parameter) => !('$ref' in parameter),
        );
      if (hasInput) {
        addResponse(
          operation,
          '400',
          'El cuerpo, parámetro o filtro no cumple el formato o las reglas de validación.',
        );
      }
      if (path.includes('{') && path !== '/api/v1/catalogos/{tipo}') {
        addResponse(
          operation,
          '404',
          'El recurso indicado por el ID no existe o no está disponible para esta operación.',
        );
      }
      if (mayReturnConflict(method, path)) {
        addResponse(
          operation,
          '409',
          'El estado actual o una regla del negocio impide completar la operación.',
        );
      }
      if (
        method === 'post' &&
        path === '/api/v1/ofertas/{ofertaId}/postulaciones'
      ) {
        addResponse(
          operation,
          '422',
          'El perfil del candidato está incompleto o no cumple requisitos excluyentes.',
          POSTULATION_ERROR_SCHEMA,
        );
      }
      if (method === 'post' && path === '/api/v1/auth/login') {
        addResponse(
          operation,
          '429',
          'Se alcanzó el límite de cinco intentos fallidos dentro de 15 minutos.',
        );
      }
      addResponse(
        operation,
        '500',
        'Error interno inesperado al procesar la solicitud.',
      );

      for (const [status, errorResponse] of Object.entries(
        operation.responses,
      )) {
        if (
          !errorResponse ||
          !/^[45]/.test(status) ||
          '$ref' in errorResponse
        ) {
          continue;
        }
        const errorSchema =
          status === '422' &&
          method === 'post' &&
          path === '/api/v1/ofertas/{ofertaId}/postulaciones'
            ? POSTULATION_ERROR_SCHEMA
            : ERROR_RESPONSE_SCHEMA;
        const currentJson = errorResponse.content?.['application/json'];
        operation.responses[status] = {
          ...errorResponse,
          description: errorResponse.description ?? `Error HTTP ${status}.`,
          content: {
            ...errorResponse.content,
            'application/json': {
              ...currentJson,
              schema: currentJson?.schema ?? errorSchema,
            },
          },
        };
      }
    }
  }
}
