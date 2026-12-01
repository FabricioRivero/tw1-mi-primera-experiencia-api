ALTER TYPE "EstadoPostulacionSistema" ADD VALUE 'ACEPTADA';
ALTER TYPE "EstadoPostulacionSistema" ADD VALUE 'RETIRADA';

ALTER TABLE "Aplicacion" DROP COLUMN "confirmada";

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM "Aplicacion"
    GROUP BY "candidatoId", "ofertaId"
    HAVING COUNT(*) > 1
  ) THEN
    RAISE EXCEPTION 'Cannot enforce one historical application per candidate and offer: duplicate applications already exist.';
  END IF;
END $$;

CREATE UNIQUE INDEX "Aplicacion_candidatoId_ofertaId_key"
ON "Aplicacion"("candidatoId", "ofertaId");
