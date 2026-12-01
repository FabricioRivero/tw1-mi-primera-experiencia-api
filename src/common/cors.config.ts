import type { INestApplication } from '@nestjs/common';

export function configurarCors(
  app: Pick<INestApplication, 'enableCors'>,
  originsConfig: string | undefined,
): void {
  const origins = [
    ...new Set(
      (originsConfig ?? '')
        .split(',')
        .map((origin) => origin.trim())
        .filter(Boolean),
    ),
  ];

  for (const origin of origins) {
    let parsedOrigin: URL;
    try {
      parsedOrigin = new URL(origin);
    } catch {
      throw new Error(`Origen CORS inválido: ${origin}.`);
    }

    if (
      (parsedOrigin.protocol !== 'http:' &&
        parsedOrigin.protocol !== 'https:') ||
      parsedOrigin.origin !== origin
    ) {
      throw new Error(
        `Origen CORS inválido: ${origin}. Usa una URL http(s) sin rutas.`,
      );
    }
  }

  if (origins.length > 0) {
    app.enableCors({ origin: origins });
  }
}
