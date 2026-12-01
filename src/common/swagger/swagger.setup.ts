import type { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { applyApiContractDocumentation } from './api-contract-documentation.js';

export function configurarSwagger(app: INestApplication): void {
  const swaggerConfig = new DocumentBuilder()
    .setTitle('Mi Primera Experiencia API')
    .setDescription(
      'API de pasantías y primer empleo. Autenticación JWT, roles y persistencia con PostgreSQL.',
    )
    .setVersion('1.0')
    .addBearerAuth()
    .build();
  const document = SwaggerModule.createDocument(app, swaggerConfig);
  applyApiContractDocumentation(document);
  ordenarRutasPerfilCandidato(document);

  SwaggerModule.setup('docs', app, document, {
    useGlobalPrefix: true,
    customCss: `
      .swagger-ui .renderedMarkdown code.api-doc-endpoint,
      .swagger-ui .markdown code.api-doc-endpoint {
        color: #854d0e;
        background: #fef3c7;
        border: 1px solid #fcd34d;
        border-radius: 4px;
        padding: 1px 5px;
        white-space: normal;
        overflow-wrap: anywhere;
      }

      .swagger-ui .renderedMarkdown code.api-doc-state,
      .swagger-ui .markdown code.api-doc-state {
        border: 1px solid transparent;
        border-radius: 4px;
        padding: 1px 5px;
        white-space: normal;
      }

      .swagger-ui .renderedMarkdown code.api-doc-state--info,
      .swagger-ui .markdown code.api-doc-state--info {
        color: #075985;
        background: #e0f2fe;
        border-color: #7dd3fc;
      }

      .swagger-ui .renderedMarkdown code.api-doc-state--warning,
      .swagger-ui .markdown code.api-doc-state--warning {
        color: #92400e;
        background: #fef3c7;
        border-color: #fcd34d;
      }

      .swagger-ui .renderedMarkdown code.api-doc-state--danger,
      .swagger-ui .markdown code.api-doc-state--danger {
        color: #991b1b;
        background: #fee2e2;
        border-color: #fca5a5;
      }
    `,
    swaggerOptions: {
      tagsSorter: (left: string, right: string) => {
        const priority = (tag: string): number => {
          switch (tag) {
            case 'Estado de la API':
              return 0;
            case 'Autenticación':
              return 1;
            case 'Catálogos':
              return 2;
            case 'Candidatos':
              return 3;
            case 'Organización - candidatos':
              return 4;
            case 'Ofertas':
              return 5;
            case 'Organizaciones':
              return 6;
            case 'Candidato - postulaciones':
              return 7;
            case 'Organización - postulaciones':
              return 8;
            case 'Postulaciones':
              return 9;
            case 'Administración':
              return 10;
            case 'Invitaciones':
              return 11;
            case 'Entrevistas':
              return 12;
            case 'Notificaciones':
              return 13;
            case 'Denuncias':
              return 14;
            default:
              return 15;
          }
        };
        return priority(left) - priority(right);
      },
      // This callback is serialized into Swagger UI, so its order rules are self-contained.
      operationsSorter: (
        left: { get(key: string): string },
        right: { get(key: string): string },
      ) => {
        const order = (operation: { get(key: string): string }): number => {
          const key = `${operation.get('method')} ${operation.get('path')}`;
          switch (key) {
            case 'get /api/v1/candidatos/me':
              return 0;
            case 'patch /api/v1/candidatos/me':
              return 1;
            case 'post /api/v1/candidatos/me/habilidades':
              return 2;
            case 'patch /api/v1/candidatos/me/habilidades/otras':
              return 3;
            case 'delete /api/v1/candidatos/me/habilidades/otras':
              return 4;
            case 'delete /api/v1/candidatos/me/habilidades/{habilidadId}':
              return 5;
            case 'get /api/v1/candidatos/me/experiencia':
              return 6;
            case 'patch /api/v1/candidatos/me/experiencia':
              return 7;
            case 'post /api/v1/candidatos/me/experiencia':
              return 8;
            case 'patch /api/v1/candidatos/me/experiencia/{itemId}':
              return 9;
            case 'delete /api/v1/candidatos/me/experiencia/{itemId}':
              return 10;
            case 'delete /api/v1/candidatos/me/experiencia':
              return 11;
            case 'get /api/v1/candidatos/me/proyectos':
              return 12;
            case 'patch /api/v1/candidatos/me/proyectos':
              return 13;
            case 'post /api/v1/candidatos/me/proyectos':
              return 14;
            case 'patch /api/v1/candidatos/me/proyectos/{itemId}':
              return 15;
            case 'delete /api/v1/candidatos/me/proyectos/{itemId}':
              return 16;
            case 'delete /api/v1/candidatos/me/proyectos':
              return 17;
            case 'get /api/v1/candidatos/me/voluntariado':
              return 18;
            case 'patch /api/v1/candidatos/me/voluntariado':
              return 19;
            case 'post /api/v1/candidatos/me/voluntariado':
              return 20;
            case 'patch /api/v1/candidatos/me/voluntariado/{itemId}':
              return 21;
            case 'delete /api/v1/candidatos/me/voluntariado/{itemId}':
              return 22;
            case 'delete /api/v1/candidatos/me/voluntariado':
              return 23;
            case 'get /api/v1/candidatos/me/documentos':
              return 24;
            case 'post /api/v1/candidatos/me/documentos':
              return 25;
            case 'put /api/v1/candidatos/me/documentos/{docId}':
              return 26;
            case 'delete /api/v1/candidatos/me/documentos/{docId}':
              return 27;
            case 'get /api/v1/candidatos':
              return 28;
            case 'get /api/v1/candidatos/{id}':
              return 29;
            case 'get /api/v1/candidatos/{id}/documentos/{docId}':
              return 30;
            default:
              return 31;
          }
        };
        return order(left) - order(right);
      },
    },
  });
}

function ordenarRutasPerfilCandidato(
  document: ReturnType<typeof SwaggerModule.createDocument>,
): void {
  const candidateMePath = '/api/v1/candidatos/me';
  for (const section of ['experiencia', 'proyectos', 'voluntariado']) {
    const collectionPath = `${candidateMePath}/${section}`;
    const itemPath = `${collectionPath}/{itemId}`;
    const pathEntries = Object.entries(document.paths);
    const collectionEntry = pathEntries.find(
      ([path]) => path === collectionPath,
    );
    if (!collectionEntry || !pathEntries.some(([path]) => path === itemPath)) {
      throw new Error(`No se encontraron las rutas de ${section} en Swagger.`);
    }

    const orderedPathEntries = pathEntries.filter(
      ([path]) => path !== collectionPath,
    );
    const itemIndex = orderedPathEntries.findIndex(
      ([path]) => path === itemPath,
    );
    orderedPathEntries.splice(itemIndex + 1, 0, collectionEntry);
    document.paths = Object.fromEntries(orderedPathEntries);
  }
}
