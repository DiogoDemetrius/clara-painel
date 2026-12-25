import 'server-only';
import type { Conversa, ConversaCompleta, Mensagem, MensagemNaTela } from '@/dominio/conversas';
import { referencias, usuarios } from './contexto';

export type ConversaDaLista = Conversa & { ref: string };
export const comReferencia = (itens: Conversa[]): ConversaDaLista[] => itens.map((c) => ({ ...c, ref: referencias().fechar(c.telefone) }));

/** Troca o e-mail de quem escreveu pelo nome. */
export async function mensagensNaTela(mensagens: Mensagem[]): Promise<MensagemNaTela[]> {
  const nomes = new Map(mensagens.some((m) => m.usuario) ? (await usuarios()).listar().map((p) => [p.email, p.nome]) : []);
  return mensagens.map(({ id, autor, origem, usuario, tipo, texto, arquivo, situacao, motivo, em }) => ({ id: Number(id), autor, origem, tipo, texto, arquivo: arquivo ?? null, situacao, motivo, em, quem: (usuario && nomes.get(usuario)) || null }));
}
export type ConversaNaTela = Omit<ConversaCompleta, 'mensagens'> & { ref: string; mensagens: MensagemNaTela[] };
export async function conversaNaTela({ telefone, paciente, pausada, pausada_ate, clara_respondendo, consultas, mensagens }: ConversaCompleta): Promise<ConversaNaTela> {
  return { ref: referencias().fechar(telefone), telefone, paciente, pausada, pausada_ate, clara_respondendo, consultas, mensagens: await mensagensNaTela(mensagens) };
}
