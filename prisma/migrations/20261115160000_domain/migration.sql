-- CreateEnum
CREATE TYPE "EstadoCuenta" AS ENUM ('ACTIVA', 'SUSPENDIDA');

-- CreateEnum
CREATE TYPE "EstadoAcademico" AS ENUM ('ESTUDIANTE_ACTIVO', 'EGRESADO', 'TITULADO');

-- CreateEnum
CREATE TYPE "RespuestaSeccion" AS ENUM ('SIN_RESPONDER', 'NINGUNA', 'TIENE');

-- CreateEnum
CREATE TYPE "EstadoVerificacion" AS ENUM ('PENDIENTE_DE_VERIFICACION', 'REQUIERE_CORRECCIONES', 'VERIFICADA', 'RECHAZADA', 'SUSPENDIDA');

-- CreateEnum
CREATE TYPE "TipoCatalogo" AS ENUM ('UNIVERSIDAD', 'CARRERA', 'CIUDAD', 'DEPARTAMENTO', 'TIPO_OPORTUNIDAD', 'MODALIDAD', 'HABILIDAD', 'TIPO_ORGANIZACION', 'RUBRO', 'TIPO_DOCUMENTO');

-- CreateEnum
CREATE TYPE "TipoHabilidad" AS ENUM ('HABILIDAD', 'CONOCIMIENTO');

-- CreateEnum
CREATE TYPE "TipoItemPerfil" AS ENUM ('EXPERIENCIA', 'PROYECTO', 'VOLUNTARIADO');

-- CreateEnum
CREATE TYPE "EstadoOferta" AS ENUM ('ABIERTA', 'PAUSADA', 'CERRADA');

-- CreateEnum
CREATE TYPE "TipoRequisito" AS ENUM ('ACADEMICO', 'CONOCIMIENTO', 'HABILIDAD', 'EXPERIENCIA');

-- CreateEnum
CREATE TYPE "ClasificacionRequisito" AS ENUM ('EXCLUYENTE', 'EVALUACION_HUMANA', 'DESEABLE');

-- CreateEnum
CREATE TYPE "EstadoPostulacionSistema" AS ENUM ('RECIBIDA', 'EN_REVISION', 'PRESELECCIONADA', 'EN_ENTREVISTA', 'SELECCIONADA', 'NO_SELECCIONADA', 'RECHAZO_LA_OFERTA');

-- CreateEnum
CREATE TYPE "OrigenPostulacion" AS ENUM ('DIRECTA', 'INVITACION');

-- CreateEnum
CREATE TYPE "ModalidadEntrevista" AS ENUM ('PRESENCIAL', 'VIRTUAL');

-- CreateEnum
CREATE TYPE "EstadoInvitacion" AS ENUM ('ENVIADA', 'ACEPTADA', 'RECHAZADA', 'VENCIDA');

-- CreateEnum
CREATE TYPE "TipoNotificacion" AS ENUM ('INVITACION_RECIBIDA', 'ESTADO_DE_POSTULACION', 'ENTREVISTA_PROGRAMADA', 'NUEVA_POSTULACION', 'RECHAZO_DE_OFERTA', 'VACANTES_CUBIERTAS', 'PLAZO_DE_RENOVACION', 'OFERTA_CERRADA', 'RESULTADO_DE_VERIFICACION');

-- CreateEnum
CREATE TYPE "EstadoDenuncia" AS ENUM ('PENDIENTE', 'EN_INVESTIGACION', 'RESUELTA', 'DESESTIMADA');

-- CreateEnum
CREATE TYPE "TipoDenuncia" AS ENUM ('OFERTA', 'CANDIDATO');

-- AlterTable
ALTER TABLE "Usuario" ADD COLUMN     "bloqueadoHasta" TIMESTAMP(3),
ADD COLUMN     "estadoCuenta" "EstadoCuenta" NOT NULL DEFAULT 'ACTIVA',
ADD COLUMN     "nombrePublico" VARCHAR(150),
ADD COLUMN     "publicId" UUID;

-- Populate public IDs for accounts that existed before this migration.
UPDATE "Usuario" SET "publicId" = gen_random_uuid() WHERE "publicId" IS NULL;

ALTER TABLE "Usuario" ALTER COLUMN "publicId" SET NOT NULL;

