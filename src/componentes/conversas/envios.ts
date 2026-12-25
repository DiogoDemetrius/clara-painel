'use client';

import { useSyncExternalStore } from 'react';
import { toast } from 'sonner';
import { enviarMensagem } from '@/app/(painel)/conversas/acoes';
import { type Resultado, SEM_CONEXAO } from '@/dominio/resultado';

/**
 * Rascunhos, arquivos escolhidos e envios de cada conversa. Ficam só na memória da aba (nunca no disco)
 * e somem ao sair: trocar de conversa no meio não perde o que foi escrito.
 */
export type Envio = { texto: string; arquivo?: File; /** Gravado na hora, em segundos. */ voz?: number };
export type Pendente = Envio & { idCliente: string; /** Já aceita: some quando aparecer na conversa. */ id?: number; erro?: string };
type Caixa = { rascunho: string; arquivos: File[]; pendentes: Pendente[] };
const VAZIA: Caixa = { rascunho: '', arquivos: [], pendentes: [] };
const caixas = new Map<string, Caixa>();
const ouvintes = new Set<() => void>();
/** Conversa aberta agora. */
let aberta = '';
/** Um de cada vez por conversa: o que foi enviado antes chega antes, mesmo com arquivo pesado. */
const filas = new Map<string, Promise<unknown>>();

const urls = new Map<File, string>();
export function urlDo(f: File) {
  if (!urls.has(f)) urls.set(f, URL.createObjectURL(f));
  return urls.get(f)!;
}
function soltar(f?: File) {
  const u = f && urls.get(f);
  if (u) { URL.revokeObjectURL(u); urls.delete(f); }
}

function mudar(telefone: string, fn: (c: Caixa) => Partial<Caixa>) {
  const c = caixas.get(telefone) ?? VAZIA;
  caixas.set(telefone, { ...c, ...fn(c) });
  for (const f of ouvintes) f();
}
const assinar = (f: () => void) => { ouvintes.add(f); return () => { ouvintes.delete(f); }; };
export const useCaixa = (telefone: string) => useSyncExternalStore(assinar, () => caixas.get(telefone) ?? VAZIA, () => VAZIA);

export const esquecerEnvios = () => { caixas.clear(); for (const f of [...urls.keys()]) soltar(f); };
export const abrirCaixa = (telefone: string) => { aberta = telefone; return () => { aberta = ''; }; };
export const escrever = (telefone: string, rascunho: string) => mudar(telefone, () => ({ rascunho }));
export const escolher = (telefone: string, novos: File[]) => mudar(telefone, (c) => ({ arquivos: [...c.arquivos, ...novos] }));
export const tirar = (telefone: string, f: File) => { mudar(telefone, (c) => ({ arquivos: c.arquivos.filter((x) => x !== f) })); soltar(f); };
export const esvaziar = (telefone: string) => mudar(telefone, () => ({ rascunho: '', arquivos: [] }));
/** Não passa por cima do que a pessoa já estava escrevendo. */
export const sugerir = (telefone: string, texto: string) => mudar(telefone, (c) => ({ rascunho: c.rascunho.trim() ? c.rascunho : texto }));
export function descartar(telefone: string, p: Pendente) {
  mudar(telefone, (c) => ({ pendentes: c.pendentes.filter((x) => x.idCliente !== p.idCliente) }));
  soltar(p.arquivo);
}

async function enviarArquivo(telefone: string, { texto, arquivo, voz }: Envio, idCliente: string): Promise<Resultado<{ id: number }>> {
  const f = new FormData();
  for (const [n, v] of Object.entries({ telefone, id_cliente: idCliente, legenda: texto, voz: String(voz !== undefined), duracao: String(voz ?? 0) })) f.set(n, v);
  f.set('arquivo', arquivo!);
  const r = await fetch('/api/anexos', { method: 'POST', body: f, redirect: 'manual' });
  // A sessão acabou: recarregar leva ao login.
  if (r.type === 'opaqueredirect') { location.reload(); return SEM_CONEXAO; }
  return (await r.json()) as Resultado<{ id: number }>;
}

/** O mesmo `idCliente` vale para as novas tentativas: a automação não envia duas vezes. */
export async function enviar(telefone: string, envio: Envio, idCliente: string = crypto.randomUUID()) {
  const marcar = (p: Partial<Pendente>) => mudar(telefone, (c) => ({ pendentes: c.pendentes.map((x) => (x.idCliente === idCliente ? { ...x, ...p } : x)) }));
  mudar(telefone, (c) => {
    if (c.pendentes.some((x) => x.idCliente === idCliente)) return {};
    for (const x of c.pendentes) if (x.id) soltar(x.arquivo);
    return { pendentes: [...c.pendentes.filter((x) => !x.id), { ...envio, idCliente }] };
  });
  marcar({ erro: undefined });
  const vez = (filas.get(telefone) ?? Promise.resolve()).then(() => (envio.arquivo ? enviarArquivo(telefone, envio, idCliente) : enviarMensagem(telefone, envio.texto, idCliente))).catch(() => SEM_CONEXAO);
  filas.set(telefone, vez);
  const r = await vez;
  if (r.ok) return marcar({ id: r.id });
  marcar({ erro: r.erro });
  if (aberta !== telefone) toast.error('Uma mensagem não foi enviada', { description: 'Ela continua guardada na conversa.' });
}
