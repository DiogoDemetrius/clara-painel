'use server';

import { redirect } from 'next/navigation';
import type { Perfil } from '@/dominio/equipe';
import { ambiente } from '@/servidor/ambiente';
import { usuarios } from '@/servidor/contexto';
import { encerrarSessao, enderecoDoCliente, gravarSessao } from '@/servidor/sessao';

export type EstadoEntrada = { erro: string; email: string } | null;

export async function entrar(_: EstadoEntrada, f: FormData): Promise<EstadoEntrada> {
  const email = String(f.get('email') ?? '');
  const senha = String(f.get('senha') ?? '');
  if (!email || !senha) return { erro: 'Preencha o e-mail e a senha.', email };
  const r = await (await usuarios()).entrar(email, senha, await enderecoDoCliente());
  if (!r.ok) {
    const erro = r.motivo === 'bloqueado' ? 'Muitas tentativas seguidas. Espere 15 minutos e tente de novo.' : 'E-mail ou senha não conferem.';
    return { erro, email };
  }
  await gravarSessao(r.token);
  redirect(r.usuario.trocarSenha ? '/trocar-senha' : '/');
}

/** Só existe no modo demonstração, onde não há dado real. */
export async function entrarNaDemonstracao(perfil: Perfil) {
  if (!ambiente().MODO_DEMONSTRACAO) redirect('/entrar');
  const u = await usuarios();
  const pessoa = u.listar().find((p) => p.perfil === perfil && p.ativo);
  if (!pessoa) redirect('/entrar');
  await gravarSessao(u.abrirSessao(pessoa.id));
  redirect('/');
}

export async function sair() {
  await encerrarSessao();
  redirect('/entrar');
}
