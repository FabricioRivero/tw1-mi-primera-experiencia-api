# Mi Primera Experiencia API

API REST de pasantías y primer empleo con NestJS, PostgreSQL y Prisma.
Swagger: `http://localhost:3000/api/docs`.

## Inicio rápido (Windows)

Requisitos: Node.js 22, npm y Docker Desktop.

Desde la carpeta del proyecto, ejecuta:

```powershell
npm ci
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
docker compose up -d
npm run prisma:validate
npm run prisma:generate
npm run prisma:migrate
npm run db:seed
npm run start:dev
```

La API queda disponible en `http://localhost:3000/api/v1`. El seed crea los
roles, permisos, catálogos, cuentas y oportunidades de ejemplo de abajo. Las
organizaciones demo quedan verificadas para que sus oportunidades aparezcan en
el listado público. Si ya existe una cuenta de ejemplo, el seed no cambia su
contraseña.

Antes de iniciar la API, reemplaza `JWT_SECRET` en `.env` por un valor aleatorio
propio; por ejemplo, genera uno con
`node -e "console.log(require('node:crypto').randomBytes(64).toString('hex'))"`.
El valor de `.env.example` es deliberadamente inválido y la API no inicia con
ese marcador. `CORS_ORIGINS` acepta orígenes exactos separados por coma; vacío
mantiene CORS deshabilitado. No uses `*`.

## Autorización

Las rutas privadas requieren un JWT y el permiso correspondiente al rol actual.
Los permisos se consultan en la base de datos en cada solicitud, por lo que un
permiso retirado deja de surtir efecto inmediatamente; si cambia el rol de una
cuenta, sus JWT anteriores dejan de ser válidos. Las operaciones que dependen
de la propiedad de una oferta, postulación o perfil también conservan esa
comprobación en sus servicios.

## Límites de autenticación y fechas

El login admite hasta 10 solicitudes por IP cada 15 minutos, además del límite
existente de cinco intentos fallidos por correo en 15 minutos. El registro
admite hasta cinco solicitudes por IP cada hora. Los contadores se guardan en
PostgreSQL y no requieren una dependencia adicional. Si la API está detrás de
un proxy, configura el proxy y su confianza en el despliegue antes de confiar
en direcciones reenviadas por cabeceras.

Las fechas límite de las ofertas se envían como `YYYY-MM-DD` y corresponden al
día civil de Bolivia (`America/La_Paz`); el último día es inclusivo hasta las
23:59:59.999 hora local. La API almacena el instante equivalente en UTC.

## Cuentas de ejemplo

| Perfil         | Correo                                   | Contraseña                                  |
| -------------- | ---------------------------------------- | ------------------------------------------- |
| Administrador  | Valor de `INITIAL_ADMIN_EMAIL` en `.env` | Valor de `INITIAL_ADMIN_PASSWORD` en `.env` |
| Postulante     | `postulante@ejemplo.com`                 | `Postulante-2026!`                          |
| Organización   | `organizacion@ejemplo.com`               | `Organizacion-2026!`                        |
| Organización 2 | `organizacion2@ejemplo.com`              | `Organizacion2-2026!`                       |

El seed también publica estas oportunidades abiertas:

- Pasantía de desarrollo de software, de Organización Tecnológica Demo.
- Asistente de apoyo educativo, de Fundación Educación Demo.

La pasantía solicita el CV; la segunda oportunidad no solicita documentos.

En Swagger, ejecuta `POST /api/v1/auth/login`. Por ejemplo:

```json
{
  "correo": "postulante@ejemplo.com",
  "password": "Postulante-2026!"
}
```

Para las otras cuentas, usa el correo y la contraseña de la tabla. Pulsa
**Authorize** en Swagger y pega el token devuelto por el login para probar las
rutas protegidas.

El administrador inicial no tiene credenciales fijas en el código: el seed lo
crea con `INITIAL_ADMIN_EMAIL` y `INITIAL_ADMIN_PASSWORD` configurados en `.env`.
Si esa cuenta ya existe, el seed no cambia su contraseña.

