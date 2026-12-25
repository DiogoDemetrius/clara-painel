'use server';

import { z } from 'zod';
import { normalizarTelefone } from '@/dominio/telefone';
import { comSessao } from '@/servidor/acao';
import { clinica, referencias } from '@/servidor/contexto';
import { ErroDaApi } from '@/servidor/dados/erros';
import { comReferencia } from '@/servidor/conversas';

const filtro = z.object({ busca: z.string().trim().max(80), pausadas: z.boolean(), limite: z.number().int().min(1).max(200) });
function lerTelefone(v: unknown) {
  const t = typeof v === 'string' && v.length <= 40 ? normalizarTelefone(v) : undefined;
  if (!t) throw new ErroDaApi('telefone_invalido', 'Não reconheci esse telefone.', 400);
  return t;
}

/** A busca vem por ação, e não pelo endereço: o termo costuma ser o nome de um paciente. */
export async function listarConversas(entrada: z.input<typeof filtro>) {
  return comSessao(false, async (d) => ({ itens: comReferencia((await d.conversas(filtro.parse(entrada))).itens) }));
}
export async function pausarConversa(telefone: string) {
  return comSessao(true, async (d, u) => {
    await d.pausar(lerTelefone(telefone));
    return { minutos: (await clinica(u)).pausa_automatica_minutos };
  });
}
export async function liberarConversa(telefone: string) {
  return comSessao(true, async (d) => { await d.liberar(lerTelefone(telefone)); return {}; });
}
/** Endereço da conversa de um paciente, para abrir a partir da agenda. */
export async function enderecoDaConversa(telefone: string) {
  return comSessao(false, async () => ({ rota: `/conversas/${referencias().fechar(`+${lerTelefone(telefone)}`)}` }));
}
