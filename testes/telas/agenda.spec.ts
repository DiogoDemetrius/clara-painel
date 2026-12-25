import { expect, type Locator, type Page, test } from '@playwright/test';
import { REAL } from '../../playwright.config';
import { abrirDemo, criarAdmin, criarSenha, entrar } from './apoio';

test.use({ viewport: { width: 1440, height: 1000 } });
const painel = (p: Page) => p.getByRole('dialog');
const horarios = (p: Page) => painel(p).getByRole('button', { name: /^\d\d:\d\d$/ });
const coluna = (p: Page, id: string) => p.locator(`[data-coluna="${id}"]`);

/** Vai para um dia útil adiante, em que dá para mexer sem disputar com outros testes. */
async function avancar(p: Page, dias: number) {
  await p.getByRole('heading', { level: 1 }).getByRole('button').click();
  await p.getByRole('dialog').getByRole('button', { name: /, hoje$/ }).focus();
  for (let i = 0; i < dias; i++) await p.keyboard.press('ArrowRight');
  await p.keyboard.press('Enter');
  await expect(coluna(p, 'dermatologia')).toBeVisible();
}
async function nomeDe(l: Locator) {
  const [hora, nome] = (await l.getAttribute('aria-label'))!.split(', ') as [string, string];
  return { hora, nome };
}

test('confirma, desfaz presença e cancela', async ({ page }) => {
  await abrirDemo(page, '/agenda');
  const c = coluna(page, 'ortopedia').getByRole('button', { name: /Aguardando|Remarcada/ }).last();
  const { nome } = await nomeDe(c);
  await c.click();
  await painel(page).getByRole('button', { name: 'Confirmar presença' }).click();
  await expect(painel(page).getByText('Confirmada')).toBeVisible();
  await painel(page).getByRole('button', { name: 'Cancelar consulta' }).click();
  await page.getByRole('dialog', { name: 'Cancelar esta consulta?' }).getByRole('button', { name: 'Cancelar consulta' }).click();
  await expect(coluna(page, 'ortopedia').getByRole('button', { name: nome })).toHaveCount(0);

  const passada = coluna(page, 'cardiologia').getByRole('button', { name: /^0[89]:/ }).first();
  await passada.click();
  const veio = painel(page).getByRole('button', { name: 'Compareceu' });
  const antes = await veio.getAttribute('aria-pressed');
  await veio.click();
  await expect(veio).toHaveAttribute('aria-pressed', antes === 'true' ? 'false' : 'true');
  await expect(painel(page).getByRole('button', { name: 'Confirmar presença' })).toHaveCount(0);
});

