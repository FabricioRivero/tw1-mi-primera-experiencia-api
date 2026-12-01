/*
  Warnings:

  - You are about to drop the `Empresa` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `Estudiante` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `Oferta` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `Postulacion` table. If the table is not empty, all the data it contains will be lost.

*/
-- Preserve legacy admin accounts under the current administrator role.
UPDATE "Usuario" AS usuario
SET "rolId" = administrador.id
FROM "Rol" AS legado
JOIN "Rol" AS administrador ON administrador.nombre = 'ADMINISTRADOR'
WHERE usuario."rolId" = legado.id
  AND legado.nombre = 'ADMIN';

-- Keep legacy user accounts, but remove their obsolete role assignment.
UPDATE "Usuario" AS usuario
SET "rolId" = NULL
FROM "Rol" AS legado
WHERE usuario."rolId" = legado.id
  AND legado.nombre IN ('USUARIO', 'ADMIN');

DELETE FROM "RolPermiso"
WHERE "permisoId" IN (
  SELECT id FROM "Permiso"
  WHERE codigo IN (
    'empresas:leer',
    'empresas:administrar',
    'estudiantes:leer',
    'estudiantes:administrar',
    'ofertas:leer',
    'ofertas:administrar',
    'postulaciones:leer',
    'postulaciones:administrar'
  )
);

DELETE FROM "Permiso"
WHERE codigo IN (
  'empresas:leer',
  'empresas:administrar',
  'estudiantes:leer',
  'estudiantes:administrar',
  'ofertas:leer',
  'ofertas:administrar',
  'postulaciones:leer',
  'postulaciones:administrar'
);

DELETE FROM "Rol" WHERE nombre IN ('USUARIO', 'ADMIN');

-- DropForeignKey
ALTER TABLE "Empresa" DROP CONSTRAINT "Empresa_usuarioId_fkey";

-- DropForeignKey
ALTER TABLE "Estudiante" DROP CONSTRAINT "Estudiante_usuarioId_fkey";

-- DropForeignKey
ALTER TABLE "Oferta" DROP CONSTRAINT "Oferta_empresaId_fkey";

-- DropForeignKey
ALTER TABLE "Oferta" DROP CONSTRAINT "Oferta_usuarioId_fkey";

-- DropForeignKey
ALTER TABLE "Postulacion" DROP CONSTRAINT "Postulacion_estudianteId_fkey";

-- DropForeignKey
ALTER TABLE "Postulacion" DROP CONSTRAINT "Postulacion_ofertaId_fkey";

-- DropForeignKey
ALTER TABLE "Postulacion" DROP CONSTRAINT "Postulacion_usuarioId_fkey";

-- DropTable
DROP TABLE "Empresa";

-- DropTable
DROP TABLE "Estudiante";

-- DropTable
DROP TABLE "Oferta";

-- DropTable
DROP TABLE "Postulacion";

-- DropEnum
DROP TYPE "EstadoPostulacion";

-- DropEnum
DROP TYPE "Modalidad";

-- DropEnum
DROP TYPE "TipoOferta";
