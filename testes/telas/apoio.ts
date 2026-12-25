import { execFileSync } from 'node:child_process';
import { crc32, deflateSync } from 'node:zlib';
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
  // Erro no navegador derruba o teste. Em desenvolvimento, os avisos do React também chegam por aqui.
  p.on('pageerror', (e) => { throw e; });
  p.on('console', (m) => { if (m.type() === 'error' && !m.text().startsWith('Failed to load resource')) throw new Error(`Console: ${m.text().slice(0, 300)}`); });
  const guardada = sessoes.get(perfil);
  if (guardada) {
    await p.context().addCookies(guardada);
    await p.goto(DEMO + rota);
    if (!new URL(p.url()).pathname.startsWith('/entrar')) return;
  } else await p.goto(`${DEMO}/entrar`);
  await p.getByRole('button', { name: `Entrar como ${perfil}` }).click();
  await p.waitForURL(DEMO + (perfil === 'médico' ? '/meu-dia' : '/'));
  sessoes.set(perfil, await p.context().cookies());
  if (rota !== '/') await p.goto(DEMO + rota);
}

/** PNG de 320x240 com um degradê, no lugar de uma foto. */
export const FOTO = (() => {
  const [w, h] = [320, 240];
  const linhas = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) linhas.set([90 + (x >> 2), 140 + (y >> 2), 150 - (x >> 3)], y * (w * 3 + 1) + 1 + x * 3);
  const bloco = (tipo: string, dados: Buffer) => {
    const corpo = Buffer.concat([Buffer.from(tipo), dados]);
    const [t, c] = [Buffer.alloc(4), Buffer.alloc(4)];
    t.writeUInt32BE(dados.length);
    c.writeUInt32BE(crc32(corpo));
    return Buffer.concat([t, corpo, c]);
  };
  const topo = Buffer.alloc(13);
  topo.writeUInt32BE(w);
  topo.writeUInt32BE(h, 4);
  topo.set([8, 2], 8);
  return Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), bloco('IHDR', topo), bloco('IDAT', deflateSync(linhas)), bloco('IEND', Buffer.alloc(0))]);
})();
