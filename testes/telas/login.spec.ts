import { execFileSync } from 'node:child_process';
import { expect, type Page, test } from '@playwright/test';
import { BANCO, DEMO, REAL } from '../../playwright.config';

const criarAdmin = (nome: string, email: string) =>
  /acesso: (\S+)/.exec(execFileSync('node', ['scripts/usuario.ts', nome, email, 'admin'], { env: { ...process.env, BANCO_ARQUIVO: BANCO }, encoding: 'utf8' }))![1]!;

async function entrar(p: Page, email: string, senha: string) {
  await p.goto(`${REAL}/entrar`);
  await p.getByLabel('E-mail').fill(email);
  await p.getByLabel('Senha', { exact: true }).fill(senha);
  await p.getByRole('button', { name: 'Entrar' }).click();
}
async function criarSenha(p: Page, provisoria: string, nova: string) {
  await expect(p.getByRole('heading', { name: 'Crie a sua senha' })).toBeVisible();
  await p.getByLabel('Senha provisória').fill(provisoria);
  await p.getByLabel('Senha nova', { exact: true }).fill(nova);
  await p.getByLabel('Repita a senha nova').fill(nova);
  await p.getByRole('button', { name: 'Salvar senha' }).click();
}

test('sem login, nada do painel aparece', async ({ page }) => {
  for (const rota of ['/', '/equipe', '/trocar-senha']) {
    await page.goto(REAL + rota);
    await expect(page).toHaveURL(`${REAL}/entrar`);
  }
  await expect(page.getByText('Clínica dos Testes')).toBeVisible();
  await expect(page.getByRole('button', { name: /como administrador/ })).toHaveCount(0);
});

test('primeiro acesso, equipe, perfil e saída', async ({ page, browser }) => {
  const textos: Promise<string>[] = [];
  page.on('response', (r) => { if (r.url().startsWith(REAL)) textos.push(r.text().catch(() => '')); });
  const provisoria = criarAdmin('Ana Souza', 'ana@testes.com');
  await entrar(page, 'ana@testes.com', 'senha errada aqui');
  await expect(page.getByText('E-mail ou senha não conferem.')).toBeVisible();
  await entrar(page, 'ana@testes.com', provisoria);
  await expect(page).toHaveURL(`${REAL}/trocar-senha`);
  await page.goto(`${REAL}/equipe`);
  await expect(page).toHaveURL(`${REAL}/trocar-senha`);
  await criarSenha(page, provisoria, 'girassol na janela');
  await expect(page.getByRole('heading', { name: /Ana$/ })).toBeVisible();
  await expect(page.getByText('Nutrologia')).toBeVisible();

  const cookie = (await page.context().cookies()).find((c) => c.name === '__Host-sessao');
  expect(cookie).toMatchObject({ httpOnly: true, secure: true, sameSite: 'Lax' });

  await page.getByRole('link', { name: 'Equipe' }).click();
  await page.getByRole('button', { name: 'Nova pessoa' }).click();
  await page.getByLabel('Nome').fill('Bia Ramos');
  await page.getByLabel('E-mail').fill('bia@testes.com');
  await page.getByRole('button', { name: 'Criar acesso' }).click();
  const senhaDaBia = (await page.getByTestId('senha-provisoria').textContent())!;
  await page.keyboard.press('Escape');
  await expect(page.getByText('Bia Ramos')).toBeVisible();

  const outro = await browser.newPage();
  await entrar(outro, 'bia@testes.com', senhaDaBia);
  await criarSenha(outro, senhaDaBia, 'cadeira de balanço');
  await expect(outro.getByRole('heading', { name: /Bia$/ })).toBeVisible();
  await expect(outro.getByRole('link', { name: 'Equipe' })).toHaveCount(0);
  await outro.goto(`${REAL}/equipe`);
  await expect(outro).toHaveURL(`${REAL}/`);

  await page.getByRole('button', { name: 'Opções de Bia Ramos' }).click();
  await page.getByRole('menuitem', { name: 'Tirar acesso' }).click();
  await page.getByRole('button', { name: 'Tirar acesso' }).click();
  await expect(page.getByText('Sem acesso')).toBeVisible();
  await outro.reload();
  await expect(outro).toHaveURL(`${REAL}/entrar`);
  await outro.close();

  await page.getByRole('button', { name: 'Conta de Ana Souza' }).click();
  await page.getByRole('menuitem', { name: 'Sair' }).click();
  await expect(page).toHaveURL(`${REAL}/entrar`);
  await page.goto(REAL);
  await expect(page).toHaveURL(`${REAL}/entrar`);
  expect((await Promise.all(textos)).join('')).not.toContain('token-so-dos-testes');
});

test('bloqueia depois de muitas tentativas', async ({ page }) => {
  await page.goto(`${REAL}/entrar`);
  for (let i = 0; i < 6; i++) {
    await page.getByLabel('E-mail').fill('alguem@testes.com');
    await page.getByLabel('Senha', { exact: true }).fill(`tentativa ${i}`);
    const resposta = page.waitForResponse((r) => r.request().method() === 'POST');
    await page.getByRole('button', { name: 'Entrar' }).click();
    await (await resposta).finished();
    await expect(page.getByRole('button', { name: 'Entrar' })).toBeEnabled();
  }
  await expect(page.getByText(/Muitas tentativas/)).toBeVisible();
});

test('o tema escolhido vale depois de recarregar, sem erro no console', async ({ page }) => {
  const erros: string[] = [];
  page.on('console', (m) => m.type() === 'error' && erros.push(m.text()));
  page.on('pageerror', (e) => erros.push(e.message));
  await page.goto(`${DEMO}/entrar`);
  await page.getByRole('button', { name: 'Entrar como recepção' }).click();
  await page.getByRole('button', { name: /^Conta de/ }).focus();
  await page.keyboard.press('Enter');
  await page.getByRole('menuitemradio', { name: 'Escuro' }).click();
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'escuro');
  expect(erros).toEqual([]);
});
