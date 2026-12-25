import 'server-only';
import type { Conversa } from '@/dominio/conversas';
import { referencias } from './contexto';

export type ConversaDaLista = Conversa & { ref: string };
export const comReferencia = (itens: Conversa[]): ConversaDaLista[] => itens.map((c) => ({ ...c, ref: referencias().fechar(c.telefone) }));
