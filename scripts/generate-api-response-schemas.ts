import { writeFileSync } from 'node:fs';
import path from 'node:path';
import type { SchemaObject } from '@nestjs/swagger';
import * as ts from 'typescript';

const root = process.cwd();
const configPath = ts.findConfigFile(root, ts.sys.fileExists, 'tsconfig.json');
if (!configPath) throw new Error('No se encontró tsconfig.json.');

const config = ts.readConfigFile(configPath, ts.sys.readFile);
if (config.error) {
  throw new Error(
    ts.flattenDiagnosticMessageText(config.error.messageText, '\n'),
  );
}
const parsedConfig = ts.parseJsonConfigFileContent(
  config.config,
  ts.sys,
  path.dirname(configPath),
);
const program = ts.createProgram(parsedConfig.fileNames, parsedConfig.options);
const checker = program.getTypeChecker();

const methodNames = new Set(['Get', 'Post', 'Put', 'Patch', 'Delete']);
const schemas = new Map<string, ts.Type>();

function decorators(node: ts.Node): readonly ts.Decorator[] {
  return ts.canHaveDecorators(node) ? (ts.getDecorators(node) ?? []) : [];
}

function decoratorCall(
  node: ts.Node,
  name: string,
): ts.CallExpression | undefined {
  const decorator = decorators(node).find((candidate) => {
    const expression = candidate.expression;
    const callee = ts.isCallExpression(expression)
      ? expression.expression
      : expression;
    return ts.isIdentifier(callee) && callee.text === name;
  });
  return decorator && ts.isCallExpression(decorator.expression)
    ? decorator.expression
    : undefined;
}

function firstStringArgument(call: ts.CallExpression): string {
  const argument = call.arguments[0];
  return argument && ts.isStringLiteral(argument) ? argument.text : '';
}

function apiPath(controllerPath: string, methodPath: string): string {
  const route = ['api', 'v1', controllerPath, methodPath]
    .filter(Boolean)
    .join('/')
    .replace(/\/+/g, '/');
  return `/${route.replace(/:([A-Za-z0-9_]+)/g, '{$1}')}`;
}

function hasFlag(type: ts.Type, flag: ts.TypeFlags): boolean {
  return (type.flags & flag) !== 0;
}

for (const sourceFile of program.getSourceFiles()) {
  const sourcePath = sourceFile.fileName.replace(/\\/g, '/');
  if (
    !sourcePath.includes('/src/') ||
    !sourceFile.fileName.endsWith('.controller.ts') ||
    sourcePath.includes('/generated/')
  ) {
    continue;
  }

  for (const controller of sourceFile.statements.filter(
    ts.isClassDeclaration,
  )) {
    const controllerDecorator = decoratorCall(controller, 'Controller');
    if (!controllerDecorator) continue;
    const controllerPath = firstStringArgument(controllerDecorator);

    for (const handler of controller.members.filter(ts.isMethodDeclaration)) {
      const routeDecorator = decorators(handler).find((candidate) => {
        const expression = candidate.expression;
        const callee = ts.isCallExpression(expression)
          ? expression.expression
          : expression;
        return ts.isIdentifier(callee) && methodNames.has(callee.text);
      });
      if (!routeDecorator || !ts.isCallExpression(routeDecorator.expression)) {
        continue;
      }

      const call = routeDecorator.expression;
      const method = (call.expression as ts.Identifier).text.toUpperCase();
      const endpoint = `${method} ${apiPath(
        controllerPath,
        firstStringArgument(call),
      )}`;
      const signature = checker.getSignatureFromDeclaration(handler);
      if (!signature) throw new Error(`No se pudo inferir ${endpoint}.`);
      if (schemas.has(endpoint)) {
        throw new Error(`Ruta duplicada al generar esquema: ${endpoint}.`);
      }
      schemas.set(endpoint, checker.getReturnTypeOfSignature(signature));
    }
  }
}

function optional(type: ts.Type): boolean {
  return (
    hasFlag(type, ts.TypeFlags.Undefined) || hasFlag(type, ts.TypeFlags.Void)
  );
}

