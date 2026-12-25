import { expect, type Page, test } from '@playwright/test';
import { DEMO, REAL } from '../../playwright.config';
import { abrirDemo, criarAdmin, criarSenha, entrar } from './apoio';

/** Uma cópia só deste teste: ele muda a agenda. */
async function entrarComoMedico(p: Page) {
  await p.goto(`${DEMO}/entrar`);
  await p.getByRole('button', { name: 'Entrar como médico' }).click();
  await p.waitForURL(`${DEMO}/meu-dia`);
}
const depois = (p: Page) => p.getByRole('region', { name: 'Depois' }).getByRole('link');

test('@real o médico vê só os próprios pacientes, sem a conversa nem o telefone', async ({ page, browser }) => {
  const senhaAdm = criarAdmin('Rute', 'rute@testes.example');
  await entrar(page, 'rute@testes.example', senhaAdm);
  await criarSenha(page, senhaAdm, 'uma senha bem comprida');
  await page.getByRole('link', { name: 'Equipe' }).click();
  await page.getByRole('button', { name: 'Nova pessoa' }).click();
  await page.getByLabel('Nome').fill('Lia Campos');
  await page.getByLabel('E-mail').fill('medica@testes.example');
  await page.getByRole('radio', { name: /^Médico/ }).check();
  await page.getByLabel('Quem é na lista de médicos').selectOption({ label: 'Nutrologia' });
  await page.getByRole('button', { name: 'Criar acesso' }).click();
  const senha = (await page.getByTestId('senha-provisoria').textContent())!;

  const contexto = await browser.newContext();
  const medica = await contexto.newPage();
  const textos: Promise<string>[] = [];
  medica.on('response', (r) => { if (r.url().startsWith(REAL) && !r.url().endsWith('/api/avisos')) textos.push(r.text().catch(() => '')); });
  await entrar(medica, 'medica@testes.example', senha);
  await criarSenha(medica, senha, 'outra senha comprida');
  await expect(medica).toHaveURL(`${REAL}/meu-dia`);
  await expect(medica.getByRole('region', { name: 'Em atendimento' })).toContainText('Paciente Dela');
  await expect(medica.getByRole('article')).toContainText('Quer emagrecer com saúde.');
  await expect(medica.getByText('exame.pdf')).toBeVisible();
  await expect(medica.getByText(/voz\.ogg|recibo\.pdf/)).toHaveCount(0);

  // Nenhuma tela da recepção abre, nem pelo endereço.
  for (const r of ['/', '/agenda', '/conversas', '/pedidos', '/equipe', '/medicos', '/alertas', '/auditoria']) {
    await medica.goto(REAL + r);
    await expect(medica, r).toHaveURL(`${REAL}/meu-dia`);
  }
  // O arquivo dela abre; o áudio, o que a recepção mandou e o de outro paciente, não.
  const src = (await medica.getByRole('link', { name: /exame\.pdf/ }).getAttribute('href'))!;
  const status = async (rota: string) => (await contexto.request.get(REAL + rota, { maxRedirects: 0 })).status();
  expect(await status(src)).toBe(200);
  for (const id of ['11', '13', '14', '99']) expect(await status(src.replace(/12$/, id)), id).toBe(404);
  expect((await contexto.request.post(`${REAL}/api/anexos`, { multipart: { telefone: '5561900006666' }, maxRedirects: 0 })).status()).toBe(303);
  // Consulta de colega não abre pelo endereço.
  await medica.goto(`${REAL}/meu-dia/alheia`);
  await expect(medica.getByText('Esta consulta saiu do lugar')).toBeVisible();

  await medica.goto(`${REAL}/meu-dia`);
  await medica.getByRole('button', { name: 'Compareceu' }).click();
  await expect(medica.getByRole('region', { name: 'Já passaram' })).toContainText('Paciente Dela');
  await medica.goto(`${REAL}/bloquear`);
  const meus = medica.getByRole('region', { name: 'Meus bloqueios' });
  await expect(meus.getByRole('listitem')).toHaveCount(1); // o da clínica não é dela
  await meus.getByRole('button', { name: /^Remover Curso/ }).click();
  await expect(medica.getByText('Bloqueio removido')).toBeVisible();
  await medica.getByText('Escolher outro dia e horário').click();
  await medica.getByRole('button', { name: 'Bloquear esse período' }).click();
  await expect(medica.getByText(/2 consultas continuam marcadas/)).toBeVisible();
  const feito = (await (await contexto.request.get('http://127.0.0.1:3111/feito-pela-medica')).json()) as [string, string, Record<string, unknown>][];
  expect(feito.map(([m, r]) => `${m} ${r}`)).toEqual(['POST /consultas/dela/presenca', 'DELETE /bloqueios/meu?medico_id=principal', 'POST /bloqueios']);
  expect(feito[2]![2]).toMatchObject({ medico_id: 'principal', titulo: 'Indisponível', dia_inteiro: false });

  const tudo = (await Promise.all(textos)).join('');
  expect(tudo.length).toBeGreaterThan(5000);
  expect(tudo.match(/6190000\D?6666|segredo contado|Paciente Alheio|o que falou no áudio/g)).toBeNull();

  // Tirar o perfil vale na hora.
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Opções de Lia Campos' }).click();
  await page.getByRole('menuitem', { name: 'Mudar perfil' }).click();
  await page.getByRole('radio', { name: /^Recepção/ }).check();
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByText('Acesso de Lia Campos atualizado.')).toBeVisible();
  await medica.goto(`${REAL}/meu-dia`);
  await expect(medica).toHaveURL(`${REAL}/`);
  await contexto.close();
});

