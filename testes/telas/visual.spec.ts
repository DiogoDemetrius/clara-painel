import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';
import { DEMO, REAL } from '../../playwright.config';
import { abrirDemo, FOTO } from './apoio';

/** Captura cada tela em capturas/ e confere acessibilidade AA e rolagem lateral. */
test.use({ launchOptions: { args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] } });
const TAMANHOS = { computador: { width: 1440, height: 900 }, tablet: { width: 834, height: 1112 }, celular: { width: 390, height: 844 } };
const TELAS: { nome: string; rota: string; perfil?: string; abrir?: (p: Page) => Promise<unknown> }[] = [
  { nome: 'resumo', rota: '/' },
  { nome: 'agenda-dia', rota: '/agenda' },
  { nome: 'agenda-semana', rota: '/agenda?visao=semana' },
  { nome: 'agenda-consulta', rota: '/agenda', abrir: (p) => primeira(p, /Aguardando confirmação/).click() },
  { nome: 'agenda-remarcar', rota: '/agenda', abrir: async (p) => { await primeira(p, /Confirmada/).click(); await p.getByRole('button', { name: 'Remarcar' }).click(); await horarios(p); } },
  { nome: 'agenda-nova', rota: '/agenda', abrir: async (p) => { await p.getByRole('button', { name: 'Nova consulta' }).click(); await horarios(p); await p.getByLabel('Nome do paciente').pressSequentially('mar'); await p.getByRole('option').first().waitFor(); } },
  { nome: 'agenda-bloquear', rota: '/agenda', abrir: (p) => p.getByRole('button', { name: 'Bloquear horário' }).click() },
  { nome: 'conversas', rota: '/conversas' },
  { nome: 'conversa', rota: '/conversas', abrir: (p) => abrirConversa(p, 'Teresa Nogueira') },
  { nome: 'conversa-pausada', rota: '/conversas', abrir: (p) => abrirConversa(p, 'Denise Carvalho') },
  { nome: 'conversas-aguardando', rota: '/conversas', abrir: async (p) => { await p.getByRole('button', { name: 'Aguardando', exact: true }).click(); await p.getByText('Esperando a equipe').first().waitFor(); } },
  { nome: 'conversa-respondida', rota: '/conversas', abrir: async (p) => { await abrirConversa(p, 'Denise Carvalho'); const c = p.getByLabel('Mensagem para Denise Carvalho'); await c.fill('Oi, Denise! Aqui é a recepção.\nJá corrigi o recibo e mando por aqui.'); await p.getByRole('button', { name: 'Enviar', exact: true }).click(); await p.getByRole('listitem').filter({ hasText: 'Já corrigi o recibo' }).last().getByRole('img', { name: 'Lida' }).waitFor(); await c.fill('Precisa de mais alguma coisa?'); } },
  { nome: 'conversa-anexos', rota: '/conversas', abrir: async (p) => { await abrirConversa(p, 'Bento Macedo'); const f = p.locator('input[type=file]'); const pdf = { name: 'preparo-do-exame.pdf', mimeType: 'application/pdf', buffer: Buffer.alloc(180_000, 1) }; await f.setInputFiles([{ name: 'entrada.png', mimeType: 'image/png', buffer: FOTO }, pdf]); await p.getByPlaceholder('Escreva uma legenda').fill('Esta é a nossa entrada'); await p.getByRole('button', { name: 'Enviar', exact: true }).click(); await p.getByRole('listitem').filter({ hasText: 'preparo' }).last().getByRole('img', { name: 'Lida' }).waitFor(); await f.setInputFiles([{ name: 'mapa.png', mimeType: 'image/png', buffer: FOTO }, pdf]); } },
  { nome: 'conversa-gravando', rota: '/conversas', abrir: async (p) => { await abrirConversa(p, 'Teresa Nogueira'); await p.getByRole('button', { name: 'Gravar áudio' }).click(); await p.getByRole('group', { name: 'Gravação de áudio' }).getByText('0:03').waitFor(); await p.getByRole('button', { name: 'Enviar áudio' }).click(); await p.getByRole('listitem').filter({ has: p.getByRole('slider') }).last().getByRole('img', { name: 'Lida' }).waitFor(); await p.getByRole('button', { name: 'Gravar áudio' }).click(); await p.getByText('0:02', { exact: true }).last().waitFor(); } },
  { nome: 'conversa-anexar', rota: '/conversas', abrir: async (p) => { await abrirConversa(p, 'Teresa Nogueira'); await p.getByRole('button', { name: 'Anexar' }).click(); } },
  { nome: 'agenda-cancelada', rota: '/agenda', abrir: async (p) => { await primeira(p, /Confirmada/).click(); await p.getByRole('button', { name: 'Cancelar consulta' }).click(); await p.getByRole('dialog', { name: 'Cancelar esta consulta?' }).getByRole('button', { name: 'Cancelar consulta' }).click(); await p.getByRole('button', { name: 'Avisar', exact: true }).waitFor(); } },
  { nome: 'conversa-dados', rota: '/conversas', abrir: async (p) => { await abrirConversa(p, 'Bento Macedo'); const b = p.getByRole('button', { name: 'Dados do paciente' }); if (await b.isVisible()) await b.click(); } },
  { nome: 'pedidos', rota: '/pedidos' },
  { nome: 'pedidos-atendidos', rota: '/pedidos?ver=atendidos' },
  { nome: 'pedidos-atender', rota: '/pedidos', abrir: (p) => p.getByRole('listitem', { name: /^Acesso/ }).getByRole('button', { name: 'Marcar como atendido' }).click() },
  { nome: 'pedidos-excluir', rota: '/pedidos', abrir: async (p) => { await p.getByRole('button', { name: 'Excluir dados' }).click(); await p.getByLabel('Já respondi ao paciente').check(); await p.getByLabel(/4 últimos números/).fill('0634'); } },
  { nome: 'alertas', rota: '/alertas', abrir: (p) => p.getByText('Detalhe técnico').first().click() },
  { nome: 'auditoria', rota: '/auditoria' },
  { nome: 'pedidos-corrigir', rota: '/pedidos', abrir: (p) => p.getByRole('button', { name: 'Corrigir nome' }).click() },
  { nome: 'menu-mais', rota: '/', abrir: async (p) => { const b = p.getByRole('button', { name: 'Mais' }); if (await b.isVisible()) await b.click(); } },
  { nome: 'medicos', rota: '/medicos' },
  { nome: 'medicos-novo', rota: '/medicos', abrir: (p) => p.getByRole('button', { name: 'Novo médico' }).click() },
  { nome: 'medicos-horarios', rota: '/medicos', abrir: async (p) => { await p.getByRole('button', { name: /Lívia Nakamura, editar/ }).click(); await p.getByText('Dias e horários').last().scrollIntoViewIfNeeded(); await p.getByRole('group', { name: 'Quarta' }).scrollIntoViewIfNeeded(); } },
  { nome: 'medicos-agenda', rota: '/medicos', abrir: async (p) => { await p.getByRole('button', { name: 'Novo médico' }).click(); await p.getByLabel('O que atende').fill('Cirurgia plástica'); await p.getByText('Em uma agenda própria').click(); await p.getByLabel('ID da agenda').scrollIntoViewIfNeeded(); } },
  { nome: 'medicos-desativar', rota: '/medicos', abrir: async (p) => { await p.getByRole('button', { name: 'Opções de Dr. Caio Menezes' }).click(); await p.getByRole('menuitem', { name: 'Desativar' }).click(); } },
  { nome: 'equipe', rota: '/equipe' },
  { nome: 'equipe-nova', rota: '/equipe', abrir: (p) => p.getByRole('button', { name: 'Nova pessoa' }).click() },
  { nome: 'equipe-medico', rota: '/equipe', abrir: async (p) => { await p.getByRole('button', { name: 'Nova pessoa' }).click(); await p.getByRole('radio', { name: /^Médico/ }).check(); } },
  { nome: 'medico-dia', rota: '/meu-dia', perfil: 'médico', abrir: async (p) => { await p.getByRole('heading', { name: 'Depois' }).waitFor(); } },
  { nome: 'medico-consulta', rota: '/meu-dia', perfil: 'médico', abrir: async (p) => { await p.getByRole('region', { name: 'Depois' }).getByRole('link').first().click(); await p.getByRole('heading', { level: 1, name: /^(?!Bom dia)/ }).waitFor(); await p.getByRole('button', { name: /^Ampliar foto/ }).locator('img').first().evaluate((i: HTMLImageElement) => i.decode()); } },
  { nome: 'medico-foto', rota: '/meu-dia', perfil: 'médico', abrir: async (p) => { await p.getByRole('region', { name: 'Depois' }).getByRole('link').first().click(); await p.getByRole('button', { name: /^Ampliar foto/ }).first().click(); await p.getByRole('dialog').getByRole('img').evaluate((i: HTMLImageElement) => i.decode()); } },
  { nome: 'medico-semana', rota: '/minha-semana', perfil: 'médico' },
  { nome: 'medico-semana-aberta', rota: '/minha-semana', perfil: 'médico', abrir: (p) => p.getByText(/^Hoje, /).click() },
  { nome: 'medico-bloquear', rota: '/bloquear', perfil: 'médico', abrir: (p) => p.getByText(/de manhã$/).click() },
  { nome: 'medico-bloquear-outro', rota: '/bloquear', perfil: 'médico', abrir: (p) => p.getByText('Escolher outro dia e horário').click() },
  { nome: 'conta', rota: '/', abrir: (p) => p.getByRole('button', { name: /^Conta de/ }).click() },
];

