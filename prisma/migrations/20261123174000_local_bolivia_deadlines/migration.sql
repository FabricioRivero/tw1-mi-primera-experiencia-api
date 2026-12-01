UPDATE "Oportunidad"
SET "fechaLimite" =
  "fechaLimite" + INTERVAL '1 day 3 hours 59 minutes 59.999 seconds'
WHERE "fechaLimite"::time = TIME '00:00:00';

UPDATE "Oportunidad"
SET "plazoRenovacionHasta" =
  "plazoRenovacionHasta" + INTERVAL '1 day 3 hours 59 minutes 59.999 seconds'
WHERE "plazoRenovacionHasta" IS NOT NULL
  AND "plazoRenovacionHasta"::time = TIME '00:00:00';