test('marca com paciente encontrado na busca, pelo teclado', async ({ page }) => {
  await abrirDemo(page, '/agenda');
  await page.getByRole('button', { name: 'Nova consulta' }).focus();
  await page.keyboard.press('Enter');
  await page.getByLabel('Nome do paciente').pressSequentially('sonia');
  await expect(page.getByRole('option', { name: /Sônia Ribeiro/ })).toBeVisible();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(page.getByLabel('Telefone com DDD')).toHaveValue(/^\(61\)/);
  await page.getByLabel('Médico', { exact: true }).selectOption('pediatria');
  // Um dia mais livre, daqui a três semanas.
  await painel(page).getByRole('grid').locator('button[tabindex="0"]').focus();
  for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await horarios(page).first().click();
  await painel(page).getByRole('button', { name: /^Marcar para/ }).click();
  await expect(page.getByText('Consulta marcada', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Ver', exact: true }).click();
  await expect(coluna(page, 'pediatria').getByRole('button', { name: /Sônia Ribeiro, Aguardando/ }).first()).toBeVisible();
});

test('avisa quando o telefone já é de outra pessoa', async ({ page }) => {
  await abrirDemo(page, '/agenda');
  await page.getByRole('button', { name: 'Nova consulta' }).click();
  await page.getByLabel('Nome do paciente').fill('Outra Pessoa');
  await page.getByLabel('Telefone com DDD').fill('61 90000-0101');
  await page.keyboard.press('Tab');
  await page.getByRole('button', { name: 'Usar Beatriz' }).click();
  await expect(page.getByLabel('Nome do paciente')).toHaveValue('Beatriz Antunes');
});

test('arrasta para remarcar, só em horário livre, e Esc desiste', async ({ page }) => {
  await abrirDemo(page, '/agenda');
  await avancar(page, 14);
  const col = coluna(page, 'dermatologia');
  const c = col.getByRole('button', { name: /Aguardando|Remarcada|Confirmada/ }).first();
  const { nome, hora } = await nomeDe(c);
  await c.scrollIntoViewIfNeeded();
  const pegar = async () => {
    const b = (await c.boundingBox())!;
    await page.mouse.move(b.x + 40, b.y + 10);
    await page.mouse.down();
    await page.mouse.move(b.x + 60, b.y + 30, { steps: 4 });
    await expect(col.locator('[data-livre]').first()).toBeVisible();
  };
  await pegar();
  await page.screenshot({ path: 'capturas/agenda-arrastar.png' });
  await page.keyboard.press('Escape');
  await expect(col.locator('[data-livre]')).toHaveCount(0);
  await page.mouse.up();
  await expect(page.getByRole('dialog')).toHaveCount(0);

  await pegar();
  const livre = col.locator('[data-livre]').first();
  const novo = (await livre.textContent())!;
  const alvo = (await livre.boundingBox())!;
  await page.mouse.move(alvo.x + 40, alvo.y + 12, { steps: 6 });
  await page.mouse.up();
  await expect(page.getByRole('dialog', { name: 'Remarcar consulta?' })).toContainText(nome);
  await page.getByRole('dialog').getByRole('button', { name: 'Remarcar' }).click();
  await expect(col.getByRole('button', { name: `${novo}, ${nome}, Remarcada` })).toBeVisible();
  await expect(col.getByRole('button', { name: `${hora}, ${nome}` })).toHaveCount(0);
});

test('bloqueia a clínica toda, avisa das consultas e remove', async ({ page }) => {
  await abrirDemo(page, '/agenda');
  await avancar(page, 21);
  await page.getByRole('button', { name: 'Bloquear horário' }).click();
  await page.getByLabel('Motivo').fill('Dedetização');
  await page.getByLabel('O dia inteiro').check();
  await painel(page).getByRole('button', { name: 'Bloquear' }).click();
  await expect(painel(page).getByText(/continua/)).toBeVisible();
  await painel(page).getByRole('button', { name: 'Ver na agenda' }).click();
  const blocos = page.getByRole('button', { name: /^Bloqueio: Dedetização/ });
  await expect(blocos.first()).toBeVisible();
  expect(await blocos.count()).toBeGreaterThan(2);
  await blocos.first().click({ position: { x: 20, y: 8 } });
  await expect(painel(page).getByText('Clínica toda')).toBeVisible();
  await painel(page).getByRole('button', { name: 'Remover bloqueio' }).click();
  await expect(blocos).toHaveCount(0);
});

test('clicar num espaço livre já sugere o horário', async ({ page }) => {
  await abrirDemo(page, '/agenda');
  await avancar(page, 28);
  await page.getByRole('button', { name: 'Nova consulta' }).click();
  const hora = (await horarios(page).last().textContent())!;
  await page.keyboard.press('Escape');
  const col = coluna(page, 'dermatologia');
  const min = Number(hora.slice(0, 2)) * 60 + Number(hora.slice(3)) + 15 - 480;
  await col.click({ position: { x: 60, y: min * 1.25 } });
  await expect(painel(page).getByRole('button', { name: `Marcar para ${hora}` })).toBeVisible();
});

test('com a API: 409 recarrega os horários e o erro de uma parte não derruba a tela', async ({ page }) => {
  const provisoria = criarAdmin('Caio Lins', 'caio@testes.com');
  await entrar(page, 'caio@testes.com', provisoria);
  await criarSenha(page, provisoria, 'janela aberta ao sol');
  await expect(page.getByText('consultas hoje')).toBeVisible();
  await expect(page.getByText('Sem resposta agora')).toBeVisible();

  await page.getByRole('link', { name: 'Agenda', exact: true }).click();
  await page.getByRole('button', { name: 'Nova consulta' }).click();
  await page.getByLabel('Nome do paciente').fill('Pessoa Teste');
  await page.getByLabel('Telefone com DDD').fill('(61) 99999-0142');
  await horarios(page).filter({ hasText: '09:00' }).click();
  await painel(page).getByRole('button', { name: 'Marcar para 09:00' }).click();
  await expect(painel(page).getByText(/Alguém acabou de pegar/)).toBeVisible();
  await expect(horarios(page)).toHaveText(['10:00', '11:00']);
  await horarios(page).first().click();
  await painel(page).getByRole('button', { name: 'Marcar para 10:00' }).click();
  await expect(page.getByText('Consulta marcada', { exact: true })).toBeVisible();

  await page.goto(`${REAL}/agenda?data=2030-01-01`);
  await expect(page.getByText('Não deu para abrir a agenda')).toBeVisible();
  expect(page.url()).not.toContain('99999');
});

test.describe('celular', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });
  test('a agenda vira lista do dia', async ({ page }) => {
    await abrirDemo(page, '/agenda');
    await expect(page.getByText('Agora, 10:25')).toBeVisible();
    await expect(page.locator('[data-coluna]').first()).toBeHidden();
    await page.locator('main li').getByRole('button').last().tap();
    await expect(painel(page)).toBeVisible();
    await page.getByRole('button', { name: 'Fechar' }).tap();
    const titulo = await page.getByRole('heading', { level: 1 }).textContent();
    await page.getByRole('button', { name: 'Próxima semana' }).tap();
    await expect(page.getByRole('heading', { level: 1 })).not.toHaveText(titulo!);
    await page.getByRole('button', { name: 'Hoje' }).tap();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(titulo!);
  });
});

test('se a agenda rola no meio do clique numa consulta, não abre uma consulta nova', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await abrirDemo(page, '/agenda');
  await page.waitForLoadState('networkidle');
  const consulta = page.locator('main').getByRole('button', { name: /Confirmada/ }).last();
  await consulta.scrollIntoViewIfNeeded();
  await consulta.hover();
  await page.mouse.down();
  const rolou = await consulta.evaluate((e) => { let p = e.parentElement!; while (!/auto|scroll/.test(getComputedStyle(p).overflowY)) p = p.parentElement!; const antes = p.scrollTop; p.scrollTop = 0; return antes; });
  expect(rolou).toBeGreaterThan(20);
  await page.mouse.up();
  await page.waitForTimeout(400);
  await expect(page.getByRole('dialog', { name: 'Nova consulta' })).toHaveCount(0);
});
