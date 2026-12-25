import { execFileSync } from 'node:child_process';
import { expect, type Page } from '@playwright/test';
import { BANCO, DEMO, REAL } from '../../playwright.config';

export const criarAdmin = (nome: string, email: string) =>
  /acesso: (\S+)/.exec(execFileSync('node', ['scripts/usuario.ts', nome, email, 'admin'], { env: { ...process.env, BANCO_ARQUIVO: BANCO }, encoding: 'utf8' }))![1]!;

export async function entrar(p: Page, email: string, senha: string) {
  await p.goto(`${REAL}/entrar`);
  await p.getByLabel('E-mail').fill(email);
  await p.getByLabel('Senha', { exact: true }).fill(senha);
  await p.getByRole('button', { name: 'Entrar' }).click();
}
export async function criarSenha(p: Page, provisoria: string, nova: string) {
  await expect(p.getByRole('heading', { name: 'Crie a sua senha' })).toBeVisible();
  await p.getByLabel('Senha provisória').fill(provisoria);
  await p.getByLabel('Senha nova', { exact: true }).fill(nova);
  await p.getByLabel('Repita a senha nova').fill(nova);
  await p.getByRole('button', { name: 'Salvar senha' }).click();
}
type Cookies = Awaited<ReturnType<ReturnType<Page['context']>['cookies']>>;
const sessoes = new Map<string, Cookies>();
/** Entra uma vez por perfil e reaproveita a sessão. Se ela foi encerrada, entra de novo. */
export async function abrirDemo(p: Page, rota = '/', perfil = 'administrador') {
  const guardada = sessoes.get(perfil);
  if (guardada) {
    await p.context().addCookies(guardada);
    await p.goto(DEMO + rota);
    if (!new URL(p.url()).pathname.startsWith('/entrar')) return;
  } else await p.goto(`${DEMO}/entrar`);
  await p.getByRole('button', { name: `Entrar como ${perfil}` }).click();
  await p.waitForURL(`${DEMO}/`);
  sessoes.set(perfil, await p.context().cookies());
  if (rota !== '/') await p.goto(DEMO + rota);
}
