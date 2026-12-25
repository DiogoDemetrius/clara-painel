import 'server-only';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import type { Resultado } from '@/dominio/resultado';
import { normalizarTelefone } from '@/dominio/telefone';
import { dados } from './contexto';
import { ErroDaApi } from './dados/erros';
import type { FonteDeDados } from './dados/fonte';
import { exigirSessao } from './sessao';

export function lerTelefone(v: unknown) {
  const t = typeof v === 'string' && v.length <= 40 ? normalizarTelefone(v) : undefined;
  if (!t) throw new ErroDaApi('telefone_invalido', 'Não reconheci esse telefone.', 400);
  return t;
}

/** Confere o login, traduz o erro da API e, se algo mudou, atualiza as telas. */
export async function comSessao<T extends object>(muda: boolean, fn: (d: FonteDeDados, u: { email: string }) => Promise<T>): Promise<Resultado<T>> {
  const u = await exigirSessao();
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
