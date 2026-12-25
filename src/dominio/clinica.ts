import type { RegrasDeAnexo } from './anexos';

/** Formatos de GET /clinica e textos derivados. */
export const DIAS = ['seg', 'ter', 'qua', 'qui', 'sex', 'sab', 'dom'] as const;
export type Dia = (typeof DIAS)[number];
export type Expediente = { inicio: string; fim: string; almoco?: { inicio: string; fim: string } | null };
export type Medico = {
  id: string;
  nome: string;
  especialidade: string;
  duracao_minutos: number;
  horarios: Record<Dia, Expediente | null>;
};
export type Clinica = {
  nome: string;
  fuso: string;
  equipe_humana: boolean;
  pausa_automatica_minutos: number;
  prazo_cancelamento_horas: number;
  antecedencia_minima_horas: number;
  janela_agendamento_dias: number;
  lembretes: { ativos: boolean; horas_antes: number };
  /** Só vem se a automação aceita arquivos. */
  anexos?: RegrasDeAnexo;
  medicos: Medico[];
};

/** O nome do médico pode vir vazio: aí vale a especialidade. */
export const nomeDoMedico = (m: Pick<Medico, 'nome' | 'especialidade'>) => m.nome.trim() || m.especialidade;

const NOMES: Record<Dia, string> = { seg: 'seg', ter: 'ter', qua: 'qua', qui: 'qui', sex: 'sex', sab: 'sáb', dom: 'dom' };

/** Junta dias seguidos com o mesmo horário: "seg a sex, 08:00 às 18:00". */
export function resumoDosHorarios(horarios: Medico['horarios']): string[] {
  const grupos: { de: Dia; ate: Dia; texto: string }[] = [];
  let anterior = '';
  for (const dia of DIAS) {
    const e = horarios[dia];
    const texto = e ? `${e.inicio} às ${e.fim}` : '';
    if (texto && texto === anterior) grupos.at(-1)!.ate = dia;
    else if (texto) grupos.push({ de: dia, ate: dia, texto });
    anterior = texto;
  }
  return grupos.map((g) => {
    const seguidos = DIAS.indexOf(g.ate) - DIAS.indexOf(g.de);
    const dias = seguidos === 0 ? NOMES[g.de] : `${NOMES[g.de]} ${seguidos === 1 ? 'e' : 'a'} ${NOMES[g.ate]}`;
    return `${dias}, ${g.texto}`;
  });
}

export function saudacao(agora: Date, fuso: string) {
  const hora = Number(new Intl.DateTimeFormat('pt-BR', { hour: 'numeric', hourCycle: 'h23', timeZone: fuso }).format(agora));
  return hora >= 5 && hora < 12 ? 'Bom dia' : hora >= 12 && hora < 18 ? 'Boa tarde' : 'Boa noite';
}

/** "Quinta, 24 de dezembro" */
export function dataPorExtenso(d: Date, fuso: string) {
  const t = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: fuso }).format(d);
  return t.charAt(0).toUpperCase() + t.slice(1).replace('-feira', '');
}

export const iniciais = (nome: string) => {
  const p = nome.replace(/^(dra?|clínica)\.?\s+/i, '').split(/\s+/).filter((x) => x && !/^d[aeo]s?$/i.test(x));
  return ((p[0]?.[0] ?? '') + (p.length > 1 ? p.at(-1)![0]! : '')).toUpperCase() || '?';
};
