CREATE TYPE "TipoPeriodoAcademico" AS ENUM ('SEMESTRE', 'ANIO');

ALTER TABLE "Candidato"
ADD COLUMN "periodoTipo" "TipoPeriodoAcademico",
ADD COLUMN "periodoNumero" INTEGER,
ADD COLUMN "anioEgreso" INTEGER,
ADD COLUMN "anioTitulacion" INTEGER;

UPDATE "Candidato"
SET
  "periodoTipo" = 'SEMESTRE',
  "periodoNumero" = "semestre"
WHERE
  "estadoAcademico" = 'ESTUDIANTE_ACTIVO'
  AND "semestre" BETWEEN 1 AND 12;

UPDATE "Candidato"
SET
  "periodoTipo" = 'ANIO',
  "periodoNumero" = 1
WHERE
  "estadoAcademico" = 'ESTUDIANTE_ACTIVO'
  AND "semestre" BETWEEN 13 AND 30;

ALTER TABLE "Candidato" DROP COLUMN "semestre";
