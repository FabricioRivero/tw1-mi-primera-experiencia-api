export const DOCUMENTOS_CANDIDATO_PERMITIDOS_EN_OFERTAS = [
  {
    tipoDocumentoId: '00000000-0000-4000-8000-00000000a901',
    nombre: 'currículum vitae',
  },
  {
    tipoDocumentoId: '00000000-0000-4000-8000-00000000a902',
    nombre: 'carta de presentación',
  },
  {
    tipoDocumentoId: '00000000-0000-4000-8000-00000000a903',
    nombre: 'certificado académico',
  },
] as const;

export const IDS_DOCUMENTOS_CANDIDATO_PERMITIDOS_EN_OFERTAS: ReadonlySet<string> =
  new Set(
    DOCUMENTOS_CANDIDATO_PERMITIDOS_EN_OFERTAS.map(
      ({ tipoDocumentoId }) => tipoDocumentoId,
    ),
  );
