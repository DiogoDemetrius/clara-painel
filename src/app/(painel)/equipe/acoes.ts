'use server';

import { revalidatePath } from 'next/cache';
import type { Perfil } from '@/dominio/equipe';
import type { Resultado } from '@/dominio/resultado';
import { clinica, type Quem, usuarios } from '@/servidor/contexto';
import { ErroDaApi } from '@/servidor/dados/erros';
import { exigirAdmin } from '@/servidor/sessao';
import { ErroDeUso, type Usuarios } from '@/servidor/usuarios';

async function comoAdmin<T extends object>(fn: (u: Usuarios, meuId: number, eu: Quem) => Promise<T> | T): Promise<Resultado<T>> {
  const eu = await exigirAdmin();
  try {
    const r = await fn(await usuarios(), eu.id, eu);
    revalidatePath('/equipe');
    return { ok: true, ...r };
  } catch (e) {
    if (e instanceof ErroDeUso || e instanceof ErroDaApi) return { ok: false, erro: e.message };
    throw e;
  }
}
/** O perfil e, para quem atende, qual dos médicos da clínica a pessoa é. */
async function acessoDe(eu: Quem, f: FormData): Promise<{ perfil: Perfil; medicoId: string | null }> {
  const perfil = f.get('perfil');
  if (perfil !== 'admin' && perfil !== 'recepcao' && perfil !== 'medico') throw new ErroDeUso('Escolha o perfil.');
  const medicoId = perfil === 'recepcao' ? null : String(f.get('medico') ?? '') || null;
  if (medicoId && !(await clinica(eu)).medicos.some((m) => m.id === medicoId)) throw new ErroDeUso('Esse médico não está mais ativo. Atualize a página e escolha de novo.');
  return { perfil, medicoId };
}
/** Mexer no próprio acesso por aqui só serve para se trancar do lado de fora. */
const outraPessoa = (id: number, meuId: number) => {
  if (id === meuId) throw new ErroDeUso('Peça a outro administrador para mudar o seu próprio acesso.');
};

export async function convidar(f: FormData) {
  return comoAdmin(async (u, _, eu) => {
    const { senha, usuario } = await u.criar({ nome: String(f.get('nome') ?? ''), email: String(f.get('email') ?? ''), ...(await acessoDe(eu, f)) });
    return { senha, nome: usuario.nome };
  });
}
export async function gerarNovaSenha(id: number) {
  return comoAdmin(async (u, eu) => {
    outraPessoa(id, eu);
    return { senha: await u.novaSenhaProvisoria(id) };
  });
}
/** Em si mesmo, o administrador só muda quem ele é na lista de médicos. */
export async function mudarPerfil(id: number, f: FormData) {
  return comoAdmin(async (u, meuId, eu) => {
    const { perfil, medicoId } = await acessoDe(eu, f);
    if (perfil !== 'admin') outraPessoa(id, meuId);
    u.definirPerfil(id, perfil, medicoId);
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
