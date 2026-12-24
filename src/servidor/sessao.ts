import 'server-only';
import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { cache } from 'react';
import { usuarios } from './contexto';
import { DURACAO_SESSAO } from './usuarios';

const producao = process.env.NODE_ENV === 'production';
// __Host-: o navegador só aceita com Secure, sem Domain e no caminho /.
const COOKIE = producao ? '__Host-sessao' : 'sessao';

const token = async () => (await cookies()).get(COOKIE)?.value;

export const sessaoAtual = cache(async () => {
  const t = await token();
  return t ? (await usuarios()).daSessao(t) : undefined;
});

/** Toda página e toda ação do painel começa por aqui (ou por exigirAdmin). */
export async function exigirSessao() {
  const u = await sessaoAtual();
  if (!u) redirect('/entrar');
  if (u.trocarSenha) redirect('/trocar-senha');
  return u;
}

export async function exigirAdmin() {
  const u = await exigirSessao();
  if (u.perfil !== 'admin') redirect('/');
  return u;
}

export async function gravarSessao(valor: string) {
  (await cookies()).set(COOKIE, valor, { httpOnly: true, secure: producao, sameSite: 'lax', path: '/', maxAge: DURACAO_SESSAO / 1000 });
}

export async function encerrarSessao() {
  const t = await token();
  if (t) (await usuarios()).encerrar(t);
  (await cookies()).delete({ name: COOKIE, path: '/', secure: producao });
}

/** Endereço visto pelo proxy mais próximo: o último da lista é o único que o cliente não inventa. */
export async function enderecoDoCliente() {
  return (await headers()).get('x-forwarded-for')?.split(',').at(-1)?.trim() || 'local';
}
