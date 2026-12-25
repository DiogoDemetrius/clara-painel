import 'server-only';
import { cache } from 'react';
import { type Consulta, somarDias } from '@/dominio/agenda';
import { MAX_MENSAGENS, type ConversaCompleta } from '@/dominio/conversas';
import { resumoEDesta } from '@/dominio/medico';
import { agora, clinica, dados, type Quem, referencias } from './contexto';
import { ErroDaApi } from './dados/erros';
import { exigirMedico } from './sessao';

type Eu = Quem & { medicoId: string };

/** Quem é, na lista da clínica. Sem `medico`, o cadastro foi desativado. */
export const euMedico = cache(async () => {
  const u = await exigirMedico();
  const c = await clinica(u);
  return { u, clinica: c, medico: c.medicos.find((m) => m.id === u.medicoId) };
});

/** Só a agenda de quem está logado. É por aqui que a área do médico chega a qualquer paciente. */
export const minhaAgenda = cache(async (de: string, ate: string) => {
  const u = await exigirMedico();
  const a = await dados(u).agenda(de, ate, u.medicoId);
  return {
    consultas: a.consultas.filter((c) => c.medico_id === u.medicoId && c.status !== 'cancelada'),
    bloqueios: a.bloqueios.filter((b) => b.medico_id === u.medicoId),
  };
});
/** undefined se a consulta não é deste médico, foi cancelada ou mudou de dia. */
export const minhaConsulta = async (id: string, dia: string) => (await minhaAgenda(dia, dia)).consultas.find((c) => c.google_event_id === id);

/** Fica na memória por pouco tempo: poupa a API e a auditoria a cada releitura da tela. */
class Curta<T> {
  private readonly itens = new Map<string, { ate: number; valor: T }>();
  private readonly validade: number;
  constructor(validade: number) {
    this.validade = validade;
  }
  ler(chave: string) {
    const x = this.itens.get(chave);
    return x && x.ate > Date.now() ? x.valor : undefined;
  }
  guardar(chave: string, valor: T) {
    const t = Date.now();
    for (const [k, x] of this.itens) if (x.ate <= t) this.itens.delete(k);
    this.itens.set(chave, { ate: t + this.validade, valor });
    return valor;
  }
}
const g = globalThis as { doMedico?: { motivos: Curta<string | null>; arquivos: Curta<Set<number>> } };
const memoria = (g.doMedico ??= { motivos: new Curta(5 * 60_000), arquivos: new Curta(10 * 60_000) });
const chave = (u: Eu, ...resto: string[]) => JSON.stringify([u.sala ?? '', u.medicoId, ...resto]);
const semMais = (telefone: string) => telefone.replace(/\D/g, '');

/** Só os arquivos que o próprio paciente mandou. Áudio é conversa, e fica com a recepção. */
const arquivosDoPaciente = (c: ConversaCompleta) => c.mensagens.flatMap((m) => (m.autor === 'paciente' && m.arquivo && !m.arquivo.mime.startsWith('audio/') ? [{ id: Number(m.id), em: m.em, nome: m.arquivo.nome, mime: m.arquivo.mime }] : []));
const lembrarArquivos = (u: Eu, telefone: string, c: ConversaCompleta) => memoria.arquivos.guardar(chave(u, semMais(telefone)), new Set(arquivosDoPaciente(c).map((a) => a.id)));

/** O que ajuda no atendimento. As mensagens não saem daqui. */
export const fichaDoPaciente = cache(async (consulta: Consulta) => {
  const { u } = await euMedico();
  const { telefone } = consulta.paciente;
  try {
    const c = await dados(u).conversa(semMais(telefone), { limite: MAX_MENSAGENS });
    lembrarArquivos(u, telefone, c);
    const ref = referencias().fechar(telefone);
    return {
      resumo: c.paciente?.triagem_resumo?.trim() || null,
      consultas: c.consultas,
      arquivos: arquivosDoPaciente(c).reverse().map((a) => ({ ...a, src: `/api/arquivos/${ref}/${a.id}` })),
    };
  } catch (e) {
    if (e instanceof ErroDaApi && e.codigo === 'conversa_nao_encontrada') return { resumo: null, consultas: [], arquivos: [] };
    throw e;
  }
});
export type Ficha = Awaited<ReturnType<typeof fichaDoPaciente>>;
export type ArquivoDoPaciente = Ficha['arquivos'][number];

/** O motivo numa linha, para a lista do dia. Se a leitura falhar, a lista aparece sem ele. */
export async function motivoDaConsulta(consulta: Consulta) {
  const { u } = await euMedico();
  const k = chave(u, consulta.google_event_id);
  const guardado = memoria.motivos.ler(k);
  if (guardado !== undefined) return guardado;
  try {
    const c = await dados(u).conversa(semMais(consulta.paciente.telefone), { limite: 1 });
    return memoria.motivos.guardar(k, resumoEDesta(consulta, c.consultas, agora()) ? c.paciente?.triagem_resumo?.trim() || null : null);
  } catch (e) {
    if (e instanceof ErroDaApi) return null;
    throw e;
  }
}

/** Para a rota de arquivos: o paciente tem consulta com este médico, e foi ele quem mandou o arquivo. */
export async function podeVerArquivo(u: Quem & { medicoId: string | null }, telefone: string, id: number) {
  if (!u.medicoId) return false;
  const eu = { ...u, medicoId: u.medicoId };
  const guardados = memoria.arquivos.ler(chave(eu, semMais(telefone)));
  if (guardados?.has(id)) return true;
  const c = await dados(u).conversa(semMais(telefone), { limite: MAX_MENSAGENS });
  if (!c.consultas.some((x) => x.medico_id === eu.medicoId && x.status !== 'cancelada')) return false;
  return lembrarArquivos(eu, telefone, c).has(id);
}

/** Até onde a tela de bloqueio enxerga a agenda. A API aceita 62 dias por vez. */
export const DIAS_A_FRENTE = 61;
export const proximosDias = (hoje: string) => minhaAgenda(hoje, somarDias(hoje, DIAS_A_FRENTE));
