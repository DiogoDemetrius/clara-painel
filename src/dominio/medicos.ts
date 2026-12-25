import { type Dia, DIAS, type Expediente, type Medico } from './clinica';

/** Formatos de GET /medicos. Campo `null` usa o padrão da clínica. */
export type Semana = Medico['horarios'];
export type DadosDoMedico = {
  nome: string;
  especialidade: string;
  atende: string;
  calendar_id: string;
  duracao_minutos: number | null;
  intervalo_minutos: number | null;
  valores: string | null;
  horarios: Semana | null;
};
export type MedicoCadastrado = DadosDoMedico & { id: string; ativo: boolean; consultas_futuras: number };
export type Padrao = { duracao_minutos: number; intervalo_minutos: number; valores: string; horarios: Semana };
export type CadastroDeMedicos = { itens: MedicoCadastrado[]; padrao: Padrao; nao_atende: string; email_da_agenda: string | null };

/** Limites da API de gestão. */
export const LIMITES = { nome: 120, especialidade: 120, atende: 2000, valores: 2000, calendar_id: 300, duracao: { min: 5, max: 480 }, intervalo: { min: 0, max: 240 } };

export const NOME_DO_DIA: Record<Dia, string> = { seg: 'Segunda', ter: 'Terça', qua: 'Quarta', qui: 'Quinta', sex: 'Sexta', sab: 'Sábado', dom: 'Domingo' };

function problemaDoDia(dia: Dia, e: Expediente) {
  const n = NOME_DO_DIA[dia];
  const horas = [e.inicio, e.fim, ...(e.almoco ? [e.almoco.inicio, e.almoco.fim] : [])];
  if (!horas.every((h) => /^([01]\d|2[0-3]):[0-5]\d$/.test(h))) return `${n}: preencha todos os horários.`;
  if (e.fim <= e.inicio) return `${n}: o fim precisa ser depois do início.`;
  if (e.almoco && (e.almoco.fim <= e.almoco.inicio || e.almoco.inicio < e.inicio || e.almoco.fim > e.fim)) return `${n}: o almoço precisa ficar dentro do expediente.`;
  return undefined;
}
/** O primeiro problema da semana, ou `undefined` se está tudo certo. */
export function problemaDosHorarios(s: Semana) {
  if (!DIAS.some((d) => s[d])) return 'Escolha pelo menos um dia de atendimento.';
  for (const d of DIAS) { const e = s[d]; const p = e && problemaDoDia(d, e); if (p) return p; }
  return undefined;
}

/** Copia o horário de um dia para os outros dias já ligados. */
export const repetirHorario = (s: Semana, de: Dia): Semana => Object.fromEntries(DIAS.map((d) => [d, s[d] && structuredClone(s[de])])) as Semana;

const mesmaSemana = (a: Semana | null, b: Semana | null) => {
  const plano = (s: Semana | null) => s && JSON.stringify(DIAS.map((d) => { const e = s[d]; return e && [e.inicio, e.fim, e.almoco ? [e.almoco.inicio, e.almoco.fim] : null]; }));
  return plano(a) === plano(b);
};
/** Só o que mudou, como o PATCH pede. Não desfaz o que outra pessoa mexeu em outro campo. */
export function mudancas(antes: DadosDoMedico, depois: DadosDoMedico): Partial<DadosDoMedico> {
  const iguais = (k: keyof DadosDoMedico) =>
    k === 'horarios' ? mesmaSemana(antes.horarios, depois.horarios) : k === 'valores' ? (antes.valores ?? '') === (depois.valores ?? '') : antes[k] === depois[k];
  return Object.fromEntries((Object.keys(depois) as (keyof DadosDoMedico)[]).filter((k) => !iguais(k)).map((k) => [k, depois[k]]));
}

// ---- Conflito com o que a clínica não atende ----

const COMUNS = new Set(['para', 'com', 'sem', 'por', 'que', 'dos', 'das', 'nos', 'nas', 'uma', 'tipo', 'casos', 'caso', 'outros', 'outras', 'atendimento', 'atendimentos', 'consulta', 'consultas', 'nao', 'atende', 'atendemos', 'clinica']);
const singular = (p: string) => p.replace(/oes$/, 'ao').replace(/([rz])es$/, '$1').replace(/([aeou])is$/, '$1l').replace(/s$/, '');
const palavras = (t: string) =>
  t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().split(/[^a-z0-9]+/).filter((p) => p.length > 2 && !COMUNS.has(p)).map(singular);

/** Trechos de `nao_atende` que aparecem no texto do médico. É um aviso, não uma proibição: quem decide é a pessoa. */
export function conflitos(naoAtende: string, m: Pick<DadosDoMedico, 'especialidade' | 'atende'>): string[] {
  const doMedico = new Set(palavras(`${m.especialidade} ${m.atende}`));
  return naoAtende
    .split(/[,;.()\n]|\s(?:e|ou)\s/)
    .map((t) => t.trim())
    .filter((t) => { const p = palavras(t); return p.length > 0 && p.every((x) => doMedico.has(x)); });
}
