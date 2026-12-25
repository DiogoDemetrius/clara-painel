'use server';

import { z } from 'zod';
import { MAX_TEXTO, PAGINA_DE_MENSAGENS } from '@/dominio/conversas';
import { comSessao, lerTelefone } from '@/servidor/acao';
import { clinica, referencias } from '@/servidor/contexto';
import { comReferencia, mensagensNaTela } from '@/servidor/conversas';

const filtro = z.object({ busca: z.string().trim().max(80), pausadas: z.boolean(), aguardando: z.boolean(), limite: z.number().int().min(1).max(200) });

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
const id = z.number().int().positive();

/** Pausa a Clara e escreve pelo WhatsApp da clínica. Repetir com o mesmo `idCliente` não envia de novo. */
export async function enviarMensagem(telefone: string, texto: string, idCliente: string) {
  return comSessao(true, async (d, u) => {
    const m = await d.enviarMensagem(lerTelefone(telefone), z.string().trim().min(1).max(MAX_TEXTO).parse(texto), z.uuid().parse(idCliente), u.email);
    return { id: Number(m.id) };
  });
}
export async function reenviarMensagem(telefone: string, mensagem: number) {
  return comSessao(true, async (d) => { await d.reenviarMensagem(lerTelefone(telefone), id.parse(mensagem)); return {}; });
}
export async function mensagensAnteriores(telefone: string, antesDe: number) {
  return comSessao(false, async (d) => {
    const c = await d.conversa(lerTelefone(telefone), { limite: PAGINA_DE_MENSAGENS, antes_de: id.parse(antesDe) });
    return { mensagens: await mensagensNaTela(c.mensagens) };
  });
}
/** Endereço da conversa de um paciente, para abrir a partir da agenda. */
export async function enderecoDaConversa(telefone: string) {
  return comSessao(false, async () => {
    const t = `+${lerTelefone(telefone)}`;
    return { telefone: t, rota: `/conversas/${referencias().fechar(t)}` };
  });
}
