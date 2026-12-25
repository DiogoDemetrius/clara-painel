'use client';

import { useSyncExternalStore } from 'react';
import { toast } from 'sonner';
import { enviarMensagem } from '@/app/(painel)/conversas/acoes';
import { SEM_CONEXAO } from '@/dominio/resultado';

/**
 * Rascunhos e envios de cada conversa. Ficam só na memória da aba (nunca no disco) e somem ao sair:
 * trocar de conversa no meio não perde o que foi escrito.
 */
export type Pendente = { idCliente: string; texto: string; /** Já aceita: some quando aparecer na conversa. */ id?: number; erro?: string };
type Caixa = { rascunho: string; pendentes: Pendente[] };
const VAZIA: Caixa = { rascunho: '', pendentes: [] };
const caixas = new Map<string, Caixa>();
const ouvintes = new Set<() => void>();
/** Conversa aberta agora. */
let aberta = '';

function mudar(telefone: string, fn: (c: Caixa) => Partial<Caixa>) {
  const c = caixas.get(telefone) ?? VAZIA;
  caixas.set(telefone, { ...c, ...fn(c) });
  for (const f of ouvintes) f();
}
const assinar = (f: () => void) => { ouvintes.add(f); return () => { ouvintes.delete(f); }; };
export const useCaixa = (telefone: string) => useSyncExternalStore(assinar, () => caixas.get(telefone) ?? VAZIA, () => VAZIA);

export const esquecerEnvios = () => { caixas.clear(); };
export const abrirCaixa = (telefone: string) => { aberta = telefone; return () => { aberta = ''; }; };
export const escrever = (telefone: string, rascunho: string) => mudar(telefone, () => ({ rascunho }));
/** Não passa por cima do que a pessoa já estava escrevendo. */
export const sugerir = (telefone: string, texto: string) => mudar(telefone, (c) => ({ rascunho: c.rascunho.trim() ? c.rascunho : texto }));
export const descartar = (telefone: string, idCliente: string) => mudar(telefone, (c) => ({ pendentes: c.pendentes.filter((p) => p.idCliente !== idCliente) }));

/** O mesmo `idCliente` vale para as novas tentativas: a automação não envia duas vezes. */
export async function enviar(telefone: string, texto: string, idCliente: string = crypto.randomUUID()) {
  const marcar = (p: Partial<Pendente>) => mudar(telefone, (c) => ({ pendentes: c.pendentes.map((x) => (x.idCliente === idCliente ? { ...x, ...p } : x)) }));
  mudar(telefone, (c) => ({ pendentes: c.pendentes.some((x) => x.idCliente === idCliente) ? c.pendentes : [...c.pendentes.filter((x) => !x.id), { idCliente, texto }] }));
  marcar({ erro: undefined });
  const r = await enviarMensagem(telefone, texto, idCliente).catch(() => SEM_CONEXAO);
  if (r.ok) return marcar({ id: r.id });
  marcar({ erro: r.erro });
  if (aberta !== telefone) toast.error('Uma mensagem não foi enviada', { description: 'Ela continua guardada na conversa.' });
}
