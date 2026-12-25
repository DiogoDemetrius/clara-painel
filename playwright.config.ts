import { defineConfig, devices } from '@playwright/test';

const API = 'http://127.0.0.1:3111';
export const DEMO = 'http://localhost:3112';
export const REAL = 'http://localhost:3113';
export const BANCO = 'test-results-banco/painel.db';

/** `npm run test:dev`: só a demonstração, sem compilar antes. */
const EM_DEV = process.env.EM_DEV === 'true';
const chrome = { ...devices['Desktop Chrome'], channel: 'chrome' };
/** Precisa de `npm run build` antes. Usa o Chrome instalado. */
export default defineConfig({
  testDir: 'testes/telas',
  timeout: EM_DEV ? 60_000 : 25_000,
  fullyParallel: true,
  globalTimeout: 240_000,
  workers: EM_DEV ? 2 : 4,
  grepInvert: EM_DEV ? /@real/ : undefined,
  expect: { timeout: EM_DEV ? 15_000 : 5_000 },
  reporter: 'list',
  use: { ...chrome, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo' },
  webServer: [
    { command: 'node testes/telas/api-falsa.ts', url: `${API}/pronta` },
    { command: `npx next ${EM_DEV ? 'dev' : 'start'} -p 3112`, url: `${DEMO}/api/saude`, env: { MODO_DEMONSTRACAO: 'true' } },
    ...(EM_DEV ? [] : [{
      command: 'rm -rf test-results-banco && npx next start -p 3113',
      url: `${REAL}/api/saude`,
      env: { MODO_DEMONSTRACAO: 'false', GESTAO_URL: `${API}/gestao/v1`, GESTAO_TOKEN: 'token-so-dos-testes', BANCO_ARQUIVO: BANCO, MARCA_NOME: '', MARCA_COR: '', MARCA_LOGO: '' },
    }]),
  ],
});
