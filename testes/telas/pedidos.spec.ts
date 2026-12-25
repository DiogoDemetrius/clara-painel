import { expect, type Page, test } from '@playwright/test';
import { REAL } from '../../playwright.config';
import { abrirDemo, criarAdmin, criarSenha, entrar } from './apoio';

const janela = (p: Page) => p.getByRole('dialog', { name: 'Excluir os dados?' });
async function confirmar(p: Page, final: string) {
  await janela(p).getByLabel('Já respondi ao paciente').check();
  await janela(p).getByLabel(/4 últimos números/).fill(final);
}

test('exclui ligado ao pedido, com falhas no caminho, e atende com nota', async ({ page }) => {
  const senha = criarAdmin('Lia', 'lgpd@testes.example');
  await entrar(page, 'lgpd@testes.example', senha);
  await criarSenha(page, senha, 'uma senha bem comprida');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Lia');
  await page.goto(`${REAL}/pedidos`);
  const pedido = (n: number) => page.getByRole('main').getByRole('listitem').filter({ hasText: `Pedido ${n}` });
  await expect(page.getByRole('main').getByRole('listitem')).toHaveCount(3);

  // Sem as duas confirmações, o botão não libera.
  await pedido(1).getByRole('button', { name: 'Excluir dados' }).click();
  const excluir = janela(page).getByRole('button', { name: 'Excluir tudo' });
  await expect(excluir).toBeDisabled();
  await janela(page).getByLabel(/4 últimos números/).fill('1111');
  await expect(excluir).toBeDisabled();
  await confirmar(page, '9999');
  await expect(janela(page).getByText('Não bate com o telefone')).toBeVisible();
  await expect(excluir).toBeDisabled();

  // A primeira tentativa falha: a janela continua aberta e explica. A segunda conclui e fecha o pedido.
  await confirmar(page, '1111');
  await excluir.click();
  await expect(janela(page).getByRole('alert')).toContainText('A exclusão não terminou');
  await excluir.click();
  await expect(page.getByText('Dados excluídos', { exact: true })).toBeVisible();
  await expect(pedido(1)).toHaveCount(0);

  // Apagou, mas o pedido não fechou: a pessoa precisa saber das duas coisas.
  await pedido(2).getByRole('button', { name: 'Excluir dados' }).click();
  await confirmar(page, '2222');
  await excluir.click();
  await expect(page.getByText('Dados excluídos, mas o pedido continua aberto')).toBeVisible();
  await pedido(2).getByRole('button', { name: 'Excluir dados' }).click();
  await expect(page.getByText('Não há mais dados deste telefone')).toBeVisible();

  await pedido(3).getByRole('button', { name: 'Marcar como atendido' }).click();
  await page.getByRole('button', { name: 'Atendido', exact: true }).click();
  await expect(page.getByRole('dialog').getByRole('alert')).toContainText('o que foi feito');
  await page.getByLabel('O que foi feito').fill('Cópia enviada');
  await page.getByRole('button', { name: 'Atendido', exact: true }).click();
  await expect(pedido(3)).toHaveCount(0);
  await page.getByRole('link', { name: 'Atendidos' }).click();
  await expect(pedido(3)).toContainText('Lia: Cópia enviada');
  await expect(pedido(1)).toContainText('Lia: Dados excluídos pelo painel. 1 consulta futura cancelada, 2 passadas sem o nome na agenda e 1 troca de mensagens apagada.');
});

test('exclui a partir da conversa e volta para a lista', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await abrirDemo(page, '/conversas', 'recepção');
  const busca = page.getByLabel('Buscar por nome ou telefone');
  await busca.fill('Nair');
  await page.locator('main').getByRole('link', { name: 'Nair Quintela' }).click();
  await page.getByRole('button', { name: 'Dados do paciente' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Excluir dados' }).click();
  await expect(janela(page).getByRole('list', { name: 'O que será apagado' })).toContainText('com a Clara');
  const rotulo = await janela(page).getByText(/4 últimos números/).innerText();
  await confirmar(page, rotulo.slice(-4));
  await janela(page).getByRole('button', { name: 'Excluir tudo' }).click();
  await expect(page).toHaveURL(/\/conversas$/);
  await expect(page.getByText('Dados excluídos', { exact: true })).toBeVisible();
  await busca.fill('Nair');
  await expect(page.getByRole('heading', { name: 'Não achei ninguém' })).toBeVisible();
});

test('corrige o nome a partir do pedido e atende', async ({ page }) => {
  await abrirDemo(page, '/pedidos', 'recepção');
  const pedido = page.getByRole('main').getByRole('listitem').filter({ hasText: 'Correção de dados' });
  await pedido.getByRole('button', { name: 'Corrigir nome' }).click();
  const dialogo = page.getByRole('dialog', { name: 'Corrigir nome' });
  await dialogo.getByRole('button', { name: 'Salvar' }).click();
  await expect(dialogo.getByRole('alert')).toContainText('continua igual');
  const nome = `${await dialogo.getByLabel('Nome do paciente').inputValue()} Lima`;
  await dialogo.getByLabel('Nome do paciente').fill(nome);
  await dialogo.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByText('Nome corrigido')).toBeVisible();
  await expect(pedido).toContainText(nome);
  await pedido.getByRole('link', { name: 'Ver conversa' }).click();
  await expect(page.getByRole('heading', { level: 1, name: nome })).toBeVisible();
});

test('pedidos fora do ar', async ({ page }) => {
  const senha = criarAdmin('Rui', 'rui@testes.example');
  await entrar(page, 'rui@testes.example', senha);
  await criarSenha(page, senha, 'uma senha bem comprida');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Rui');
  await page.goto(`${REAL}/pedidos`);
  await expect(page.getByRole('heading', { name: 'Não deu para abrir os pedidos' })).toBeVisible();
});
