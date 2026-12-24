import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';
import { DEMO, REAL } from '../../playwright.config';

/** Captura cada tela em capturas/ e confere acessibilidade AA e rolagem lateral. */
const TAMANHOS = { computador: { width: 1440, height: 900 }, tablet: { width: 834, height: 1112 }, celular: { width: 390, height: 844 } };
const TELAS: { nome: string; rota: string; abrir?: (p: Page) => Promise<unknown> }[] = [
  { nome: 'inicio', rota: '/' },
  { nome: 'equipe', rota: '/equipe' },
  { nome: 'equipe-nova', rota: '/equipe', abrir: (p) => p.getByRole('button', { name: 'Nova pessoa' }).click() },
  { nome: 'conta', rota: '/', abrir: (p) => p.getByRole('button', { name: /^Conta de/ }).click() },
];

async function conferir(page: Page, arquivo: string) {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(300); // fim das transições
  await page.screenshot({ path: `capturas/${arquivo}.png` });
  const sobra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(sobra, 'rolagem lateral').toBeLessThanOrEqual(0);
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(' | ')}`)).toEqual([]);
}

for (const [tamanho, viewport] of Object.entries(TAMANHOS)) {
  for (const tema of ['claro', 'escuro'] as const) {
    test.describe(`${tamanho} ${tema}`, () => {
      test.use({ viewport, colorScheme: tema === 'claro' ? 'light' : 'dark' });
      test('entrada', async ({ page }) => {
        await page.goto(`${REAL}/entrar`);
        await conferir(page, `entrar-${tamanho}-${tema}`);
        await page.goto(`${DEMO}/entrar`);
        await conferir(page, `entrar-demo-${tamanho}-${tema}`);
      });
      test('painel', async ({ page }) => {
        await page.goto(`${DEMO}/entrar`);
        await page.getByRole('button', { name: 'Entrar como administrador' }).click();
        await page.waitForURL(`${DEMO}/`);
        for (const t of TELAS) {
          await page.goto(DEMO + t.rota);
          await t.abrir?.(page);
          await conferir(page, `${t.nome}-${tamanho}-${tema}`);
        }
      });
    });
  }
}
