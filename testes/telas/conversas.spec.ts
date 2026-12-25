import { expect, type Page, test } from '@playwright/test';
import { REAL } from '../../playwright.config';
import { abrirDemo, criarAdmin, criarSenha, entrar } from './apoio';

const buscar = (p: Page, termo: string) => p.getByLabel('Buscar por nome ou telefone').fill(termo);
const item = (p: Page, nome: string) => p.locator('main').getByRole('link', { name: nome });

test('busca, abre, pausa, filtra e libera sem expor o paciente no endereço', async ({ page }) => {
  const enderecos: string[] = [];
  page.on('request', (r) => enderecos.push(decodeURIComponent(r.url())));
  await abrirDemo(page, '/conversas');
  await buscar(page, 'vilela');
  await expect(page.locator('main').getByRole('listitem')).toHaveCount(1);
  await item(page, 'Marcos Vilela').click();
  const conversa = page.getByRole('region', { name: 'Conversa com Marcos Vilela' });
  await expect(conversa.getByRole('region', { name: 'Mensagens' }).getByRole('listitem').last()).toBeInViewport();
  await expect(item(page, 'Marcos Vilela')).toHaveAttribute('aria-current', 'page');

  await conversa.getByRole('button', { name: 'Pausar Clara' }).click();
  await expect(conversa.getByText('Clara pausada até 11:25.')).toBeVisible();
  await expect(conversa.getByRole('button', { name: 'Liberar Clara' })).toBeFocused();
  await page.getByRole('button', { name: 'Limpar busca' }).click();
  await page.getByRole('button', { name: 'Pausadas', exact: true }).click();
  await expect(item(page, 'Marcos Vilela')).toContainText('Pausada até 11:25');
  await expect(item(page, 'Yara Campos')).toHaveCount(0);

  await conversa.getByRole('button', { name: 'Liberar Clara' }).click();
  await expect(conversa.getByRole('button', { name: 'Pausar Clara' })).toBeVisible();
  await expect(item(page, 'Marcos Vilela')).toHaveCount(0);

  await page.reload();
  await expect(page.getByRole('heading', { name: 'Marcos Vilela' })).toBeVisible();
  await expect(page).toHaveTitle(/^Conversas/);
  expect(enderecos.filter((u) => /vilela|marcos|900000\d{3}/i.test(u))).toEqual([]);
});

test('busca sem resultado, mostrar mais e endereço inválido', async ({ page }) => {
  await abrirDemo(page, '/conversas');
  const itens = page.locator('main').getByRole('listitem');
  await expect(itens).toHaveCount(50);
  await page.getByRole('button', { name: 'Mostrar mais' }).click();
  await expect.poll(() => itens.count()).toBeGreaterThan(60);
  await buscar(page, 'zzzz');
  await expect(page.getByRole('heading', { name: 'Não achei ninguém' })).toBeVisible();
  await page.getByRole('main').getByRole('button', { name: 'Limpar busca' }).last().click();
  await expect(itens).toHaveCount(50);
  await page.goto(`${new URL(page.url()).origin}/conversas/inventado`);
  await expect(page).toHaveURL(/\/conversas$/);
});

test('da agenda para a conversa e de volta', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await abrirDemo(page, '/agenda');
  const c = page.locator('[data-coluna="pediatria"]').getByRole('button', { name: /Confirmada/ }).last();
  const nome = (await c.getAttribute('aria-label'))!.split(', ')[1]!;
  await c.click();
  await page.getByRole('button', { name: 'Ver conversa' }).click();
  await expect(page.getByRole('heading', { level: 1, name: nome })).toBeVisible();
  await page.getByRole('complementary', { name: 'Dados do paciente' }).getByRole('link', { name: /Ver na agenda/ }).first().click();
  await expect(page).toHaveURL(/\/agenda\?data=/);
});

test('no celular, uma tela de cada vez', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await abrirDemo(page, '/conversas');
  await buscar(page, 'Teresa');
  await item(page, 'Teresa Nogueira').click();
  await expect(page.getByRole('heading', { level: 1, name: 'Teresa Nogueira' })).toBeInViewport();
  await expect(page.getByRole('region', { name: 'Mensagens' }).getByRole('listitem').last()).toBeInViewport();
  await expect(page.getByLabel('Buscar por nome ou telefone')).toBeHidden();
  await page.getByRole('button', { name: 'Dados do paciente' }).click();
  await expect(page.getByRole('dialog').getByText('Triagem')).toBeVisible();
  await page.keyboard.press('Escape');
  await page.getByRole('link', { name: 'Voltar para as conversas' }).click();
  await expect(page.getByLabel('Buscar por nome ou telefone')).toHaveValue('Teresa');
});

test('clínica sem conversas e sem login', async ({ page }) => {
  await page.goto(`${REAL}/conversas`);
  await expect(page).toHaveURL(/\/entrar/);
  const senha = criarAdmin('Rita', 'rita@testes.example');
  await entrar(page, 'rita@testes.example', senha);
  await criarSenha(page, senha, 'uma senha bem comprida');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Rita');
  await page.goto(`${REAL}/conversas`);
  await expect(page.getByRole('heading', { name: 'Nenhuma conversa ainda' })).toBeVisible();
});

test('com a conversa pausada, a mensagem sem resposta diz que a equipe atende', async ({ page }) => {
  await abrirDemo(page, '/conversas');
  await buscar(page, 'Denise Carvalho');
  await item(page, 'Denise Carvalho').click();
  const ultima = page.getByRole('region', { name: 'Mensagens' }).getByRole('listitem').last();
  await expect(ultima).toContainText('O CPF certo está no meu cadastro');
  await expect(ultima).toContainText('Equipe atendendo pelo celular');
  await expect(ultima).not.toContainText('Clara:');
});

test('mensagem nova aparece sozinha, e sem sessão vai para o login', async ({ page }) => {
  const senha = criarAdmin('Vivi', 'vivo@testes.example');
  await entrar(page, 'vivo@testes.example', senha);
  await criarSenha(page, senha, 'uma senha bem comprida');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Vivi');
  await page.goto(`${REAL}/conversas`);
  await item(page, '(61) 90000-5555').click();
  await expect(page.getByText(/Resposta 30$/)).toBeInViewport();
  await page.request.get('http://127.0.0.1:3111/chegou-mensagem');
  await expect(page.getByText(/Resposta 31$/)).toBeInViewport({ timeout: 9_000 });
  const r = await page.request.get(`${REAL}/api/novidades`);
  expect(Object.keys(await r.json())).toEqual(['versao']);
  await page.context().clearCookies();
  await expect(page).toHaveURL(/\/entrar/, { timeout: 9_000 });
});

for (const [w, h] of [[1440, 900], [1100, 600], [834, 1112]] as const)
  test(`só as mensagens rolam, nunca a página (${w}x${h})`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await abrirDemo(page, '/conversas');
    for (const nome of ['Marcos Vilela', 'Denise Carvalho']) {
      await buscar(page, nome);
      await item(page, nome).click();
      await expect(page.getByRole('heading', { level: 1, name: nome })).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollHeight - innerHeight)).toBeLessThanOrEqual(0);
    }
    await page.goto(new URL('/agenda', page.url()).href);
    await page.waitForLoadState('networkidle');
    expect(await page.evaluate(() => document.documentElement.scrollHeight - innerHeight)).toBeLessThanOrEqual(0);
  });
