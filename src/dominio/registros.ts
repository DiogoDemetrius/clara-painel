import { dataDe } from './agenda';

export type Alerta = { id: number; tipo: string; detalhe: string; paciente: string | null; criado_em: string };
export type Acesso = { id: number; usuario: string; metodo: string; rota: string; status: number; criado_em: string };

/** Vale para qualquer texto técnico: um erro pode trazer o número junto. */
export const mascararNumeros = (texto: string) => texto.replace(/\+?\d(?:[\s().-]{0,2}\d){9,14}(?!\d)/g, (n) => `•••${n.replace(/\D/g, '').slice(-4)}`);
const final = (telefone: string) => { const d = telefone.replace(/\D/g, ''); return d.length >= 4 ? `final ${d.slice(-4)}` : ''; };

// ---- Alertas ----

const LIDOS: Record<string, string> = { audio: 'um áudio', imagem: 'uma foto', pdf: 'um PDF' };
const ALERTAS: [RegExp, (m: RegExpExecArray) => { titulo: string; dica: string }][] = [
  [/^a IA não conseguiu responder$/, () => ({ titulo: 'A Clara não conseguiu responder', dica: 'O paciente pode estar esperando. Confira a conversa no celular da clínica.' })],
  [/^mensagem não enviada$/, () => ({ titulo: 'Uma mensagem não foi enviada', dica: 'Veja se o WhatsApp da clínica está conectado e responda por lá.' })],
  [/^ferramenta .+ falhou$/, () => ({ titulo: 'A Clara não completou uma tarefa', dica: 'Confira na conversa se faltou marcar, remarcar ou cancelar algo.' })],
  [/^lembretes não enviados$/, () => ({ titulo: 'Os lembretes não saíram', dica: 'Se continuar, avise os pacientes de amanhã pelo celular da clínica.' })],
  [/^limpeza de dados antigos falhou$/, () => ({ titulo: 'A limpeza de dados antigos falhou', dica: 'Ela tenta de novo sozinha. Se repetir, avise o suporte.' })],
  [/^não foi possível ler (\w+)$/, (m) => ({ titulo: `Não deu para ler ${LIDOS[m[1]!] ?? 'um anexo'}`, dica: 'Peça ao paciente para mandar de novo ou escrever.' })],
];
export function explicarAlerta(tipo: string) {
  for (const [r, f] of ALERTAS) { const m = r.exec(tipo); if (m) return f(m); }
  const t = mascararNumeros(tipo.trim());
  return { titulo: t.charAt(0).toUpperCase() + t.slice(1), dica: 'Se repetir, avise o suporte.' };
}

// ---- Auditoria ----

export type Descricao = { acao: string; alvo: string; muda: boolean };
const dia = (d: string | null) => (d && /^\d{4}-\d\d-\d\d$/.test(d) ? `${d.slice(8)}/${d.slice(5, 7)}` : '');
const decodificar = (t: string) => { try { return decodeURIComponent(t); } catch { return ''; } };
const NA_CONSULTA: Record<string, string> = { remarcar: 'Remarcou uma consulta', cancelar: 'Cancelou uma consulta', confirmar: 'Confirmou uma consulta', presenca: 'Registrou presença' };

/** Traduz a rota sem nunca devolver telefone completo, termo de busca ou identificador. */
export function descreverAcesso({ metodo, rota }: Pick<Acesso, 'metodo' | 'rota'>): Descricao {
  const [caminho = '', query = ''] = rota.split('?');
  const q = new URLSearchParams(query);
  const [recurso = '', id = '', acao = ''] = caminho.replace(/^\/gestao\/v1\/?/, '').split('/').map(decodificar);
  const muda = metodo !== 'GET';
  const r = (texto: string, alvo = ''): Descricao => ({ acao: texto, alvo, muda });
  switch (`${metodo} ${recurso}`) {
    case 'GET clinica': return r('Leu os dados da clínica');
    case 'GET agenda': { const [de, ate] = [dia(q.get('de')), dia(q.get('ate'))]; return r('Viu a agenda', de && ate && de !== ate ? `${de} a ${ate}` : de); }
    case 'GET horarios': return r('Viu horários livres', dia(q.get('data')));
    case 'POST consultas': return id ? r(NA_CONSULTA[acao] ?? 'Mudou uma consulta') : r('Marcou uma consulta');
    case 'POST bloqueios': return r('Bloqueou um horário');
    case 'DELETE bloqueios': return r('Removeu um bloqueio');
    case 'GET conversas': return id ? r('Abriu uma conversa', final(id)) : q.get('busca') ? r('Buscou conversas', 'termo oculto') : r('Viu a lista de conversas', q.get('pausadas') === 'true' ? 'pausadas' : '');
    case 'POST conversas': return r(acao === 'pausar' ? 'Pausou a Clara' : acao === 'liberar' ? 'Liberou a Clara' : 'Mudou uma conversa', final(id));
    case 'GET privacidade': return r('Viu os pedidos LGPD');
    case 'POST privacidade': return r('Atendeu um pedido LGPD', /^\d{1,9}$/.test(id) ? `nº ${id}` : '');
    case 'DELETE pacientes': return r('Excluiu os dados de um paciente', final(id));
    case 'GET alertas': return r('Viu os alertas');
    case 'GET auditoria': return r('Viu a auditoria');
    default: return r(muda ? 'Fez outra mudança' : 'Fez outra leitura');
  }
}

/** Junta repetições seguidas: a tela relida a cada dois minutos vira uma linha só. A mais nova vem primeiro. */
export function juntarSeguidos<T extends { criado_em: string }>(itens: T[], chave: (x: T) => string) {
  const r: (T & { vezes: number; desde: string })[] = [];
  for (const x of itens) {
    const u = r.at(-1);
    if (u && chave(u) === chave(x) && dataDe(u.criado_em) === dataDe(x.criado_em)) { u.vezes++; u.desde = x.criado_em; }
    else r.push({ ...x, vezes: 1, desde: x.criado_em });
  }
  return r;
}
export function porDia<T extends { criado_em: string }>(itens: T[]) {
  const dias: { data: string; itens: T[] }[] = [];
  for (const x of itens) {
    const data = dataDe(x.criado_em);
    if (dias.at(-1)?.data === data) dias.at(-1)!.itens.push(x);
    else dias.push({ data, itens: [x] });
  }
  return dias;
}
