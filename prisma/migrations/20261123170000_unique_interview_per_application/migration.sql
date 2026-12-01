DELETE FROM "Entrevista" AS duplicate
WHERE duplicate.ctid NOT IN (
  SELECT kept.ctid
  FROM (
    SELECT DISTINCT ON ("postulacionId") ctid
    FROM "Entrevista"
    ORDER BY "postulacionId", "fecha", "hora", "id"
  ) AS kept
);

CREATE UNIQUE INDEX "Entrevista_postulacionId_key"
ON "Entrevista"("postulacionId");