function schemaFor(
  originalType: ts.Type,
  depth = 0,
  ancestors = new Set<ts.Type>(),
): Record<string, unknown> {
  const awaited = checker.getAwaitedType(originalType);
  const type = awaited ?? originalType;
  const typeName = checker.typeToString(type);

  if (typeName === 'Date') return { type: 'string', format: 'date-time' };
  if (typeName.includes('Decimal')) return { type: 'string' };
  if (
    hasFlag(type, ts.TypeFlags.Any) ||
    hasFlag(type, ts.TypeFlags.Unknown) ||
    hasFlag(type, ts.TypeFlags.NonPrimitive)
  ) {
    return {
      description: 'Valor JSON dinámico devuelto por el servicio.',
    };
  }
  if (hasFlag(type, ts.TypeFlags.StringLike)) return { type: 'string' };
  if (hasFlag(type, ts.TypeFlags.NumberLike)) return { type: 'number' };
  if (hasFlag(type, ts.TypeFlags.BooleanLike)) return { type: 'boolean' };
  if (hasFlag(type, ts.TypeFlags.BigIntLike)) return { type: 'string' };
  if (hasFlag(type, ts.TypeFlags.Null)) {
    return { type: 'string', nullable: true };
  }
  if (
    hasFlag(type, ts.TypeFlags.Undefined) ||
    hasFlag(type, ts.TypeFlags.Void)
  ) {
    return {};
  }

  if (type.isUnion()) {
    const members = type.types.filter(
      (member) =>
        !hasFlag(member, ts.TypeFlags.Undefined) &&
        !hasFlag(member, ts.TypeFlags.Void) &&
        !hasFlag(member, ts.TypeFlags.Null),
    );
    const nullable = type.types.some((member) =>
      hasFlag(member, ts.TypeFlags.Null),
    );
    if (members.length === 1) {
      const schema = schemaFor(members[0], depth, ancestors);
      return nullable ? { ...schema, nullable: true } : schema;
    }
    if (
      members.length > 0 &&
      members.every((member) => hasFlag(member, ts.TypeFlags.StringLiteral))
    ) {
      return {
        type: 'string',
        enum: members.map((member) => (member as ts.StringLiteralType).value),
        ...(nullable ? { nullable: true } : {}),
      };
    }
    if (
      members.length > 0 &&
      members.every((member) => hasFlag(member, ts.TypeFlags.NumberLiteral))
    ) {
      return {
        type: 'number',
        enum: members.map((member) => (member as ts.NumberLiteralType).value),
        ...(nullable ? { nullable: true } : {}),
      };
    }
    return {
      oneOf: members.map((member) => schemaFor(member, depth, ancestors)),
      ...(nullable ? { nullable: true } : {}),
    };
  }

  if (checker.isArrayType(type)) {
    const element = checker.getTypeArguments(type as ts.TypeReference)[0];
    return {
      type: 'array',
      items: element ? schemaFor(element, depth, ancestors) : {},
    };
  }

  if (hasFlag(type, ts.TypeFlags.Object)) {
    if (depth >= 8) {
      return { type: 'object', additionalProperties: true };
    }
    if (ancestors.has(type)) {
      return { type: 'object', additionalProperties: true };
    }

    const nextAncestors = new Set(ancestors);
    nextAncestors.add(type);
    const properties = type.getProperties();
    const stringIndex = checker.getIndexTypeOfType(type, ts.IndexKind.String);
    if (!properties.length) {
      return stringIndex
        ? {
            type: 'object',
            additionalProperties: schemaFor(
              stringIndex,
              depth + 1,
              nextAncestors,
            ),
          }
        : { type: 'object', additionalProperties: true };
    }

    const propertySchemas: Record<string, unknown> = {};
    const required: string[] = [];
    for (const property of properties.sort((left, right) =>
      left.name.localeCompare(right.name),
    )) {
      const declaration =
        property.valueDeclaration ?? property.declarations?.[0];
      if (!declaration) continue;
      const propertyType = checker.getTypeOfSymbolAtLocation(
        property,
        declaration,
      );
      propertySchemas[property.name] = schemaFor(
        propertyType,
        depth + 1,
        nextAncestors,
      );
      if (
        !(property.flags & ts.SymbolFlags.Optional) &&
        !optional(propertyType)
      ) {
        required.push(property.name);
      }
    }

    return {
      type: 'object',
      properties: propertySchemas,
      ...(required.length ? { required } : {}),
      ...(stringIndex
        ? {
            additionalProperties: schemaFor(
              stringIndex,
              depth + 1,
              nextAncestors,
            ),
          }
        : {}),
    };
  }

  return {};
}

const text: SchemaObject = { type: 'string' };
const uuid: SchemaObject = { type: 'string', format: 'uuid' };
const dateTime: SchemaObject = { type: 'string', format: 'date-time' };
const integer: SchemaObject = { type: 'integer' };
const boolean: SchemaObject = { type: 'boolean' };
const jsonValue: SchemaObject = {
  description: 'Valor JSON dinámico devuelto por el servicio.',
};

