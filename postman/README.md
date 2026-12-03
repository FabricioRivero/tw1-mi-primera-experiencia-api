# Postman

Colección y entorno para probar la API localmente.

- `mi-primera-experiencia.postman_collection.json`: colección (formato v2.1),
  agrupada por módulo.
- `mi-primera-experiencia.postman_environment.json`: entorno local con
  `baseUrl` y `token`.

## Importar

1. Levanta la API siguiendo el README principal (`npm run db:seed` incluido).
2. En Postman: **Import** → selecciona los dos archivos JSON de esta carpeta.
3. Elige el entorno **Mi Primera Experiencia - Local** en el selector de
   entornos (arriba a la derecha).

`baseUrl` vale `http://localhost:3000/api/v1`. No hace falta copiar el token a
mano: cada request de login lo guarda en `{{token}}` y el resto de la
colección lo envía como `Authorization: Bearer {{token}}`. Los ids que se van
creando (`ofertaId`, `postulacionId`, `documentoId`…) también se guardan solos
como variables de colección.

## Flujo completo

Ejecuta la carpeta **00 · Flujo completo** en orden, una request tras otra, o
con **Run folder** (Collection Runner):

1. Login organización
2. Crear oferta (`POST /organizaciones/me/ofertas`)
3. Login postulante
4. Completar perfil, agregar habilidad y responder Experiencia, Proyectos y
   Voluntariado (pasos 4 a 8; la API exige un perfil completo para postular)
5. Validación previa de postulación
6. Postular
7. Ver mis postulaciones
8. Login organización y ver las postulaciones recibidas en la oferta

Cada corrida crea una oferta nueva, así que el flujo se puede repetir. En la
segunda corrida, «Agregar habilidad» responde 409 porque la habilidad ya está
en el perfil; el test lo acepta.

El login admite 10 solicitudes por IP cada 15 minutos. El flujo usa 3 logins:
si lo corres muchas veces seguidas, verás un 429; espera unos minutos.

## Cuentas demo (seed)

| Perfil         | correo                      | password                 |
| -------------- | --------------------------- | ------------------------ |
| Postulante     | `postulante@ejemplo.com`    | `Postulante-2026!`       |
| Organización   | `organizacion@ejemplo.com`  | `Organizacion-2026!`     |
| Organización 2 | `organizacion2@ejemplo.com` | `Organizacion2-2026!`    |
| Administrador  | `INITIAL_ADMIN_EMAIL`       | `INITIAL_ADMIN_PASSWORD` |

El administrador no tiene credenciales fijas: el seed usa los valores de tu
`.env`. Para usar **Auth → Login administrador**, escribe esos valores en las
variables de colección `adminCorreo` y `adminPassword`. No guardes contraseñas
reales en la colección exportada.

## Resto de carpetas

Auth, General (estado y catálogos públicos), Organizaciones, Ofertas,
Postulaciones, Candidatos, Invitaciones, Entrevistas, Notificaciones y
Administración. Antes de cada request, inicia sesión con el perfil que indica
su nombre: `[Organización]`, `[Candidato]` o `[Admin]`. Sin prefijo, la request
es del perfil de la carpeta.
