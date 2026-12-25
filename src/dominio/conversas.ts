import { type Consulta, dataDe, horaDe, somarDias } from './agenda';

export type Conversa = {
  telefone: string;
  nome: string | null;
  triagem_status: 'pendente' | 'aprovada' | 'reprovada' | null;
  pausada: boolean;
  pausada_ate: string | null;
  ultima_mensagem_em: string | null;
  mensagens: number;
  proxima_consulta: string | null;
};
/** `clara` vazio: a mensagem chegou com a conversa pausada. */
export type Turno = { paciente: string; clara: string; em: string };
export type ConsultaDaConversa = Pick<Consulta, 'google_event_id' | 'inicio' | 'fim' | 'status' | 'medico_id' | 'medico_nome' | 'confirmada_em' | 'presenca'>;
export type ConversaCompleta = {
  telefone: string;
  paciente: {
    nome: string | null;
    triagem_status: NonNullable<Conversa['triagem_status']>;
    triagem_resumo: string | null;
    consentimento_lgpd_em: string | null;
    cadastrado_em: string;
  } | null;
  pausada: boolean;
  pausada_ate: string | null;
  turnos: Turno[];
  consultas: ConsultaDaConversa[];
};
/** A API entrega no máximo isto por conversa. */
export const MAX_TURNOS = 500;

/** A pausa acaba sozinha, mesmo sem reler a API. */
export const pausadaAgora = (c: Pick<Conversa, 'pausada' | 'pausada_ate'>, agora: number) => c.pausada && (!c.pausada_ate || Date.parse(c.pausada_ate) > agora);

/** "10:01", "ontem" ou "12/01" */
export function quandoNaLista(iso: string, hoje: string) {
  const d = dataDe(iso);
  return d === hoje ? horaDe(iso) : d === somarDias(hoje, -1) ? 'ontem' : `${d.slice(8)}/${d.slice(5, 7)}`;
}

export type Parte = { tipo: 'texto' | 'anexo'; texto: string };
const LEMBRETE = '[lembrete automático da clínica]';
/** Avisos que a automação escreve para a Clara no lugar do anexo. */
const AVISOS: [RegExp, string][] = [
  [/\[O paciente enviou uma foto ou vídeo\.[^\]]*\](?:\nLegenda:)?/g, 'Foto ou vídeo'],
  [/\[Texto do PDF enviado\]/g, 'PDF'],
  [/Anexo recebido sem conteúdo processável\.(?: Solicite ao paciente texto ou PDF\.)?/g, 'Anexo que a Clara não conseguiu abrir'],
];
export const ehLembrete = (t: Pick<Turno, 'paciente'>) => t.paciente.trim() === LEMBRETE;

/** Separa o que a pessoa escreveu dos avisos de anexo. */
export function partesDaMensagem(mensagem: string): Parte[] {
  let partes: Parte[] = [{ tipo: 'texto', texto: mensagem }];
  for (const [aviso, nome] of AVISOS)
    partes = partes.flatMap((p) => (p.tipo === 'anexo' ? [p] : p.texto.split(aviso).flatMap((texto, i): Parte[] => [...(i ? [{ tipo: 'anexo' as const, texto: nome }] : []), { tipo: 'texto', texto }])));
  return partes.map((p) => ({ ...p, texto: p.texto.trim() })).filter((p) => p.texto);
}

/** O *negrito* do WhatsApp: os trechos de posição ímpar são os destacados. */
export const comNegrito = (texto: string) => texto.split(/(?<![\p{L}\p{N}*])\*(\S(?:[^*\n]*\S)?)\*(?![\p{L}\p{N}*])/u);

export function turnosPorDia(turnos: Turno[]) {
  const dias: { data: string; turnos: Turno[] }[] = [];
  for (const t of turnos) {
    const data = dataDe(t.em);
    if (dias.at(-1)?.data === data) dias.at(-1)!.turnos.push(t);
    else dias.push({ data, turnos: [t] });
  }
  return dias;
}

export type TipoDePedido = 'acesso' | 'correcao' | 'exclusao' | 'revogar_consentimento' | 'outro';
export type Pedido = {
  id: number;
  telefone: string;
  /** Do cadastro atual. Depois da exclusão, vem vazio. */
  nome: string | null;
  tipo: TipoDePedido;
  detalhe: string;
  criado_em: string;
  prazo: string;
  atendido_em: string | null;
  atendido_por: string | null;
  nota: string | null;
};
export const TEXTO_DO_PEDIDO: Record<TipoDePedido, string> = {
  acesso: 'Acesso aos dados',
  correcao: 'Correção de dados',
  exclusao: 'Exclusão de dados',
  revogar_consentimento: 'Retirada do consentimento',
  outro: 'Outro pedido',
};

export type Exclusao = { consultas_canceladas: number; consultas_anonimizadas: number; mensagens_apagadas: number; cadastro_apagado: boolean };
/** O que a recepção precisa fazer em cada pedido. */
export const ORIENTACAO: Record<TipoDePedido, string> = {
  acesso: 'Envie ao paciente os dados que a clínica tem dele. O cadastro e as mensagens estão na conversa.',
  correcao: 'Corrija o que foi pedido e avise o paciente. O nome dá para corrigir por aqui.',
  exclusao: 'Avise o paciente e só depois exclua os dados.',
  revogar_consentimento: 'A Clara já parou de guardar o resumo do atendimento. Falta só responder ao paciente.',
  outro: 'Leia o pedido e responda ao paciente.',
};
export const MAX_NOTA = 500;
export const MAX_NOME = 120;
const contar = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;
export const trocas = (n: number) => contar(n, 'troca de mensagens', 'trocas de mensagens');
export const notaDaExclusao = (e: Exclusao) =>
  `Dados excluídos pelo painel. ${contar(e.consultas_canceladas, 'consulta futura cancelada', 'consultas futuras canceladas')}, ${contar(e.consultas_anonimizadas, 'passada', 'passadas')} sem o nome na agenda e ${trocas(e.mensagens_apagadas)} ${e.mensagens_apagadas === 1 ? 'apagada' : 'apagadas'}.`;
export const consultasAtualizadas = (n: number) => (n ? `${contar(n, 'consulta atualizada', 'consultas atualizadas')} no Google Agenda.` : undefined);
export const finalDoTelefone = (telefone: string) => telefone.replace(/\D/g, '').slice(-4);

/** "Vence hoje", "Vence em 2 dias", "Venceu há 1 dia" */
export function textoDoPrazo(prazo: string, hoje: string) {
  const dias = Math.round((Date.parse(`${prazo}T00:00:00Z`) - Date.parse(`${hoje}T00:00:00Z`)) / 86_400_000);
  const n = (d: number) => `${d} ${d === 1 ? 'dia' : 'dias'}`;
  return { dias, texto: dias < 0 ? `Venceu há ${n(-dias)}` : dias === 0 ? 'Vence hoje' : dias === 1 ? 'Vence amanhã' : `Vence em ${n(dias)}` };
}