function nullable(schema: SchemaObject): SchemaObject {
  return { ...schema, nullable: true };
}

function objectSchema(properties: Record<string, SchemaObject>): SchemaObject {
  return {
    type: 'object',
    properties,
    required: Object.keys(properties),
  };
}

function arraySchema(items: SchemaObject): SchemaObject {
  return { type: 'array', items };
}

function paginatedSchema(items: SchemaObject): SchemaObject {
  return objectSchema({
    content: arraySchema(items),
    page: integer,
    size: integer,
    totalElements: integer,
    totalPages: integer,
  });
}

const candidateFields = {
  id: uuid,
  usuarioId: integer,
  nombres: text,
  apellidos: text,
  telefono: nullable(text),
  universidadId: nullable(uuid),
  carreraId: nullable(uuid),
  estadoAcademico: nullable(text),
  periodoTipo: nullable(text),
  periodoNumero: nullable(integer),
  anioEgreso: nullable(integer),
  anioTitulacion: nullable(integer),
  ciudadId: nullable(uuid),
  habilidadIds: arraySchema(uuid),
  otrasHabilidades: nullable(text),
  experienciaEstado: text,
  proyectosEstado: text,
  voluntariadoEstado: text,
} satisfies Record<string, SchemaObject>;

const denunciaFields = {
  id: uuid,
  motivo: text,
  descripcion: text,
  fecha: dateTime,
  estado: text,
  tipo: text,
  reportanteUsuarioId: integer,
  organizacionDenuncianteId: nullable(uuid),
  ofertaId: nullable(uuid),
  candidatoId: nullable(uuid),
  resolucion: nullable(text),
  fechaResolucion: nullable(dateTime),
} satisfies Record<string, SchemaObject>;

const denunciaListItem = objectSchema({
  ...denunciaFields,
  oferta: nullable(
    objectSchema({
      id: uuid,
      titulo: text,
    }),
  ),
  candidato: nullable(objectSchema(candidateFields)),
});

const ofertaFields = {
  id: uuid,
  organizacionId: uuid,
  titulo: text,
  descripcion: text,
  tipoOportunidadId: uuid,
  carreraIds: arraySchema(uuid),
  abiertaATodasLasCarreras: boolean,
  modalidadId: uuid,
  ubicacionId: uuid,
  vacantes: integer,
  fechaLimite: dateTime,
  esRemunerada: boolean,
  monto: nullable(text),
  duracion: nullable(text),
  horario: nullable(text),
  horasSemanales: nullable(integer),
  fechaInicioEstimada: nullable(dateTime),
  beneficios: nullable(text),
  estado: text,
  suspendidaPorModeracion: boolean,
  cerradaPorVacantes: boolean,
  version: integer,
  fechaPublicacion: dateTime,
  vacantesCubiertas: integer,
  plazoRenovacionHasta: nullable(dateTime),
} satisfies Record<string, SchemaObject>;

const applicationFields = {
  id: uuid,
  candidatoId: uuid,
  ofertaId: uuid,
  invitacionId: nullable(uuid),
  fechaPostulacion: dateTime,
  estado: {
    type: 'string',
    enum: [
      'ENVIADA',
      'EN_REVISION',
      'PRESELECCIONADA',
      'EN_ENTREVISTA',
      'SELECCIONADA',
      'ACEPTADA',
      'NO_SELECCIONADA',
      'RECHAZO_LA_OFERTA',
      'RETIRADA',
    ],
  },
  versionOferta: integer,
  datosEnviados: jsonValue,
  origen: text,
  oculta: boolean,
} satisfies Record<string, SchemaObject>;

const interviewFields = {
  id: uuid,
  postulacionId: uuid,
  fecha: dateTime,
  hora: text,
  modalidad: text,
  enlaceReunion: nullable(text),
} satisfies Record<string, SchemaObject>;

const invitationFields = {
  id: uuid,
  ofertaId: uuid,
  candidatoId: uuid,
  estado: text,
  fechaEnvio: dateTime,
  fechaRespuesta: nullable(dateTime),
} satisfies Record<string, SchemaObject>;

const profileDocument = objectSchema({
  id: uuid,
  tipoDocumentoId: uuid,
  nombreArchivo: text,
  formato: text,
  tamanioBytes: integer,
  fechaCarga: dateTime,
});

