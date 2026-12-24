import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const de = (p: string) => fileURLToPath(new URL(p, import.meta.url));
export default defineConfig({
  resolve: { alias: { '@': de('./src'), 'server-only': de('./testes/vazio.ts') } },
  test: { include: ['testes/unidade/**/*.test.ts'] },
});
