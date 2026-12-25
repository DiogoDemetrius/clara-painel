import type { Arquivo } from './anexos';
import { type Consulta, dataDe, diaPorExtenso, horaDe, somarDias } from './agenda';

export type Conversa = {
  telefone: string;
  nome: string | null;
  triagem_status: 'pendente' | 'aprovada' | 'reprovada' | null;
  pausada: boolean;
  pausada_ate: string | null;
  ultima_mensagem_em: string | null;
  /** Até 80 letras. Anexo sem legenda vem com o texto vazio. */
  ultima_mensagem: Pick<Mensagem, 'autor' | 'tipo' | 'texto' | 'em'> | null;
  /** Pausada, e o último a falar foi o paciente. */
  aguardando_equipe: boolean;
  mensagens: number;
  proxima_consulta: string | null;
};
export type Mensagem = {
  id: number;
  /** `sistema` é o lembrete automático. */
  autor: 'paciente' | 'clara' | 'equipe' | 'sistema';
  origem: 'whatsapp' | 'automatico' | 'painel' | 'celular';
  /** E-mail de quem escreveu pelo painel. */
  usuario: string | null;
  tipo: 'texto' | 'audio' | 'imagem' | 'pdf' | 'outro';
  texto: string;
  /** Foto, áudio ou documento guardado. Mensagens antigas não têm. */
  arquivo?: Arquivo | null;
  /** Só no que a clínica envia. */
  situacao: 'enviando' | 'enviada' | 'entregue' | 'lida' | 'falhou' | null;
  /** Por que falhou, já escrito para a pessoa. */
  motivo: string | null;
  em: string;
};
export type MensagemNaTela = Omit<Mensagem, 'usuario'> & { quem: string | null };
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
  /** Prepara uma resposta agora. */
  clara_respondendo: boolean;
  mensagens: Mensagem[];
  consultas: ConsultaDaConversa[];
};
/** Mensagens lidas de cada vez. */
export const PAGINA_DE_MENSAGENS = 100;
/** O máximo que a API entrega de uma vez. */
export const MAX_MENSAGENS = 500;
export const MAX_TEXTO = 4000;

/** A pausa acaba sozinha, mesmo sem reler a API. */
export const pausadaAgora = (c: Pick<Conversa, 'pausada' | 'pausada_ate'>, agora: number) => c.pausada && (!c.pausada_ate || Date.parse(c.pausada_ate) > agora);

/** "10:01", "ontem" ou "12/01" */
export function quandoNaLista(iso: string, hoje: string) {
  const d = dataDe(iso);
  return d === hoje ? horaDe(iso) : d === somarDias(hoje, -1) ? 'ontem' : `${d.slice(8)}/${d.slice(5, 7)}`;
}

export type Parte = { tipo: 'texto' | 'anexo'; texto: string };
/** Avisos que a automação escrevia para a Clara no lugar do anexo. Ainda aparecem em mensagens antigas. */
const AVISOS: [RegExp, string][] = [
  [/\[O paciente enviou uma foto ou vídeo\.[^\]]*\](?:\nLegenda:)?/g, 'Foto ou vídeo'],
  [/\[Texto do PDF enviado\]/g, 'PDF'],
  [/Anexo recebido sem conteúdo processável\.(?: Solicite ao paciente texto ou PDF\.)?/g, 'Anexo que a Clara não conseguiu abrir'],
];
const ANEXO: Record<Mensagem['tipo'], string> = { texto: '', audio: 'Áudio', imagem: 'Foto ou vídeo', pdf: 'PDF', outro: 'Anexo' };
/** Anexo mandado pelo celular, sem legenda. */
const PELO_CELULAR = /^\[[^\]\n]+ enviad[oa] pelo celular da clínica\]$/;

/** Separa o anexo, que não fica guardado, do que foi escrito, da legenda ou da transcrição. */
export function partesDaMensagem({ tipo, texto }: Pick<Mensagem, 'tipo' | 'texto'>): Parte[] {
  if (tipo !== 'texto') {
    const escrito = PELO_CELULAR.test(texto.trim()) ? '' : texto.trim();
    return [{ tipo: 'anexo', texto: tipo === 'audio' && escrito ? 'Áudio, transcrito' : ANEXO[tipo] }, ...(escrito ? [{ tipo: 'texto' as const, texto: escrito }] : [])];
  }
  let partes: Parte[] = [{ tipo: 'texto', texto }];
  for (const [aviso, nome] of AVISOS)
    partes = partes.flatMap((p) => (p.tipo === 'anexo' ? [p] : p.texto.split(aviso).flatMap((texto, i): Parte[] => [...(i ? [{ tipo: 'anexo' as const, texto: nome }] : []), { tipo: 'texto', texto }])));
  return partes.map((p) => ({ ...p, texto: p.texto.trim() })).filter((p) => p.texto);
}

/** O *negrito* do WhatsApp: os trechos de posição ímpar são os destacados. */
export const comNegrito = (texto: string) => texto.split(/(?<![\p{L}\p{N}*])\*(\S(?:[^*\n]*\S)?)\*(?![\p{L}\p{N}*])/u);