-- CreateTable
CREATE TABLE "Candidato" (
    "id" UUID NOT NULL,
    "usuarioId" INTEGER NOT NULL,
    "nombres" VARCHAR(100) NOT NULL,
    "apellidos" VARCHAR(100) NOT NULL,
    "telefono" VARCHAR(20),
    "universidadId" UUID,
    "carreraId" UUID,
    "estadoAcademico" "EstadoAcademico",
    "semestre" INTEGER,
    "ciudadId" UUID,
    "habilidadIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "otrasHabilidades" TEXT,
    "experienciaEstado" "RespuestaSeccion" NOT NULL DEFAULT 'SIN_RESPONDER',
    "proyectosEstado" "RespuestaSeccion" NOT NULL DEFAULT 'SIN_RESPONDER',
    "voluntariadoEstado" "RespuestaSeccion" NOT NULL DEFAULT 'SIN_RESPONDER',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Candidato_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Organizacion" (
    "id" UUID NOT NULL,
    "usuarioId" INTEGER NOT NULL,
    "razonSocial" VARCHAR(200) NOT NULL,
    "tipoOrganizacionId" UUID,
    "rubroId" UUID,
    "nit" VARCHAR(30),
    "correoInstitucional" VARCHAR(254) NOT NULL,
    "telefono" VARCHAR(30) NOT NULL,
    "ciudadId" UUID,
    "representante" VARCHAR(150) NOT NULL,
    "estadoVerificacion" "EstadoVerificacion" NOT NULL DEFAULT 'PENDIENTE_DE_VERIFICACION',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Organizacion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Catalogo" (
    "id" UUID NOT NULL,
    "tipo" "TipoCatalogo" NOT NULL,
    "tipoHabilidad" "TipoHabilidad",
    "nombre" VARCHAR(150) NOT NULL,
    "descripcion" VARCHAR(500),
    "parentId" UUID,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Catalogo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ItemPerfil" (
    "id" UUID NOT NULL,
    "candidatoId" UUID NOT NULL,
    "tipo" "TipoItemPerfil" NOT NULL,
    "datos" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ItemPerfil_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Documento" (
    "id" UUID NOT NULL,
    "tipoDocumentoId" UUID NOT NULL,
    "nombreArchivo" VARCHAR(255) NOT NULL,
    "rutaAlmacenamiento" VARCHAR(500) NOT NULL,
    "tamanioBytes" INTEGER NOT NULL,
    "formato" VARCHAR(20) NOT NULL,
    "esCV" BOOLEAN NOT NULL DEFAULT false,
    "candidatoId" UUID,
    "organizacionId" UUID,
    "fechaCarga" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Documento_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SolicitudVerificacion" (
    "id" UUID NOT NULL,
    "organizacionId" UUID NOT NULL,
    "estado" "EstadoVerificacion" NOT NULL DEFAULT 'PENDIENTE_DE_VERIFICACION',
    "observaciones" TEXT,
    "fechaEnvio" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "fechaRevision" TIMESTAMP(3),

    CONSTRAINT "SolicitudVerificacion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DocumentoVerificacion" (
    "solicitudId" UUID NOT NULL,
    "documentoId" UUID NOT NULL,

    CONSTRAINT "DocumentoVerificacion_pkey" PRIMARY KEY ("solicitudId","documentoId")
);

-- CreateTable
CREATE TABLE "Oportunidad" (
    "id" UUID NOT NULL,
    "organizacionId" UUID NOT NULL,
    "titulo" VARCHAR(200) NOT NULL,
    "descripcion" VARCHAR(5000) NOT NULL,
    "tipoOportunidadId" UUID NOT NULL,
    "carreraIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "abiertaATodasLasCarreras" BOOLEAN NOT NULL DEFAULT false,
    "modalidadId" UUID NOT NULL,
    "ubicacionId" UUID NOT NULL,
    "vacantes" INTEGER NOT NULL,
    "fechaLimite" TIMESTAMP(3) NOT NULL,
    "esRemunerada" BOOLEAN NOT NULL DEFAULT false,
    "monto" DECIMAL(12,2),
    "duracion" VARCHAR(100),
    "horario" VARCHAR(200),
    "horasSemanales" INTEGER,
    "fechaInicioEstimada" TIMESTAMP(3),
    "beneficios" TEXT,
    "estado" "EstadoOferta" NOT NULL DEFAULT 'ABIERTA',
    "suspendidaPorModeracion" BOOLEAN NOT NULL DEFAULT false,
    "version" INTEGER NOT NULL DEFAULT 1,
    "fechaPublicacion" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "vacantesCubiertas" INTEGER NOT NULL DEFAULT 0,
    "plazoRenovacionHasta" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Oportunidad_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RequisitoOferta" (
    "id" UUID NOT NULL,
    "ofertaId" UUID NOT NULL,
    "tipo" "TipoRequisito" NOT NULL,
    "descripcion" VARCHAR(1000) NOT NULL,
    "valorEsperado" TEXT,
    "habilidadId" UUID,
    "clasificacion" "ClasificacionRequisito" NOT NULL,

    CONSTRAINT "RequisitoOferta_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DocumentoSolicitado" (
    "ofertaId" UUID NOT NULL,
    "tipoDocumentoId" UUID NOT NULL,
    "obligatorio" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "DocumentoSolicitado_pkey" PRIMARY KEY ("ofertaId","tipoDocumentoId")
);

-- CreateTable
CREATE TABLE "HistorialOferta" (
    "id" UUID NOT NULL,
    "ofertaId" UUID NOT NULL,
    "version" INTEGER NOT NULL,
    "fechaCambio" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "campoModificado" VARCHAR(100) NOT NULL,
    "valorAnterior" TEXT,
    "valorNuevo" TEXT,
    "esCambioSustancial" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "HistorialOferta_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Aplicacion" (
    "id" UUID NOT NULL,
    "candidatoId" UUID NOT NULL,
    "ofertaId" UUID NOT NULL,
    "invitacionId" UUID,
    "fechaPostulacion" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "estado" "EstadoPostulacionSistema" NOT NULL DEFAULT 'RECIBIDA',
    "versionOferta" INTEGER NOT NULL,
    "datosEnviados" JSONB NOT NULL,
    "confirmada" BOOLEAN NOT NULL DEFAULT true,
    "origen" "OrigenPostulacion" NOT NULL DEFAULT 'DIRECTA',
    "oculta" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "Aplicacion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PostulacionDocumento" (
    "id" UUID NOT NULL,
    "postulacionId" UUID NOT NULL,
    "tipoDocumentoId" UUID NOT NULL,
    "nombreArchivo" VARCHAR(255) NOT NULL,
    "rutaCopia" VARCHAR(500) NOT NULL,
    "fechaEnvio" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PostulacionDocumento_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HistorialEstadoPostulacion" (
    "id" UUID NOT NULL,
    "postulacionId" UUID NOT NULL,
    "estadoAnterior" "EstadoPostulacionSistema",
    "estadoNuevo" "EstadoPostulacionSistema" NOT NULL,
    "fechaCambio" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "cambiadoPorId" INTEGER NOT NULL,

    CONSTRAINT "HistorialEstadoPostulacion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Entrevista" (
    "id" UUID NOT NULL,
    "postulacionId" UUID NOT NULL,
    "fecha" DATE NOT NULL,
    "hora" VARCHAR(5) NOT NULL,
    "modalidad" "ModalidadEntrevista" NOT NULL,
    "enlaceReunion" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Entrevista_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Invitacion" (
    "id" UUID NOT NULL,
    "ofertaId" UUID NOT NULL,
    "candidatoId" UUID NOT NULL,
    "estado" "EstadoInvitacion" NOT NULL DEFAULT 'ENVIADA',
    "fechaEnvio" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "fechaRespuesta" TIMESTAMP(3),

    CONSTRAINT "Invitacion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Notificacion" (
    "id" UUID NOT NULL,
    "usuarioId" INTEGER NOT NULL,
    "tipo" "TipoNotificacion" NOT NULL,
    "mensaje" VARCHAR(1000) NOT NULL,
    "fecha" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "leida" BOOLEAN NOT NULL DEFAULT false,
    "enlace" VARCHAR(500) NOT NULL,

    CONSTRAINT "Notificacion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Denuncia" (
    "id" UUID NOT NULL,
    "motivo" VARCHAR(200) NOT NULL,
    "descripcion" VARCHAR(2000) NOT NULL,
    "fecha" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "estado" "EstadoDenuncia" NOT NULL DEFAULT 'PENDIENTE',
    "tipo" "TipoDenuncia" NOT NULL,
    "reportanteUsuarioId" INTEGER NOT NULL,
    "organizacionDenuncianteId" UUID,
    "ofertaId" UUID,
    "candidatoId" UUID,
    "resolucion" TEXT,
    "fechaResolucion" TIMESTAMP(3),

    CONSTRAINT "Denuncia_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "IntentoLogin" (
    "id" UUID NOT NULL,
    "email" VARCHAR(254) NOT NULL,
    "ip" VARCHAR(80),
    "correcto" BOOLEAN NOT NULL DEFAULT false,
    "fecha" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "IntentoLogin_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TokenRevocado" (
    "id" UUID NOT NULL,
    "usuarioId" INTEGER NOT NULL,
    "expira" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TokenRevocado_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Candidato_usuarioId_key" ON "Candidato"("usuarioId");

-- CreateIndex
CREATE INDEX "Candidato_carreraId_ciudadId_estadoAcademico_idx" ON "Candidato"("carreraId", "ciudadId", "estadoAcademico");

-- CreateIndex
CREATE UNIQUE INDEX "Organizacion_usuarioId_key" ON "Organizacion"("usuarioId");

-- CreateIndex
CREATE UNIQUE INDEX "Organizacion_nit_key" ON "Organizacion"("nit");

-- CreateIndex
CREATE INDEX "Organizacion_estadoVerificacion_idx" ON "Organizacion"("estadoVerificacion");

-- CreateIndex
CREATE INDEX "Catalogo_tipo_activo_idx" ON "Catalogo"("tipo", "activo");

-- CreateIndex
CREATE UNIQUE INDEX "Catalogo_tipo_nombre_parentId_key" ON "Catalogo"("tipo", "nombre", "parentId");

-- CreateIndex
CREATE INDEX "ItemPerfil_candidatoId_tipo_idx" ON "ItemPerfil"("candidatoId", "tipo");

-- CreateIndex
CREATE INDEX "Documento_candidatoId_idx" ON "Documento"("candidatoId");

-- CreateIndex
CREATE INDEX "Documento_organizacionId_idx" ON "Documento"("organizacionId");

-- CreateIndex
CREATE INDEX "SolicitudVerificacion_estado_fechaEnvio_idx" ON "SolicitudVerificacion"("estado", "fechaEnvio");

-- CreateIndex
CREATE INDEX "SolicitudVerificacion_organizacionId_fechaEnvio_idx" ON "SolicitudVerificacion"("organizacionId", "fechaEnvio");

-- CreateIndex
CREATE INDEX "Oportunidad_estado_fechaLimite_idx" ON "Oportunidad"("estado", "fechaLimite");

-- CreateIndex
CREATE INDEX "Oportunidad_organizacionId_estado_idx" ON "Oportunidad"("organizacionId", "estado");

-- CreateIndex
CREATE INDEX "Oportunidad_tipoOportunidadId_modalidadId_ubicacionId_idx" ON "Oportunidad"("tipoOportunidadId", "modalidadId", "ubicacionId");

-- CreateIndex
CREATE INDEX "RequisitoOferta_ofertaId_clasificacion_idx" ON "RequisitoOferta"("ofertaId", "clasificacion");

-- CreateIndex
CREATE INDEX "HistorialOferta_ofertaId_version_idx" ON "HistorialOferta"("ofertaId", "version");

-- CreateIndex
CREATE UNIQUE INDEX "Aplicacion_invitacionId_key" ON "Aplicacion"("invitacionId");

-- CreateIndex
CREATE INDEX "Aplicacion_candidatoId_ofertaId_estado_idx" ON "Aplicacion"("candidatoId", "ofertaId", "estado");

-- CreateIndex
CREATE INDEX "Aplicacion_ofertaId_origen_estado_idx" ON "Aplicacion"("ofertaId", "origen", "estado");

-- CreateIndex
CREATE INDEX "PostulacionDocumento_postulacionId_idx" ON "PostulacionDocumento"("postulacionId");

-- CreateIndex
CREATE INDEX "HistorialEstadoPostulacion_postulacionId_fechaCambio_idx" ON "HistorialEstadoPostulacion"("postulacionId", "fechaCambio");

-- CreateIndex
CREATE INDEX "Entrevista_postulacionId_fecha_idx" ON "Entrevista"("postulacionId", "fecha");

-- CreateIndex
CREATE INDEX "Invitacion_candidatoId_estado_idx" ON "Invitacion"("candidatoId", "estado");

-- CreateIndex
CREATE INDEX "Invitacion_ofertaId_estado_idx" ON "Invitacion"("ofertaId", "estado");

-- CreateIndex
CREATE UNIQUE INDEX "Invitacion_ofertaId_candidatoId_key" ON "Invitacion"("ofertaId", "candidatoId");

-- CreateIndex
CREATE INDEX "Notificacion_usuarioId_leida_fecha_idx" ON "Notificacion"("usuarioId", "leida", "fecha");

-- CreateIndex
CREATE INDEX "Denuncia_tipo_estado_fecha_idx" ON "Denuncia"("tipo", "estado", "fecha");

-- CreateIndex
CREATE INDEX "Denuncia_organizacionDenuncianteId_candidatoId_estado_idx" ON "Denuncia"("organizacionDenuncianteId", "candidatoId", "estado");

-- CreateIndex
CREATE INDEX "IntentoLogin_email_correcto_fecha_idx" ON "IntentoLogin"("email", "correcto", "fecha");

-- CreateIndex
CREATE INDEX "TokenRevocado_expira_idx" ON "TokenRevocado"("expira");

-- CreateIndex
CREATE INDEX "TokenRevocado_usuarioId_createdAt_idx" ON "TokenRevocado"("usuarioId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "Usuario_publicId_key" ON "Usuario"("publicId");

-- AddForeignKey
ALTER TABLE "Candidato" ADD CONSTRAINT "Candidato_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Organizacion" ADD CONSTRAINT "Organizacion_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Catalogo" ADD CONSTRAINT "Catalogo_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "Catalogo"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ItemPerfil" ADD CONSTRAINT "ItemPerfil_candidatoId_fkey" FOREIGN KEY ("candidatoId") REFERENCES "Candidato"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Documento" ADD CONSTRAINT "Documento_candidatoId_fkey" FOREIGN KEY ("candidatoId") REFERENCES "Candidato"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Documento" ADD CONSTRAINT "Documento_organizacionId_fkey" FOREIGN KEY ("organizacionId") REFERENCES "Organizacion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SolicitudVerificacion" ADD CONSTRAINT "SolicitudVerificacion_organizacionId_fkey" FOREIGN KEY ("organizacionId") REFERENCES "Organizacion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DocumentoVerificacion" ADD CONSTRAINT "DocumentoVerificacion_solicitudId_fkey" FOREIGN KEY ("solicitudId") REFERENCES "SolicitudVerificacion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DocumentoVerificacion" ADD CONSTRAINT "DocumentoVerificacion_documentoId_fkey" FOREIGN KEY ("documentoId") REFERENCES "Documento"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Oportunidad" ADD CONSTRAINT "Oportunidad_organizacionId_fkey" FOREIGN KEY ("organizacionId") REFERENCES "Organizacion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RequisitoOferta" ADD CONSTRAINT "RequisitoOferta_ofertaId_fkey" FOREIGN KEY ("ofertaId") REFERENCES "Oportunidad"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DocumentoSolicitado" ADD CONSTRAINT "DocumentoSolicitado_ofertaId_fkey" FOREIGN KEY ("ofertaId") REFERENCES "Oportunidad"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HistorialOferta" ADD CONSTRAINT "HistorialOferta_ofertaId_fkey" FOREIGN KEY ("ofertaId") REFERENCES "Oportunidad"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Aplicacion" ADD CONSTRAINT "Aplicacion_candidatoId_fkey" FOREIGN KEY ("candidatoId") REFERENCES "Candidato"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Aplicacion" ADD CONSTRAINT "Aplicacion_ofertaId_fkey" FOREIGN KEY ("ofertaId") REFERENCES "Oportunidad"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Aplicacion" ADD CONSTRAINT "Aplicacion_invitacionId_fkey" FOREIGN KEY ("invitacionId") REFERENCES "Invitacion"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PostulacionDocumento" ADD CONSTRAINT "PostulacionDocumento_postulacionId_fkey" FOREIGN KEY ("postulacionId") REFERENCES "Aplicacion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HistorialEstadoPostulacion" ADD CONSTRAINT "HistorialEstadoPostulacion_postulacionId_fkey" FOREIGN KEY ("postulacionId") REFERENCES "Aplicacion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HistorialEstadoPostulacion" ADD CONSTRAINT "HistorialEstadoPostulacion_cambiadoPorId_fkey" FOREIGN KEY ("cambiadoPorId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Entrevista" ADD CONSTRAINT "Entrevista_postulacionId_fkey" FOREIGN KEY ("postulacionId") REFERENCES "Aplicacion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Invitacion" ADD CONSTRAINT "Invitacion_ofertaId_fkey" FOREIGN KEY ("ofertaId") REFERENCES "Oportunidad"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Invitacion" ADD CONSTRAINT "Invitacion_candidatoId_fkey" FOREIGN KEY ("candidatoId") REFERENCES "Candidato"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Notificacion" ADD CONSTRAINT "Notificacion_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Denuncia" ADD CONSTRAINT "Denuncia_reportanteUsuarioId_fkey" FOREIGN KEY ("reportanteUsuarioId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Denuncia" ADD CONSTRAINT "Denuncia_organizacionDenuncianteId_fkey" FOREIGN KEY ("organizacionDenuncianteId") REFERENCES "Organizacion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Denuncia" ADD CONSTRAINT "Denuncia_ofertaId_fkey" FOREIGN KEY ("ofertaId") REFERENCES "Oportunidad"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Denuncia" ADD CONSTRAINT "Denuncia_candidatoId_fkey" FOREIGN KEY ("candidatoId") REFERENCES "Candidato"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TokenRevocado" ADD CONSTRAINT "TokenRevocado_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE CASCADE ON UPDATE CASCADE;
