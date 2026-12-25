import 'server-only';
import { createHash } from 'node:crypto';
import type { Conversa } from '@/dominio/conversas';
import { referencias } from './contexto';

export type ConversaDaLista = Conversa & { ref: string };
export const comReferencia = (itens: Conversa[]): ConversaDaLista[] => itens.map((c) => ({ ...c, ref: referencias().fechar(c.telefone) }));

/** Muda quando qualquer conversa da lista muda. */
export const versaoDasConversas = (itens: Conversa[]) => createHash('sha256').update(JSON.stringify(itens)).digest('base64url').slice(0, 22);
