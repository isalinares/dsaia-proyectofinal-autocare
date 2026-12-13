import { spawn } from 'node:child_process';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const ROOT_DIR = path.resolve(fileURLToPath(new URL('..', import.meta.url)));
const API_PORT = process.env.PORT ?? '3000';
const API_HOST = process.env.HOST ?? '127.0.0.1';
const WEB_PORT = process.env.WEB_PORT ?? '5173';

function runStep(label, args) {
  return new Promise((resolve, reject) => {
    console.log(`[demo] ${label}...`);
    const child = spawn(process.execPath, args, {
      cwd: ROOT_DIR,
      stdio: 'inherit',
      env: process.env,
    });
    child.on('exit', (code) => {
      if (code === 0) {
        resolve();
      } else {
        reject(new Error(`${label} exited with code ${code}`));
      }
    });
    child.on('error', reject);
  });
}

async function main() {
  await runStep('Ejecutando migraciones SQL', [
    '--env-file-if-exists=.env',
    'src/api/migrate-cli.ts',
  ]);
  await runStep('Cargando datos semilla idempotentes', [
    '--env-file-if-exists=.env',
    'src/api/seed-cli.ts',
  ]);

  console.log('\n============================================================');
  console.log(' AutoCare Preventivo — Modo Demo en Vivo');
  console.log(`  API REST : http://${API_HOST}:${API_PORT}/api/v1/health`);
  console.log(`  Frontend : http://127.0.0.1:${WEB_PORT}`);
  console.log('  Demo User: isabella@autocare.local / AutoCare2026!');
  console.log('============================================================\n');

  const apiProc = spawn(
    process.execPath,
    ['--env-file-if-exists=.env', 'src/api/server.ts'],
    {
      cwd: ROOT_DIR,
      stdio: 'inherit',
      env: {
        ...process.env,
        PORT: API_PORT,
        HOST: API_HOST,
      },
    },
  );

  const viteBin = path.join(ROOT_DIR, 'node_modules', 'vite', 'bin', 'vite.js');
  const webProc = spawn(
    process.execPath,
    [viteBin, '--host', '127.0.0.1', '--port', WEB_PORT, '--bypass-lock'],
    {
      cwd: ROOT_DIR,
      stdio: 'inherit',
      env: {
        ...process.env,
        API_PROXY_TARGET: `http://${API_HOST}:${API_PORT}`,
      },
    },
  );

  let shuttingDown = false;
  const shutdown = (signal) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`\n[demo] Cerrando procesos (${signal})...`);
    if (!apiProc.killed) apiProc.kill('SIGTERM');
    if (!webProc.killed) webProc.kill('SIGTERM');
    setTimeout(() => process.exit(0), 400);
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));

  apiProc.on('exit', (code) => {
    if (!shuttingDown) {
      console.error(`[demo] API terminó inesperadamente con código ${code}`);
      shutdown('API_EXIT');
    }
  });

  webProc.on('exit', (code) => {
    if (!shuttingDown) {
      console.error(`[demo] Vite terminó inesperadamente con código ${code}`);
      shutdown('VITE_EXIT');
    }
  });
}

main().catch((err) => {
  console.error('[demo] Error fatal:', err);
  process.exit(1);
});
