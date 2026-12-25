import { expect, type Page, test } from '@playwright/test';
import { REAL } from '../../playwright.config';
import { abrirDemo, criarAdmin, criarSenha, entrar } from './apoio';

// Microfone de mentira do próprio Chrome.
test.use({ launchOptions: { args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] } });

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

test('clínica sem conversas e sem login @real', async ({ page }) => {
  await page.goto(`${REAL}/conversas`);
  await expect(page).toHaveURL(/\/entrar/);
  const senha = criarAdmin('Rita', 'rita@testes.example');
  await entrar(page, 'rita@testes.example', senha);
  await criarSenha(page, senha, 'uma senha bem comprida');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Rita');
  await page.goto(`${REAL}/conversas`);
  await expect(page.getByRole('heading', { name: 'Nenhuma conversa ainda' })).toBeVisible();
});

test('responde ao paciente: pausa a Clara, mostra a situação e recebe a resposta', async ({ page }) => {
  await abrirDemo(page, '/conversas');
  await buscar(page, 'Marcos Vilela');
  await item(page, 'Marcos Vilela').click();
  const campo = page.getByLabel('Mensagem para Marcos Vilela');
  const mensagens = page.getByRole('region', { name: 'Mensagens' });
  await expect(page.getByText('Se você responder, a Clara para nesta conversa.')).toBeVisible();
  await campo.press('Enter');
  await campo.fill('Oi, Marcos!');
  await campo.press('Shift+Enter');
  await campo.pressSequentially('Aqui é da recepção');
  await campo.press('Enter');
  await expect(campo).toHaveValue('');
  await expect(campo).toBeFocused();
  await expect(mensagens.getByText('Aqui é da recepção')).toHaveCount(1);
  await expect(mensagens.getByText('Aqui é da recepção')).toBeInViewport();
  await expect(page.getByText(/Clara pausada até/)).toBeVisible();
  await expect(mensagens.getByRole('listitem').filter({ hasText: 'Aqui é da recepção' }).getByRole('img', { name: 'Lida' })).toBeVisible({ timeout: 9_000 });
  await expect(mensagens.getByRole('listitem').last()).toContainText('Paciente', { timeout: 12_000 });
  await page.getByRole('button', { name: 'Limpar busca' }).click();
  await page.getByRole('button', { name: 'Aguardando', exact: true }).click();
  await expect(item(page, 'Marcos Vilela')).toContainText('Esperando a equipe');
});

test('o rascunho não se perde ao trocar de conversa', async ({ page }) => {
  await abrirDemo(page, '/conversas');
  await buscar(page, 'Denise Carvalho');
  await item(page, 'Denise Carvalho').click();
  await page.getByLabel('Mensagem para Denise Carvalho').fill('Já corrijo o recibo');
  await buscar(page, 'Marcos Vilela');
  await item(page, 'Marcos Vilela').click();
  await expect(page.getByLabel('Mensagem para Marcos Vilela')).toHaveValue('');
  await buscar(page, 'Denise Carvalho');
  await item(page, 'Denise Carvalho').click();
  await expect(page.getByLabel('Mensagem para Denise Carvalho')).toHaveValue('Já corrijo o recibo');
});

test('depois de cancelar, o aviso ao paciente já vem escrito', async ({ page }) => {
  await abrirDemo(page, '/agenda');
  const c = page.locator('main').getByRole('button', { name: /Confirmada/ }).last();
  const nome = (await c.getAttribute('aria-label'))!.split(', ')[1]!;
  await page.waitForLoadState('networkidle'); // em desenvolvimento, a página aparece antes de aceitar cliques
  await c.click();
  await page.getByRole('button', { name: 'Cancelar consulta' }).click();
  await page.getByRole('dialog', { name: 'Cancelar esta consulta?' }).getByRole('button', { name: 'Cancelar consulta' }).click();
  await page.getByRole('button', { name: 'Avisar', exact: true }).click();
  await expect(page.getByLabel(`Mensagem para ${nome}`)).toHaveValue(new RegExp(`${nome.split(' ')[0]}.*foi cancelada`));
});

