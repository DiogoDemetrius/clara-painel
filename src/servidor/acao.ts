import 'server-only';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import type { Resultado } from '@/dominio/resultado';
import { normalizarTelefone } from '@/dominio/telefone';
import { dados, type Quem } from './contexto';
import { ErroDaApi } from './dados/erros';
import type { FonteDeDados } from './dados/fonte';
import { exigirAdmin, exigirMedico, exigirSessao } from './sessao';

export function lerTelefone(v: unknown) {
  const t = typeof v === 'string' && v.length <= 40 ? normalizarTelefone(v) : undefined;
  if (!t) throw new ErroDaApi('telefone_invalido', 'Não reconheci esse telefone.', 400);
  return t;
}

/** Confere o login, traduz o erro da API e, se algo mudou, atualiza as telas. */
export async function comSessao<T extends object>(muda: boolean, fn: (d: FonteDeDados, u: Quem) => Promise<T>): Promise<Resultado<T>> {
  return chamar(await exigirSessao(), muda, fn);
}
/** Igual, só para administradores. */
export async function comoAdmin<T extends object>(muda: boolean, fn: (d: FonteDeDados, u: Quem) => Promise<T>): Promise<Resultado<T>> {
  return chamar(await exigirAdmin(), muda, fn);
}
/** Igual, para quem atende. A função precisa conferir se o que chegou é desse médico. */
export async function comoMedico<T extends object>(muda: boolean, fn: (d: FonteDeDados, u: Quem & { medicoId: string }) => Promise<T>): Promise<Resultado<T>> {
  return chamar(await exigirMedico(), muda, fn);
}

async function chamar<T extends object, U extends Quem>(u: U, muda: boolean, fn: (d: FonteDeDados, u: U) => Promise<T>): Promise<Resultado<T>> {
  try {
    const r = await fn(dados(u), u);
    if (muda) revalidatePath('/', 'layout');
    return { ok: true, ...r };
  } catch (e) {
    if (e instanceof ErroDaApi) return { ok: false, codigo: e.codigo, erro: e.message };
    if (e instanceof z.ZodError) return { ok: false, codigo: 'parametros_invalidos', erro: 'Confira os campos e tente de novo.' };
    throw e;
  }
}