Estas credenciales son solo para desarrollo. El seed omite las cuentas de
postulante y organización cuando `NODE_ENV=production`; no ejecutes el seed ni
uses las credenciales de ejemplo en producción. Si ya tenías un `.env`, revisa
`INITIAL_ADMIN_EMAIL` y `INITIAL_ADMIN_PASSWORD`: el seed no cambia la
contraseña de un administrador existente.

## Comandos esenciales

```powershell
npm run start:dev  # Iniciar API en desarrollo
npm run swagger:schemas # Regenerar esquemas de respuesta de Swagger
npm run build      # Compilar
npm test           # Pruebas unitarias
npm run test:e2e   # Pruebas e2e aisladas (requieren la BD de pruebas)
npm run typecheck  # Verificar tipos incluyendo pruebas
npm run lint       # Revisar estilo y errores
```

## Pruebas e2e con base de datos aislada

Las pruebas e2e usan un PostgreSQL y un volumen Docker separados de la base de
desarrollo. Un solo comando crea/levanta el contenedor, aplica las migraciones,
carga el seed y ejecuta las pruebas. No requiere crear `.env` ni `.env.test`:

```powershell
npm run test:e2e
```

El proceso usa la base `tw1_experiencia_test` en el puerto `5437`, separado de
la base principal. El runner configura las credenciales y un secreto JWT
efímeros para las pruebas. Si el puerto `5437` ya está ocupado, puedes elegir
otro puerto libre (por ejemplo, `15437`) en PowerShell:

```powershell
$env:TEST_DATABASE_PORT = "15437"
npm run test:e2e
Remove-Item Env:TEST_DATABASE_PORT
```

Para crear/actualizar el contenedor y cargar sus datos sin ejecutar todavía las
pruebas, usa `npm run test:e2e:prepare`. Para detener el contenedor sin borrar
su volumen, ejecuta
`docker compose --profile test stop postgres-test`.

## Logging

Un interceptor global registra cada petición HTTP en una línea con fecha y
hora, método, URL, código de estado, duración y el usuario autenticado (id y
rol) o `usuario=anónimo`. Las respuestas exitosas se registran como `log`, las
4xx como `warn` y las 5xx como `error`, con la pila del error. En las
respuestas con error se agrega el motivo y, fuera de las rutas `/auth`, el
cuerpo de la petición. Las peticiones rechazadas por un guard o dirigidas a una
ruta inexistente también se registran.

Los logs nunca incluyen el header `Authorization` ni el cuerpo de las rutas de
autenticación. En el resto de rutas, los campos con nombres como `password`,
`contraseña`, `token` o `secret` se reemplazan por `[OCULTO]`. Los logs se ven
en la consola donde corre la API (por ejemplo, `npm run start:dev`), con el
contexto `[HTTP]`. La implementación está en
`src/common/interceptors/http-logging.interceptor.ts`.

## Postman

La carpeta `postman/` contiene la colección de la API, agrupada por módulo y
con un flujo completo de ejemplo, y un entorno local con `baseUrl` y `token`.
Para usarla, levanta la API y carga el seed; luego, en Postman, pulsa
**Import**, selecciona los dos archivos JSON de la carpeta y elige el entorno
**Mi Primera Experiencia - Local**. Los requests de login guardan el token
solos. Consulta [postman/README.md](postman/README.md) para el flujo completo y
las cuentas demo.

## Organización del código

`src/main.ts` contiene solo el arranque de la aplicación y sus ajustes globales.
La configuración y presentación de Swagger vive en
`src/common/swagger/swagger.setup.ts`. Los ejemplos OpenAPI se mantienen en
archivos `*.swagger-examples.ts` junto a cada módulo y los controllers solo los
referencian. Los DTOs y sus validaciones deben vivir en `dto/`, no dentro de un
controller.

Para detener PostgreSQL sin borrar los datos: `docker compose down`.
