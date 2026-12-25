import { expect, test } from '@playwright/test';
import { DEMO, REAL } from '../../playwright.config';
import { criarAdmin, criarSenha, entrar } from './apoio';

test('cadastra um médico, marca com ele e desativa, sem mexer na demonstração dos outros', async ({ page, browser }) => {
  // Visita própria: este teste muda os médicos.
  await page.goto(`${DEMO}/entrar`);
  await page.getByRole('button', { name: 'Entrar como administrador' }).click();
  await page.waitForURL(`${DEMO}/`);
  await page.getByRole('link', { name: 'Médicos' }).click();
  await page.getByRole('button', { name: 'Novo médico' }).click();
  const painel = page.getByRole('dialog');
  await painel.getByLabel('Nome').fill('Dra. Lúcia Ramos');
  await painel.getByLabel('Especialidade').fill('Cirurgia plástica');
  await expect(painel.getByText('A clínica diz que não atende: cirurgia plástica')).toBeVisible();
  await painel.getByLabel('Especialidade').fill('Pneumologia');
  await expect(painel.getByText('A clínica diz que não atende')).toHaveCount(0);
  await painel.getByLabel(/Usar o horário da clínica/).uncheck();
  await painel.getByLabel('Segunda, termina às', { exact: true }).fill('07:00');
  await painel.getByRole('button', { name: 'Cadastrar' }).click();
  await expect(painel.getByText('Segunda: o fim precisa ser depois do início.')).toBeVisible();
  await painel.getByLabel('Segunda, termina às', { exact: true }).fill('16:00');
  await painel.getByRole('button', { name: 'Repetir nos outros dias' }).click();
  await expect(painel.getByLabel('Sexta, termina às', { exact: true })).toHaveValue('16:00');
  await page.mouse.click(20, 400); // clicar fora não perde o que foi escrito
  await painel.getByRole('button', { name: 'Cadastrar' }).click();
  await expect(page.getByText('Dra. Lúcia Ramos já pode atender')).toBeVisible();
  const linha = page.getByRole('listitem', { name: 'Dra. Lúcia Ramos' });
  await expect(linha).toContainText(/seg a sex, 08:00 às 16:00/i);

  await linha.getByRole('button', { name: /editar/ }).click();
  await painel.getByLabel('Duração (min)').fill('45');
  await painel.getByRole('button', { name: 'Salvar' }).click();
  await expect(linha).toContainText('45 min por consulta');

  await page.getByRole('link', { name: 'Agenda', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Dra. Lúcia Ramos', exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'Médicos' }).click();
  await linha.getByRole('button', { name: 'Opções de Dra. Lúcia Ramos' }).click();
  await page.getByRole('menuitem', { name: 'Desativar' }).click();
  await painel.getByRole('button', { name: 'Desativar' }).click();
  await expect(page.getByRole('list', { name: 'Desativados' }).getByText('Dra. Lúcia Ramos')).toBeVisible();
  await page.getByRole('link', { name: 'Auditoria' }).click();
  await expect(page.getByText('Desativou um médico, dra-lucia-ramos')).toBeVisible();

  const outra = await (await browser.newContext()).newPage();
  await outra.goto(`${DEMO}/entrar`);
  await outra.getByRole('button', { name: 'Entrar como administrador' }).click();
  await outra.waitForURL(`${DEMO}/`);
  await outra.goto(`${DEMO}/medicos`);
  await expect(outra.getByRole('listitem', { name: 'Dr. Caio Menezes' })).toBeVisible();
  await expect(outra.getByText('Dra. Lúcia Ramos')).toHaveCount(0);
});

test('@real manda à API só o que mudou e mostra a recusa da agenda', async ({ page, request }) => {
  const senha = criarAdmin('Mel', 'med@testes.example');
  await entrar(page, 'med@testes.example', senha);
  await criarSenha(page, senha, 'uma senha bem comprida');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Mel');
  await page.goto(`${REAL}/medicos`);
  await page.getByRole('button', { name: 'Nutrologia, editar' }).click();
  await expect(page.getByText(/remarque ou cancele as 2 consultas marcadas/)).toBeVisible();
  await page.getByLabel('Nome').fill('Dr. Um');
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByRole('listitem', { name: 'Dr. Um' })).toBeVisible();

  await page.getByRole('button', { name: 'Novo médico' }).click();
  await page.getByLabel('Especialidade').fill('Alergia');
  await page.getByText('Em uma agenda própria').click();
  await page.getByLabel('ID da agenda').fill('x@group.calendar.google.com');
  await page.getByRole('button', { name: 'Cadastrar' }).click();
  await expect(page.getByText('Compartilhe-a com clara@testes.example.')).toBeVisible();
  await page.getByText('Na agenda da clínica').click();
  await page.getByRole('button', { name: 'Cadastrar' }).click();
  await expect(page.getByRole('listitem', { name: 'Alergia' })).toBeVisible();
  const pedidos = await (await request.get('http://127.0.0.1:3111/pedidos-de-medico')).json();
  expect(pedidos[0]).toEqual(['PATCH', '/medicos/principal', { nome: 'Dr. Um' }]);
  expect(pedidos.at(-1)).toMatchObject(['POST', '/medicos', { especialidade: 'Alergia', calendar_id: '', horarios: null }]);

  // Quem saiu continua no histórico, sem remarcar.
  await page.goto(`${REAL}/agenda?data=2025-02-04`);
  await expect(page.getByRole('button', { name: 'Dr. Que Saiu' })).toBeVisible();
  await page.screenshot({ path: 'capturas/agenda-medico-desativado.png' });
  await page.getByRole('button', { name: /Paciente Antigo/ }).click();
  await expect(page.getByText('Não atende mais na clínica')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Remarcar' })).toHaveCount(0);
});
