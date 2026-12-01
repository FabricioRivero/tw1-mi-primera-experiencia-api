import 'dotenv/config';
import { defineConfig } from 'vitest/config';
import tsconfigPaths from 'vite-tsconfig-paths';

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  throw new Error(
    'Falta DATABASE_URL. Ejecuta las pruebas con npm run test:e2e.',
  );
}

let databaseName: string;
try {
  databaseName = decodeURIComponent(new URL(databaseUrl).pathname.slice(1));
} catch {
  throw new Error('DATABASE_URL no es una URL de PostgreSQL válida.');
}

if (databaseName !== 'tw1_experiencia_test') {
  throw new Error(
    `Las pruebas e2e requieren la base tw1_experiencia_test; DATABASE_URL apunta a "${databaseName}".`,
  );
}

export default defineConfig({
  plugins: [tsconfigPaths()],
  test: {
    globals: true,
    root: './',
    include: ['**/*.e2e-spec.ts'],
    fileParallelism: false,
  },
});
