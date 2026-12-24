'use server';

import { revalidatePath } from 'next/cache';
import type { Perfil } from '@/dominio/equipe';
import { usuarios } from '@/servidor/contexto';
import { exigirAdmin } from '@/servidor/sessao';
import { ErroDeUso, type Usuarios } from '@/servidor/usuarios';

export type Resultado<T = object> = ({ ok: true } & T) | { ok: false; erro: string };

async function comoAdmin<T extends object>(fn: (u: Usuarios, meuId: number) => Promise<T> | T): Promise<Resultado<T>> {
  const eu = await exigirAdmin();
  try {
    const r = await fn(await usuarios(), eu.id);
    revalidatePath('/equipe');
    return { ok: true, ...r };
  } catch (e) {
    if (e instanceof ErroDeUso) return { ok: false, erro: e.message };
    throw e;
  }
}
const perfilDe = (v: unknown): Perfil => {
  if (v !== 'admin' && v !== 'recepcao') throw new ErroDeUso('Escolha o perfil.');
  return v;
};
/** Mexer no próprio acesso por aqui só serve para se trancar do lado de fora. */
const outraPessoa = (id: number, meuId: number) => {
  if (id === meuId) throw new ErroDeUso('Peça a outro administrador para mudar o seu próprio acesso.');
};

export async function convidar(f: FormData) {
  return comoAdmin(async (u) => {
    const { senha, usuario } = await u.criar({ nome: String(f.get('nome') ?? ''), email: String(f.get('email') ?? ''), perfil: perfilDe(f.get('perfil')) });
    return { senha, nome: usuario.nome };
  });
}
export async function gerarNovaSenha(id: number) {
  return comoAdmin(async (u, eu) => {
    outraPessoa(id, eu);
    return { senha: await u.novaSenhaProvisoria(id) };
  });
}
export async function mudarPerfil(id: number, perfil: Perfil) {
  return comoAdmin((u, eu) => {
    outraPessoa(id, eu);
    u.definirPerfil(id, perfilDe(perfil));
    return {};
  });
}
export async function mudarAcesso(id: number, ativo: boolean) {
  return comoAdmin((u, eu) => {
    outraPessoa(id, eu);
    u.definirAtivo(id, ativo === true);
    return {};
  });
}
