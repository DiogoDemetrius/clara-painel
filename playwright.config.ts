import { defineConfig, devices } from '@playwright/test';

const API = 'http://127.0.0.1:3111';
export const DEMO = 'http://localhost:3112';
export const REAL = 'http://localhost:3113';
export const BANCO = 'test-results-banco/painel.db';

const chrome = { ...devices['Desktop Chrome'], channel: 'chrome' };
/** Precisa de `npm run build` antes. Usa o Chrome instalado. */
export default defineConfig({
  testDir: 'testes/telas',
  timeout: 25_000,
  fullyParallel: true,
  globalTimeout: 240_000,
  workers: 4,
  reporter: 'list',
  use: { ...chrome, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo' },
  webServer: [
    { command: 'node testes/telas/api-falsa.ts', url: `${API}/pronta` },
    { command: 'npx next start -p 3112', url: `${DEMO}/api/saude`, env: { MODO_DEMONSTRACAO: 'true' } },
    {
      command: 'rm -rf test-results-banco && npx next start -p 3113',
      url: `${REAL}/api/saude`,
      env: { MODO_DEMONSTRACAO: 'false', GESTAO_URL: `${API}/gestao/v1`, GESTAO_TOKEN: 'token-so-dos-testes', BANCO_ARQUIVO: BANCO, MARCA_NOME: '', MARCA_COR: '', MARCA_LOGO: '' },
    },
  ],
});