const QUEM: Record<Mensagem['autor'], string> = { paciente: '', clara: 'Clara: ', equipe: 'Equipe: ', sistema: 'Lembrete: ' };
/** Uma linha para a lista de conversas. */
export function previaDaMensagem(m: Pick<Mensagem, 'autor' | 'tipo' | 'texto'>) {
  // O aviso antigo de foto é comprido e chega cortado.
  const antiga = /^\[O paciente enviou uma foto/.test(m.texto);
  const partes = antiga ? [{ texto: ANEXO.imagem }] : partesDaMensagem(m);
  const texto = (partes.at(-1)?.texto ?? '').replace(/\*(\S[^*]*)\*/g, '$1').replace(/\s+/g, ' ');
  return QUEM[m.autor] + texto;
}

const JUNTAS = 5 * 60_000;
type Falada = Pick<MensagemNaTela, 'autor' | 'origem' | 'quem' | 'em'>;
export type Fala<M> = { mensagens: M[] };
/** Por dia e, dentro dele, junta o que a mesma pessoa mandou em seguida. */
export function falasPorDia<M extends Falada>(mensagens: M[]) {
  const dias: { data: string; falas: Fala<M>[] }[] = [];
  for (const m of mensagens) {
    const data = dataDe(m.em);
    if (dias.at(-1)?.data !== data) dias.push({ data, falas: [] });
    const { falas } = dias.at(-1)!;
    const u = falas.at(-1)?.mensagens.at(-1);
    if (u && u.autor === m.autor && u.origem === m.origem && u.quem === m.quem && Date.parse(m.em) - Date.parse(u.em) < JUNTAS) falas.at(-1)!.mensagens.push(m);
    else falas.push({ mensagens: [m] });
  }
  return dias;
}

/** Junta as mensagens que já estavam na tela com as recém-lidas. As antigas só saem se a conversa encolheu. */
export function juntarMensagens<M extends { id: number }>(vistas: M[], novas: M[]) {
  const primeira = novas[0]?.id;
  return primeira === undefined || novas.length < PAGINA_DE_MENSAGENS ? novas : [...vistas.filter((m) => m.id < primeira), ...novas];
}

// ---- Textos prontos para avisar o paciente ----

const oi = (nome: string | null, clinica: string) => `Oi${nome?.trim() ? `, ${nome.trim().split(/\s+/)[0]}` : ''}! Aqui é da ${clinica}.`;
type Avisada = { nome: string | null; clinica: string; medico: string; inicio: string };
const quando = (iso: string) => `${diaPorExtenso(dataDe(iso))}, às ${horaDe(iso)}`;
export const textoDaRemarcacao = (a: Avisada) => `${oi(a.nome, a.clinica)} Sua consulta (${a.medico}) mudou para ${quando(a.inicio)}. Tudo bem para você?`;
export const textoDoCancelamento = (a: Avisada) => `${oi(a.nome, a.clinica)} A sua consulta (${a.medico}) de ${quando(a.inicio)} foi cancelada. Quer marcar outro dia?`;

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

export type Exclusao = { consultas_canceladas: number; consultas_anonimizadas: number; mensagens_apagadas: number; arquivos_apagados?: number; cadastro_apagado: boolean };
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
export const contarMensagens = (n: number) => (n >= MAX_MENSAGENS ? `mais de ${MAX_MENSAGENS - 1} mensagens` : contar(n, 'mensagem', 'mensagens'));
export const notaDaExclusao = (e: Exclusao) =>
  `Dados excluídos pelo painel. ${contar(e.consultas_canceladas, 'consulta futura cancelada', 'consultas futuras canceladas')}, ${contar(e.consultas_anonimizadas, 'passada', 'passadas')} sem o nome na agenda e ${contar(e.mensagens_apagadas, 'mensagem', 'mensagens')} ${e.mensagens_apagadas === 1 ? 'apagada' : 'apagadas'}${e.arquivos_apagados ? `, com ${contar(e.arquivos_apagados, 'arquivo', 'arquivos')}` : ''}.`;
export const consultasAtualizadas = (n: number) => (n ? `${contar(n, 'consulta atualizada', 'consultas atualizadas')} no Google Agenda.` : undefined);
export const finalDoTelefone = (telefone: string) => telefone.replace(/\D/g, '').slice(-4);

/** "Vence hoje", "Vence em 2 dias", "Venceu há 1 dia" */
export function textoDoPrazo(prazo: string, hoje: string) {
  const dias = Math.round((Date.parse(`${prazo}T00:00:00Z`) - Date.parse(`${hoje}T00:00:00Z`)) / 86_400_000);
  const n = (d: number) => `${d} ${d === 1 ? 'dia' : 'dias'}`;
  return { dias, texto: dias < 0 ? `Venceu há ${n(-dias)}` : dias === 0 ? 'Vence hoje' : dias === 1 ? 'Vence amanhã' : `Vence em ${n(dias)}` };
}
