CREATE TYPE "TipoLimiteAuth" AS ENUM ('LOGIN', 'REGISTRO');

CREATE TABLE "VentanaLimiteAuth" (
    "tipo" "TipoLimiteAuth" NOT NULL,
    "ip" VARCHAR(80) NOT NULL,
    "inicioVentana" TIMESTAMP(3) NOT NULL,
    "solicitudes" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "VentanaLimiteAuth_pkey" PRIMARY KEY ("tipo", "ip")
);

CREATE INDEX "VentanaLimiteAuth_inicioVentana_idx"
ON "VentanaLimiteAuth"("inicioVentana");