function itemData(fields: string[]): SchemaObject {
  const properties = Object.fromEntries(
    fields.map((field) => [
      field,
      nullable(
        field.startsWith('fecha') ? { type: 'string', format: 'date' } : text,
      ),
    ]),
  ) as Record<string, SchemaObject>;
  return { type: 'object', properties };
}

function profileItem(tipo: string, datos: SchemaObject): SchemaObject {
  return objectSchema({
    id: uuid,
    candidatoId: uuid,
    tipo: { type: 'string', enum: [tipo] },
    datos,
  });
}

const experienciaItem = profileItem(
  'EXPERIENCIA',
  itemData(['cargo', 'organizacion', 'fechaInicio', 'fechaFin', 'descripcion']),
);
const proyectoItem = profileItem(
  'PROYECTO',
  itemData(['titulo', 'descripcion', 'fechaInicio', 'fechaFin', 'enlace']),
);
const voluntariadoItem = profileItem(
  'VOLUNTARIADO',
  itemData(['organizacion', 'rol', 'fechaInicio', 'fechaFin', 'descripcion']),
);

function sectionProfile(items: SchemaObject): SchemaObject {
  return objectSchema({
    respuesta: { type: 'string', enum: ['SIN_RESPONDER', 'NINGUNA', 'TIENE'] },
    items: arraySchema(items),
  });
}

const candidateProfile = objectSchema({
  id: uuid,
  correo: text,
  nombres: text,
  apellidos: text,
  telefono: nullable(text),
  universidadId: nullable(uuid),
  carreraId: nullable(uuid),
  estadoAcademico: nullable(text),
  periodoTipo: nullable(text),
  periodoNumero: nullable(integer),
  anioEgreso: nullable(integer),
  anioTitulacion: nullable(integer),
  ciudadId: nullable(uuid),
  habilidades: arraySchema(uuid),
  otrasHabilidades: nullable(text),
  experiencia: sectionProfile(experienciaItem),
  proyectos: sectionProfile(proyectoItem),
  voluntariado: sectionProfile(voluntariadoItem),
  documentos: arraySchema(profileDocument),
});

const candidateProfileUpdate = objectSchema({
  id: uuid,
  nombres: text,
  apellidos: text,
  telefono: nullable(text),
  universidadId: nullable(uuid),
  carreraId: nullable(uuid),
  estadoAcademico: nullable(text),
  periodoTipo: nullable(text),
  periodoNumero: nullable(integer),
  anioEgreso: nullable(integer),
  anioTitulacion: nullable(integer),
  ciudadId: nullable(uuid),
  habilidadIds: arraySchema(uuid),
  otrasHabilidades: nullable(text),
  experienciaEstado: text,
  proyectosEstado: text,
  voluntariadoEstado: text,
});

const organizationFields = {
  id: uuid,
  usuarioId: integer,
  razonSocial: text,
  tipoOrganizacionId: nullable(uuid),
  rubroId: nullable(uuid),
  nit: nullable(text),
  correoInstitucional: text,
  telefono: text,
  ciudadId: nullable(uuid),
  representante: text,
  estadoVerificacion: text,
} satisfies Record<string, SchemaObject>;

const organizationDocument = objectSchema({
  id: uuid,
  tipoDocumentoId: uuid,
  nombreArchivo: text,
  formato: text,
  tamanioBytes: integer,
  fechaCarga: dateTime,
});