test('ao vivo: mensagem nova, antigas, falhas de envio e fim da sessão @real', async ({ page }) => {
  const senha = criarAdmin('Vivi', 'vivo@testes.example');
  await entrar(page, 'vivo@testes.example', senha);
  await criarSenha(page, senha, 'uma senha bem comprida');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Vivi');
  const ligou = page.waitForResponse((r) => r.url().endsWith('/api/avisos'));
  await page.goto(`${REAL}/conversas`);
  expect((await ligou).headers()['content-type']).toContain('text/event-stream');
  await item(page, '(61) 90000-5555').click();
  const mensagens = page.getByRole('region', { name: 'Mensagens' });
  await expect(mensagens.getByText(/Resposta 130$/)).toBeInViewport();
  await page.request.get('http://127.0.0.1:3111/chegou-mensagem');
  await expect(mensagens.getByText(/Mensagem 131$/)).toBeInViewport({ timeout: 3_000 });

  // As antigas entram em cima sem tirar do lugar o que se lia.
  await mensagens.evaluate((e) => { e.scrollTop = 0; });
  await expect(mensagens.getByText(/Resposta 32$/)).toBeInViewport();
  await page.getByRole('button', { name: 'Ver mensagens anteriores' }).click();
  await expect(mensagens.getByText(/Mensagem 1$/)).toBeAttached();
  await expect(mensagens.getByText(/Resposta 32$/)).toBeInViewport();
  await expect(page.getByRole('button', { name: 'Ver mensagens anteriores' })).toHaveCount(0);
  await page.request.get('http://127.0.0.1:3111/chegou-mensagem');
  await page.getByRole('button', { name: 'Mensagem nova' }).click();
  await expect(mensagens.getByText(/Mensagem 132$/)).toBeInViewport();
  await expect(mensagens.getByText(/Mensagem 1$/)).toBeAttached();

  // Falha antes de sair daqui e falha no WhatsApp: as duas deixam tentar de novo.
  const campo = page.getByLabel(/^Mensagem para/);
  for (const [texto, motivo] of [['desligado', 'O WhatsApp da clínica está desligado.'], ['recusada', 'O WhatsApp não aceitou.']] as const) {
    await campo.fill(texto);
    await page.getByRole('button', { name: 'Enviar', exact: true }).click();
    await expect(mensagens.getByRole('alert')).toContainText(motivo);
    await page.screenshot({ path: `capturas/conversa-falha-${texto}.png` });
    await mensagens.getByRole('button', { name: 'Tentar de novo' }).click();
    await expect(mensagens.getByRole('alert')).toHaveCount(0);
    await expect(mensagens.getByText(texto, { exact: true })).toHaveCount(1);
  }
  await expect(mensagens.getByText('Vivi', { exact: false }).last()).toBeVisible();

  // Arquivo pela API: chega inteiro, e um HTML nunca abre dentro do painel.
  await page.locator('input[type=file]').setInputFiles({ name: 'pagina.html', mimeType: 'text/html', buffer: Buffer.from('<script>alert(1)</script>') });
  await page.getByRole('button', { name: 'Enviar', exact: true }).click();
  const link = mensagens.getByRole('link', { name: /pagina\.html/ });
  await expect(link).toHaveAttribute('href', /^\/api\/arquivos\/[\w-]+\/\d+$/);
  const arquivo = await page.request.get(new URL((await link.getAttribute('href'))!, page.url()).href);
  expect([await arquivo.text(), arquivo.headers()['content-type'], arquivo.headers()['content-disposition']]).toEqual(['<script>alert(1)</script>', 'application/octet-stream', 'attachment']);
  await page.locator('input[type=file]').setInputFiles({ name: 'grande.pdf', mimeType: 'application/pdf', buffer: Buffer.alloc(1024 * 1024 + 1) });
  await expect(page.getByText('Passa de 1 MB: grande.pdf')).toBeVisible();

  // Voz vai sem legenda, senão a API recusa.
  await page.getByRole('button', { name: 'Gravar áudio' }).click();
  await expect(page.getByText('0:01', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Enviar áudio' }).click();
  await expect(mensagens.locator('audio')).toHaveAttribute('src', /^\/api\/arquivos\//);
  await expect(mensagens.getByRole('alert')).toHaveCount(0);

  await page.context().clearCookies();
  await page.request.get('http://127.0.0.1:3111/chegou-mensagem');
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