/** A consulta visível na grade (computador) ou na lista (celular). */
const primeira = (p: Page, estado: RegExp) => p.locator('main').getByRole('button', { name: estado }).last();
const horarios = (p: Page) => p.getByRole('dialog').getByRole('button', { name: /^\d\d:\d\d$/ }).first().waitFor();

async function abrirConversa(p: Page, nome: string) {
  await p.getByLabel('Buscar por nome ou telefone').fill(nome);
  await p.locator('main').getByRole('listitem').filter({ hasText: nome }).getByRole('link').click();
  await p.getByRole('heading', { level: 1, name: nome }).waitFor();
  await p.getByRole('button', { name: 'Limpar busca' }).click({ timeout: 500 }).catch(() => {}); // escondido no celular
}

async function conferir(page: Page, arquivo: string) {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(300); // fim das transições
  await page.screenshot({ path: `capturas/${arquivo}.png` });
  const sobra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(sobra, 'rolagem lateral').toBeLessThanOrEqual(0);
  // Nada vaza da folha do formulário.
  if (arquivo.startsWith('medicos-'))
    expect(await page.getByRole('dialog').locator('div:has(> form)').evaluateAll((e) => e.filter((x) => x.scrollWidth > x.clientWidth || [...x.querySelectorAll('form *:not(.sr-only)')].some((y) => y.getBoundingClientRect().right > x.querySelector('form')!.getBoundingClientRect().right + 1)).length), 'campo cortado').toBe(0);
  // Botões do topo da agenda numa linha só, e a legenda sempre à vista no computador.
  if (arquivo.startsWith('agenda-dia')) {
    const topos = await page.locator('main header button:visible').evaluateAll((b) => b.map((x) => { const r = x.getBoundingClientRect(); return r.top + r.height / 2; }));
    expect(Math.max(...topos) - Math.min(...topos), 'topo em uma linha').toBeLessThan(6);
    if (!arquivo.includes('celular')) await expect(page.getByText('Remarcada, aguardando')).toBeInViewport();
  }
  // O prazo cabe inteiro na faixa.
  if (arquivo.startsWith('pedidos-computador') || arquivo.startsWith('pedidos-celular'))
    expect(await page.getByText(/^(Vence|até )/).evaluateAll((e) => e.filter((x) => x.scrollWidth > x.clientWidth || x.getBoundingClientRect().right > x.parentElement!.getBoundingClientRect().right).length), 'prazo cortado').toBe(0);
  await expect(page).toHaveTitle(/./); // uma atualização ao vivo troca o título por um instante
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
      for (const t of TELAS)
        test(t.nome, async ({ page }) => {
          await abrirDemo(page, t.rota, t.perfil);
          if (t.abrir) await page.waitForLoadState('networkidle'); // a agenda ainda rola até a hora atual
          await t.abrir?.(page);
          await conferir(page, `${t.nome}-${tamanho}-${tema}`);
        });
    });
  }
}
