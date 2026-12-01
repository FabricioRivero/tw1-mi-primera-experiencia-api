import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const projectDirectory = fileURLToPath(new URL('../', import.meta.url));
const databaseUrl =
  'postgresql://tw1_test_user:tw1_test_password@localhost:5437/tw1_experiencia_test?schema=public';
const environment = {
  ...process.env,
  DATABASE_URL: databaseUrl,
  NODE_ENV: 'test',
};
const prepareOnly = process.argv[2] === '--prepare-only';

if (process.argv.length > 3 || (process.argv.length === 3 && !prepareOnly)) {
  throw new Error('Uso: node scripts/run-e2e.mjs [--prepare-only]');
}

function run(command, args) {
  const result = spawnSync(command, args, {
    cwd: projectDirectory,
    env: environment,
    stdio: 'inherit',
  });

  if (result.error) {
    throw new Error(`No se pudo ejecutar ${command}: ${result.error.message}`);
  }
  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
}

run('docker', [
  'compose',
  '--profile',
  'test',
  'up',
  '-d',
  '--wait',
  'postgres-test',
]);
run(process.execPath, [
  'node_modules/prisma/build/index.js',
  'migrate',
  'deploy',
]);
run(process.execPath, ['node_modules/tsx/dist/cli.mjs', 'prisma/seed.ts']);

if (!prepareOnly) {
  run(process.execPath, [
    'node_modules/vitest/vitest.mjs',
    'run',
    '--config',
    './vitest.config.e2e.ts',
  ]);
}