test('no celular: do próximo paciente ao preparo, à foto e de volta', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await entrarComoMedico(page);
  const nome = await depois(page).first().innerText();
  await depois(page).first().click();
  await expect(page.getByRole('heading', { level: 1, name: nome })).toBeVisible();
  expect(page.url()).not.toMatch(/\d{8}/); // nenhum telefone no endereço
  await expect(page.getByRole('heading', { name: 'Por que vem' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Compareceu' })).toBeDisabled(); // ainda não começou
  await page.getByRole('button', { name: /^Ampliar foto/ }).first().click();
  await expect(page.getByRole('dialog').getByRole('img')).toBeVisible();
  await page.keyboard.press('Escape');
  await page.getByRole('link', { name: 'Voltar para o meu dia' }).click();
  await expect(depois(page).first()).toBeVisible();
});

test('bloqueia pelo atalho, vê na semana e remove', async ({ page }) => {
  await entrarComoMedico(page);
  await page.getByRole('link', { name: 'Bloquear agenda' }).click();
  await page.getByText('Hoje à tarde', { exact: true }).click();
  await expect(page.getByRole('status').filter({ hasText: /marcadas? nesse horário/ })).toBeVisible();
  await page.getByLabel('Motivo, se quiser').fill('Banca de residência');
  await page.getByRole('button', { name: 'Bloquear hoje à tarde' }).click();
  await expect(page.getByText('Agenda bloqueada', { exact: true })).toBeVisible();
  const linha = page.getByRole('region', { name: 'Meus bloqueios' }).getByRole('listitem').filter({ hasText: 'Banca de residência' });
  await expect(linha).toBeVisible();
  await page.getByRole('link', { name: 'Minha semana' }).click();
  await expect(page.getByText(/Banca de residência às 13:00/)).toBeVisible();
  await page.goBack();
  await linha.getByRole('button').click();
  await expect(linha).toHaveCount(0);
});

test('quem administra e também atende tem as duas áreas', async ({ page }) => {
  await page.goto(`${DEMO}/entrar`);
  await page.getByRole('button', { name: 'Entrar como administrador' }).click();
  await page.waitForURL(`${DEMO}/`);
  await expect(page.getByRole('link', { name: 'Meu dia' })).toHaveCount(0);
  await page.goto(`${DEMO}/meu-dia`);
  await expect(page).toHaveURL(`${DEMO}/`);
  await page.getByRole('link', { name: 'Equipe', exact: true }).click();
  await page.getByRole('button', { name: 'Opções de Marcelo Tavares' }).click();
  await page.getByRole('menuitem', { name: 'Também atendo pacientes' }).click();
  await page.getByLabel('Também atende pacientes?').selectOption({ label: 'Dr. Caio Menezes' });
  await page.getByRole('button', { name: 'Salvar' }).click();
  await page.getByRole('link', { name: 'Meu dia' }).click();
  await expect(page.getByRole('heading', { name: 'Bom dia, Dr. Caio' })).toBeVisible();
  await page.getByRole('link', { name: 'Agenda', exact: true }).click();
  await expect(page).toHaveURL(`${DEMO}/agenda`);
});

test('recepção não entra na área do médico', async ({ page }) => {
  await abrirDemo(page, '/', 'recepção');
  for (const r of ['/meu-dia', '/minha-semana', '/bloquear']) { await page.goto(DEMO + r); await expect(page).toHaveURL(`${DEMO}/`); }
});