const schemaOverrides: Record<string, SchemaObject> = {
  'GET /api/v1/admin/administradores': arraySchema(
    objectSchema({
      publicId: uuid,
      email: text,
      nombrePublico: nullable(text),
      estadoCuenta: text,
    }),
  ),
  'GET /api/v1/admin/denuncias-candidatos': paginatedSchema(denunciaListItem),
  'GET /api/v1/admin/denuncias-ofertas': paginatedSchema(denunciaListItem),
  'GET /api/v1/admin/denuncias-candidatos/{id}': objectSchema({
    ...denunciaFields,
    oferta: nullable(
      objectSchema({
        id: uuid,
        titulo: text,
        estado: text,
        organizacion: objectSchema({ id: uuid, razonSocial: text }),
      }),
    ),
    candidato: nullable(
      objectSchema({
        id: uuid,
        nombres: text,
        apellidos: text,
        carreraId: nullable(uuid),
        postulaciones: arraySchema(
          objectSchema({
            id: uuid,
            estado: text,
            oculta: boolean,
            oferta: objectSchema({ titulo: text }),
          }),
        ),
      }),
    ),
    organizacion: nullable(objectSchema({ id: uuid, razonSocial: text })),
  }),
  'GET /api/v1/admin/denuncias-ofertas/{id}': objectSchema({
    ...denunciaFields,
    oferta: nullable(
      objectSchema({
        id: uuid,
        titulo: text,
        estado: text,
        organizacion: objectSchema({ id: uuid, razonSocial: text }),
      }),
    ),
    candidato: nullable(
      objectSchema({
        id: uuid,
        nombres: text,
        apellidos: text,
        carreraId: nullable(uuid),
        postulaciones: arraySchema(
          objectSchema({
            id: uuid,
            estado: text,
            oculta: boolean,
            oferta: objectSchema({ titulo: text }),
          }),
        ),
      }),
    ),
    organizacion: nullable(objectSchema({ id: uuid, razonSocial: text })),
  }),
  'GET /api/v1/admin/verificaciones': arraySchema(
    objectSchema({
      id: uuid,
      organizacionId: uuid,
      estado: text,
      observaciones: nullable(text),
      fechaEnvio: dateTime,
      fechaRevision: nullable(dateTime),
      organizacion: objectSchema({
        id: uuid,
        razonSocial: text,
        nit: nullable(text),
      }),
    }),
  ),
  'GET /api/v1/admin/verificaciones/{id}': objectSchema({
    id: uuid,
    organizacionId: uuid,
    estado: text,
    observaciones: nullable(text),
    fechaEnvio: dateTime,
    fechaRevision: nullable(dateTime),
    organizacion: objectSchema({
      id: uuid,
      usuarioId: integer,
      razonSocial: text,
      tipoOrganizacionId: nullable(uuid),
      rubroId: nullable(uuid),
      nit: nullable(text),
      correoInstitucional: text,
      telefono: text,
      ciudadId: nullable(uuid),
      representante: text,
      estadoVerificacion: text,
    }),
    documentos: arraySchema(
      objectSchema({
        solicitudId: uuid,
        documentoId: uuid,
        documento: objectSchema({
          id: uuid,
          tipoDocumentoId: uuid,
          nombreArchivo: text,
          rutaAlmacenamiento: text,
          tamanioBytes: integer,
          formato: text,
          esCV: boolean,
          candidatoId: nullable(uuid),
          organizacionId: nullable(uuid),
          fechaCarga: dateTime,
        }),
      }),
    ),
  }),
  'GET /api/v1/candidatos': paginatedSchema(candidateProfile),
  'GET /api/v1/candidatos/{id}': candidateProfile,
  'GET /api/v1/candidatos/me': candidateProfile,
  'GET /api/v1/candidatos/me/documentos': arraySchema(profileDocument),
  'GET /api/v1/candidatos/me/experiencia': arraySchema(experienciaItem),
  'GET /api/v1/candidatos/me/proyectos': arraySchema(proyectoItem),
  'GET /api/v1/candidatos/me/voluntariado': arraySchema(voluntariadoItem),
  'GET /api/v1/catalogos/{tipo}': paginatedSchema(
    objectSchema({
      id: uuid,
      nombre: text,
      descripcion: nullable(text),
      parentId: nullable(uuid),
    }),
  ),
  'GET /api/v1/ofertas/{id}': objectSchema({
    ...ofertaFields,
    organizacion: objectSchema({ id: uuid, razonSocial: text }),
    requisitos: arraySchema(
      objectSchema({
        id: uuid,
        ofertaId: uuid,
        tipo: text,
        descripcion: text,
        valorEsperado: nullable(text),
        habilidadId: nullable(uuid),
        clasificacion: text,
      }),
    ),
    documentosSolicitados: arraySchema(
      objectSchema({
        ofertaId: uuid,
        tipoDocumentoId: uuid,
        obligatorio: boolean,
      }),
    ),
  }),
  'GET /api/v1/organizaciones/me': objectSchema({
    ...organizationFields,
    documentos: arraySchema(organizationDocument),
  }),
  'GET /api/v1/organizaciones/me/documentos': arraySchema(organizationDocument),
  'PATCH /api/v1/admin/usuarios/{id}/reactivacion': objectSchema({
    publicId: uuid,
    estadoCuenta: text,
  }),
  'PATCH /api/v1/admin/usuarios/{id}/suspension': objectSchema({
    publicId: uuid,
    estadoCuenta: text,
  }),
  'PATCH /api/v1/candidatos/me': candidateProfileUpdate,
  'PATCH /api/v1/candidatos/me/experiencia/{itemId}': experienciaItem,
  'PATCH /api/v1/candidatos/me/proyectos/{itemId}': proyectoItem,
  'PATCH /api/v1/candidatos/me/voluntariado/{itemId}': voluntariadoItem,
  'POST /api/v1/candidatos/me/documentos': profileDocument,
  'POST /api/v1/candidatos/me/experiencia': experienciaItem,
  'POST /api/v1/candidatos/me/proyectos': proyectoItem,
  'POST /api/v1/candidatos/me/voluntariado': voluntariadoItem,
  'PUT /api/v1/candidatos/me/documentos/{docId}': profileDocument,
  'PUT /api/v1/organizaciones/me/documentos/{docId}': organizationDocument,
  'GET /api/v1/entrevistas': paginatedSchema(
    objectSchema({
      ...interviewFields,
      postulacion: objectSchema({
        id: uuid,
        candidato: objectSchema({ nombres: text, apellidos: text }),
        oferta: objectSchema({ id: uuid, titulo: text }),
      }),
    }),
  ),
  'GET /api/v1/entrevistas/{id}': objectSchema({
    ...interviewFields,
    postulacion: objectSchema({
      ...applicationFields,
      candidato: objectSchema({ usuarioId: integer }),
      oferta: objectSchema({
        ...ofertaFields,
        organizacion: objectSchema({ usuarioId: integer }),
      }),
    }),
  }),
  'GET /api/v1/invitaciones/me': paginatedSchema(
    objectSchema({
      ...invitationFields,
      oferta: objectSchema({
        id: uuid,
        titulo: text,
        organizacion: objectSchema({ id: uuid, razonSocial: text }),
      }),
    }),
  ),
  'GET /api/v1/ofertas/{ofertaId}/postulaciones': paginatedSchema(
    objectSchema({
      ...applicationFields,
      candidato: objectSchema({
        id: uuid,
        nombres: text,
        apellidos: text,
        carreraId: nullable(uuid),
      }),
    }),
  ),
  'GET /api/v1/organizaciones/me/invitaciones': paginatedSchema(
    objectSchema({
      ...invitationFields,
      oferta: objectSchema({ id: uuid, titulo: text }),
      candidato: objectSchema({
        id: uuid,
        nombres: text,
        apellidos: text,
      }),
    }),
  ),
  'GET /api/v1/postulaciones/{id}': objectSchema({
    ...applicationFields,
    candidato: objectSchema({ usuarioId: integer }),
    oferta: objectSchema({
      ...ofertaFields,
      organizacion: objectSchema({ usuarioId: integer }),
    }),
    historial: arraySchema(
      objectSchema({
        id: uuid,
        postulacionId: uuid,
        estadoAnterior: nullable(applicationFields.estado),
        estadoNuevo: applicationFields.estado,
        fechaCambio: dateTime,
        cambiadoPorId: integer,
      }),
    ),
    entrevistas: arraySchema(objectSchema(interviewFields)),
    documentos: arraySchema(
      objectSchema({
        id: uuid,
        tipoDocumentoId: uuid,
        nombreArchivo: text,
        fechaEnvio: dateTime,
      }),
    ),
  }),
  'GET /api/v1/postulaciones/me': paginatedSchema(
    objectSchema({
      ...applicationFields,
      oferta: objectSchema({
        id: uuid,
        titulo: text,
        organizacion: objectSchema({ razonSocial: text }),
      }),
    }),
  ),
  'POST /api/v1/ofertas/{ofertaId}/postulaciones': objectSchema({
    ...applicationFields,
    documentos: arraySchema(
      objectSchema({
        id: uuid,
        tipoDocumentoId: uuid,
        nombreArchivo: text,
        fechaEnvio: dateTime,
      }),
    ),
  }),
};

const generated = [...schemas.entries()]
  .sort(([left], [right]) => left.localeCompare(right))
  .map(([endpoint, type]) => {
    const schema = schemaOverrides[endpoint] ?? schemaFor(type);
    return `  ${JSON.stringify(endpoint)}: ${JSON.stringify(schema)},`;
  })
  .join('\n');
const outputPath = path.join(
  root,
  'src',
  'common',
  'swagger',
  'api-response-schemas.ts',
);
writeFileSync(
  outputPath,
  `import type { SchemaObject } from '@nestjs/swagger';\n\nexport const API_RESPONSE_SCHEMAS: Record<string, SchemaObject> = {\n${generated}\n};\n`,
);
console.log(`Generados ${schemas.size} esquemas en ${outputPath}.`);
