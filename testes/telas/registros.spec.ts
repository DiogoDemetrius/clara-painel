import { expect, test } from '@playwright/test';
import { DEMO, REAL } from '../../playwright.config';
import { abrirDemo, criarAdmin, criarSenha, entrar } from './apoio';

test('alertas e auditoria não mandam dado de paciente ao navegador', async ({ page }) => {
  const senha = criarAdmin('Nina', 'adm@testes.example');
  await entrar(page, 'adm@testes.example', senha);
  await criarSenha(page, senha, 'uma senha bem comprida');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Nina');
  await expect(page.getByRole('link', { name: /alertas da Clara/ })).toHaveCount(0); // o único é antigo

  const html = [await (await page.goto(`${REAL}/auditoria`))!.text()];
  await expect(page.getByText('Abriu uma conversa, final 4444')).toBeVisible();
  await expect(page.getByText('Buscou conversas, termo oculto (2 vezes')).toBeVisible();
  await page.getByRole('button', { name: 'Só mudanças' }).click();
  await expect(page.getByText('Abriu uma conversa')).toHaveCount(0);
  await expect(page.getByRole('listitem').filter({ hasText: 'Cancelou uma consulta' })).toContainText('Não concluído');
  await page.getByLabel('Pessoa').selectOption('bia@testes.example');
  await expect(page.locator('main').getByRole('listitem')).toHaveCount(1);

  html.push(await (await page.goto(`${REAL}/alertas`))!.text());
  await expect(page.getByRole('heading', { name: 'Uma mensagem não foi enviada' })).toBeVisible();
  await page.getByText('Detalhe técnico').first().click();
  await expect(page.getByText('numero •••4444 recusado')).toBeVisible();
  for (const h of html) { expect(h.length).toBeGreaterThan(1000); expect(h).not.toMatch(/6190000\D?4444|Souza/); }
});

test('recepção não entra em alertas nem auditoria', async ({ page }) => {
  await abrirDemo(page, '/', 'recepção');
  await expect(page.getByRole('link', { name: 'Auditoria' })).toHaveCount(0);
  for (const r of ['/alertas', '/auditoria']) { await page.goto(DEMO + r); await expect(page).toHaveURL(`${DEMO}/`); }
});

test('na demonstração, o que a pessoa faz aparece na auditoria, pelo menu do celular', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await abrirDemo(page, '/conversas');
  await page.getByLabel('Buscar por nome ou telefone').fill('Tozzi');
  await page.locator('main').getByRole('link', { name: 'Leandro Tozzi' }).click();
  await page.getByRole('button', { name: 'Pausar Clara' }).click();
  await page.getByRole('button', { name: 'Liberar Clara' }).click();
  await expect(page.getByRole('button', { name: 'Pausar Clara' })).toBeVisible();
  await page.getByRole('button', { name: 'Mais' }).click();
  await page.getByRole('menuitem', { name: 'Auditoria' }).click();
  await page.getByRole('button', { name: 'Só mudanças' }).click();
  await expect(page.getByText('Liberou a Clara, final 0868').first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'Mais, em Auditoria' })).toBeVisible();
});
