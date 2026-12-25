import 'server-only';
import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { cache } from 'react';
import type { Perfil } from '@/dominio/equipe';
import { ambiente } from './ambiente';
import { COOKIE_DA_SALA, salas, usuarios } from './contexto';
import { DURACAO_SESSAO } from './usuarios';

const producao = process.env.NODE_ENV === 'production';
// __Host-: o navegador só aceita com Secure, sem Domain e no caminho /.
const COOKIE = producao ? '__Host-sessao' : 'sessao';

const token = async () => (await cookies()).get(COOKIE)?.value;

export const sessaoAtual = cache(async () => {
  const t = await token();
  const u = t ? (await usuarios()).daSessao(t) : undefined;
  return u && ambiente().MODO_DEMONSTRACAO ? { ...u, sala: (await cookies()).get(COOKIE_DA_SALA)?.value } : u;
});

/** Qualquer pessoa da equipe, inclusive médico. Só para o que é comum a todos: quem usa precisa limitar o que o médico vê. */
export async function exigirLogin() {
  const u = await sessaoAtual();
  if (!u) redirect('/entrar');
  if (u.trocarSenha) redirect('/trocar-senha');
  return u;
}

/** As telas da recepção. Toda página e toda ação do painel começa por aqui, por exigirAdmin ou por exigirMedico. */
export async function exigirSessao() {
  const u = await exigirLogin();
  if (u.perfil === 'medico') redirect('/meu-dia');
  return u;
}

/** Quem atende: vê só a própria agenda e os próprios pacientes. */
export async function exigirMedico() {
  const u = await exigirLogin();
  if (!u.medicoId) redirect('/');
  return { ...u, medicoId: u.medicoId };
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

/** Reaproveita a sala de quem só está trocando de perfil. */
export async function entrarNaSala(perfil: Perfil) {
  const jar = await cookies();
  const atual = jar.get(COOKIE_DA_SALA)?.value;
  const disponivel = (id: string | undefined) => salas().usuarios(id)?.listar().find((p) => p.perfil === perfil && p.ativo);
  const id = atual && disponivel(atual) ? atual : salas().abrir();
  jar.set(COOKIE_DA_SALA, id, { httpOnly: true, secure: producao, sameSite: 'lax', path: '/', maxAge: DURACAO_SESSAO / 1000 });
  await gravarSessao(salas().usuarios(id)!.abrirSessao(disponivel(id)!.id));
}
export async function fecharSala() {
  const jar = await cookies();
  const id = jar.get(COOKIE_DA_SALA)?.value;
  if (id) salas().fechar(id);
  jar.delete({ name: COOKIE_DA_SALA, path: '/', secure: producao });
}

/** Endereço visto pelo proxy mais próximo: o último da lista é o único que o cliente não inventa. */
export async function enderecoDoCliente() {
  return (await headers()).get('x-forwarded-for')?.split(',').at(-1)?.trim() || 'local';
}
