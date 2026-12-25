import { type Clinica, DIAS, type Expediente, type Medico } from './clinica';

/**
 * Regras da agenda. Os instantes da API já vêm no fuso da clínica (2026-12-22T09:00:00.000-03:00):
 * data e hora saem do próprio texto, sem depender do fuso do servidor nem do navegador.
 */
export type Presenca = 'compareceu' | 'faltou';
export type Consulta = {
  google_event_id: string;
  inicio: string;
  fim: string;
  status: 'agendada' | 'remarcada' | 'cancelada';
  medico_id: string;
  /** Vem também de médico desativado, que não está mais em GET /clinica. */
  medico_nome: string;
  paciente: { telefone: string; nome: string | null };
  confirmada_em: string | null;
  lembrete_enviado_em: string | null;
  marcada_em: string;
  presenca: Presenca | null;
};
export type Bloqueio = {
  id: string;
  medico_id: string;
  titulo: string;
  inicio: string;
  fim: string;
  dia_inteiro: boolean;
  da_clinica: boolean;
  removivel: boolean;
};
export type Agenda = { de: string; ate: string; consultas: Consulta[]; bloqueios: Bloqueio[] };
export type HorariosLivres = { data: string; horarios: { inicio: string; rotulo: string }[]; motivo?: string };
export type Visao = 'dia' | 'semana';

// ---- Datas (AAAA-MM-DD) e horas ----

export const dataDe = (iso: string) => iso.slice(0, 10);
export const horaDe = (iso: string) => iso.slice(11, 16);
export const paraMinutos = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));
export const paraHora = (min: number) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;
export const minutosDe = (iso: string) => paraMinutos(horaDe(iso));

const emUtc = (data: string) => new Date(`${data}T00:00:00Z`);
export const dataValida = (v: unknown): v is string =>
  typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(emUtc(v).getTime()) && emUtc(v).toISOString().startsWith(v);
export function somarDias(data: string, dias: number) {
  const d = emUtc(data);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}
/** 0 = segunda, 6 = domingo. */
export const diaDaSemana = (data: string) => (emUtc(data).getUTCDay() + 6) % 7;
export const semanaDe = (data: string) => {
  const segunda = somarDias(data, -diaDaSemana(data));
  return Array.from({ length: 7 }, (_, i) => somarDias(segunda, i));
};
/** Dias do mês em semanas completas, de segunda a domingo. */
export function mesEmSemanas(mes: string) {
  const primeiro = semanaDe(`${mes}-01`)[0]!;
  const semanas = Array.from({ length: 6 }, (_, s) => Array.from({ length: 7 }, (_, d) => somarDias(primeiro, s * 7 + d)));
  return semanas.filter((s) => s.some((d) => d.startsWith(mes)));
}

const formato = (o: Intl.DateTimeFormatOptions) => {
  const f = new Intl.DateTimeFormat('pt-BR', { ...o, timeZone: 'UTC' });
  return (data: string) => f.format(emUtc(data));
};
const maiuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
export const mesPorExtenso = (() => { const f = formato({ month: 'long', year: 'numeric' }); return (mes: string) => maiuscula(f(`${mes}-01`)); })();
export const diaCurto = (() => { const f = formato({ weekday: 'short' }); return (d: string) => f(d).replace('.', ''); })();
const longo = formato({ weekday: 'long', day: 'numeric', month: 'long' });
/** "terça, 12 de janeiro" */
export const diaPorExtenso = (d: string) => longo(d).replace('-feira', '');
const mesLongo = formato({ month: 'long' });

/** "Terça, 12 de janeiro" ou "11 a 17 de janeiro" / "28 de dezembro a 3 de janeiro". */
export function tituloDoPeriodo(visao: Visao, data: string) {
  if (visao === 'dia') return maiuscula(diaPorExtenso(data));
  const s = semanaDe(data);
  const [de, ate] = [s[0]!, s[6]!];
  const dia = (d: string) => String(Number(d.slice(8)));
  return de.slice(0, 7) === ate.slice(0, 7) ? `${dia(de)} a ${dia(ate)} de ${mesLongo(ate)}` : `${dia(de)} de ${mesLongo(de)} a ${dia(ate)} de ${mesLongo(ate)}`;
}

/** "Hoje", "Ontem" ou "Terça, 12 de janeiro" */
export const nomeDoDia = (d: string, hoje: string) => (d === hoje ? 'Hoje' : d === somarDias(hoje, -1) ? 'Ontem' : maiuscula(diaPorExtenso(d)));

/** "ontem às 09:00", "hoje às 09:00" ou "12/01 às 09:00" */
export function quandoCurto(iso: string, hoje: string) {
  const d = dataDe(iso);
  const dia = d === hoje ? 'hoje' : d === somarDias(hoje, -1) ? 'ontem' : d === somarDias(hoje, 1) ? 'amanhã' : `${d.slice(8)}/${d.slice(5, 7)}`;
  return `${dia} às ${horaDe(iso)}`;
}

const relogios = new Map<string, Intl.DateTimeFormat>();
/** Criar o formatador é caro; usar é barato. */
function relogioDe(fuso: string) {
  let f = relogios.get(fuso);
  if (!f) relogios.set(fuso, (f = new Intl.DateTimeFormat('en-CA', { timeZone: fuso, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })));
  return f;
}

/** Data e minutos de um instante no relógio da clínica. */
export function naClinica(instante: number, fuso: string) {
  const p = Object.fromEntries(
    relogioDe(fuso)
      .formatToParts(instante)
      .map((x) => [x.type, x.value]),
  );
  return { data: `${p.year}-${p.month}-${p.day}`, minutos: Number(p.hour) * 60 + Number(p.minute) };
}

/** Monta o instante ISO com o deslocamento do fuso naquela data. */
export function instanteNaClinica(data: string, hhmm: string, fuso: string) {
  const deslocamento = (t: number) => {
    const n = new Intl.DateTimeFormat('en-US', { timeZone: fuso, timeZoneName: 'longOffset' }).formatToParts(t).find((p) => p.type === 'timeZoneName')!.value;
    return n.slice(3) || '+00:00';
  };
  const bruto = Date.parse(`${data}T${hhmm}:00Z`);
  // Duas passadas: a primeira usa um chute, a segunda corrige perto de uma troca de horário.
  const chute = Date.parse(`${data}T${hhmm}:00${deslocamento(bruto)}`);
  return `${data}T${hhmm}:00.000${deslocamento(chute)}`;
}

// ---- Consultas ----

export type Estado = 'confirmada' | 'aguardando' | 'remarcada' | 'compareceu' | 'faltou' | 'cancelada';
export const TEXTO_DO_ESTADO: Record<Estado, string> = {
  confirmada: 'Confirmada',
  aguardando: 'Aguardando confirmação',
  remarcada: 'Remarcada, aguardando',
  compareceu: 'Compareceu',
  faltou: 'Faltou',
  cancelada: 'Cancelada',
};
export const jaComecou = (c: Pick<Consulta, 'inicio'>, agora: number) => Date.parse(c.inicio) <= agora;

/** A presença só vale depois do início: uma falta remarcada para a frente volta a aguardar. */
export function estadoDaConsulta(c: Pick<Consulta, 'status' | 'presenca' | 'inicio' | 'confirmada_em'>, agora: number): Estado {
  if (c.status === 'cancelada') return 'cancelada';
  if (c.presenca && jaComecou(c, agora)) return c.presenca;
  if (c.confirmada_em) return 'confirmada';
  return c.status === 'remarcada' ? 'remarcada' : 'aguardando';
}
export const nomeDoPaciente = (p: Consulta['paciente']) => p.nome?.trim() || 'Paciente sem nome';

/** O que dizer sobre o lembrete, pelas mesmas regras da automação. */
export function textoDoLembrete(c: Consulta, clinica: Pick<Clinica, 'lembretes' | 'fuso'>, agora: number) {
  const hoje = naClinica(agora, clinica.fuso).data;
  if (c.lembrete_enviado_em) return `Enviado ${quandoCurto(c.lembrete_enviado_em, hoje)}`;
  if (!clinica.lembretes.ativos) return 'Lembretes desligados na clínica';
  if (jaComecou(c, agora)) return 'Não foi enviado';
  const previsto = Date.parse(c.inicio) - clinica.lembretes.horas_antes * 3_600_000;
  // Quem marcou já dentro do prazo acabou de falar com a clínica.
  if (Date.parse(c.marcada_em) > previsto) return 'Não vai ser enviado: marcada em cima da hora';
  return `Previsto para ${horasPorExtenso(clinica.lembretes.horas_antes)} antes`;
}
const horasPorExtenso = (h: number) => (h === 24 ? '1 dia' : h % 24 === 0 ? `${h / 24} dias` : h === 1 ? '1 hora' : `${h} horas`);

export function resumoDoDia(consultas: Consulta[]) {
  const ativas = consultas.filter((c) => c.status !== 'cancelada');
  const confirmadas = ativas.filter((c) => c.confirmada_em).length;
  return { total: ativas.length, confirmadas, aguardando: ativas.length - confirmadas };
}

// ---- Bloqueios ----

/** A parte do bloqueio que cai no dia, em minutos. undefined se não cair nele. */
export function recorteNoDia(b: Pick<Bloqueio, 'inicio' | 'fim'>, data: string) {
  const [di, df] = [dataDe(b.inicio), dataDe(b.fim)];
  const de = di < data ? 0 : di === data ? minutosDe(b.inicio) : Infinity;
  const ate = df > data ? 1440 : df === data ? minutosDe(b.fim) : -1;
  return ate > de ? { de, ate } : undefined;
}

/** Um bloqueio da clínica vem uma vez por médico: aqui vira um só, com todos os médicos. */
export function agruparBloqueios(bloqueios: Bloqueio[]) {
  const mapa = new Map<string, Bloqueio & { medicos: string[] }>();
  for (const b of bloqueios) {
    const g = mapa.get(b.id);
    if (g) g.medicos.push(b.medico_id);
    else mapa.set(b.id, { ...b, medicos: [b.medico_id] });
  }
  return [...mapa.values()];
}
export type BloqueioAgrupado = ReturnType<typeof agruparBloqueios>[number];

export function periodoDoBloqueio(b: Bloqueio) {
  const [di, df] = [dataDe(b.inicio), dataDe(b.fim)];
  if (b.dia_inteiro) {
    const ultimo = somarDias(df, -1);
    return ultimo <= di ? `${maiuscula(diaPorExtenso(di))}, o dia inteiro` : `De ${diaPorExtenso(di)} a ${diaPorExtenso(ultimo)}`;
  }
  return di === df
    ? `${maiuscula(diaPorExtenso(di))}, das ${horaDe(b.inicio)} às ${horaDe(b.fim)}`
    : `De ${diaPorExtenso(di)}, ${horaDe(b.inicio)}, a ${diaPorExtenso(df)}, ${horaDe(b.fim)}`;
}

// ---- Expediente ----

export const expedienteNoDia = (m: Medico, data: string): Expediente | null => m.horarios[DIAS[diaDaSemana(data)]!] ?? null;

/** Trechos da faixa em que o médico não atende: antes, almoço e depois. */
export function foraDoExpediente(e: Expediente | null, faixa: { de: number; ate: number }) {
  if (!e) return [{ ...faixa, tipo: 'folga' as const }];
  const trechos = [
    { de: faixa.de, ate: paraMinutos(e.inicio), tipo: 'fora' as const },
    ...(e.almoco ? [{ de: paraMinutos(e.almoco.inicio), ate: paraMinutos(e.almoco.fim), tipo: 'almoco' as const }] : []),
    { de: paraMinutos(e.fim), ate: faixa.ate, tipo: 'fora' as const },
  ];
  return trechos.filter((t) => t.ate > t.de);
}

/**
 * Os ativos e, no fim, os desativados com consulta no período: o que já foi atendido continua à vista.
 * Sem expediente, ninguém marca com eles.
 */
export function comDesativados(medicos: Medico[], consultas: Pick<Consulta, 'medico_id' | 'medico_nome'>[]): Medico[] {
  const fora = new Map(consultas.filter((c) => !medicos.some((m) => m.id === c.medico_id)).map((c) => [c.medico_id, c.medico_nome]));
  const nunca = Object.fromEntries(DIAS.map((d) => [d, null])) as Medico['horarios'];
  return [...medicos, ...[...fora].map(([id, nome]) => ({ id, nome, especialidade: 'Não atende mais', duracao_minutos: 30, horarios: nunca }))];
}

type Coluna = { medico: Medico; data: string };
/** Horas cheias que cabem todo o expediente e tudo que está marcado fora dele. */
export function faixaVisivel(colunas: Coluna[], agenda: Pick<Agenda, 'consultas' | 'bloqueios'>) {
  let de = Infinity;
  let ate = -Infinity;
  const incluir = (i: number, f: number) => { de = Math.min(de, i); ate = Math.max(ate, f); };
  for (const { medico, data } of colunas) {
    const e = expedienteNoDia(medico, data);
    if (e) incluir(paraMinutos(e.inicio), paraMinutos(e.fim));
    for (const c of agenda.consultas) if (c.medico_id === medico.id && dataDe(c.inicio) === data) incluir(minutosDe(c.inicio), dataDe(c.fim) > data ? 1440 : minutosDe(c.fim));
    for (const b of agenda.bloqueios) {
      const r = b.medico_id === medico.id && !b.dia_inteiro ? recorteNoDia(b, data) : undefined;
      if (r && r.de > 0 && r.ate < 1440) incluir(r.de, r.ate);
    }
  }
  if (de === Infinity) return { de: 480, ate: 1080 };
  return { de: Math.floor(de / 60) * 60, ate: Math.ceil(ate / 60) * 60 };
}

/** Dias da semana que valem uma coluna: os que a clínica atende e os que têm algo marcado. */
export function diasDaSemanaVisiveis(data: string, medicos: Medico[], agenda: Pick<Agenda, 'consultas'>) {
  const dias = semanaDe(data).filter((d) => medicos.some((m) => expedienteNoDia(m, d)) || agenda.consultas.some((c) => dataDe(c.inicio) === d));
  return dias.length ? dias : semanaDe(data).slice(0, 5);
}

/** Datas em que dá para marcar. O servidor confere de novo. */
export function limitesParaMarcar(c: Pick<Clinica, 'antecedencia_minima_horas' | 'janela_agendamento_dias' | 'fuso'>, agora: number) {
  return {
    de: naClinica(agora + c.antecedencia_minima_horas * 3_600_000, c.fuso).data,
    ate: somarDias(naClinica(agora, c.fuso).data, c.janela_agendamento_dias),
  };
}
export const podeMarcarEm = (m: Medico, data: string, l: { de: string; ate: string }) => data >= l.de && data <= l.ate && !!expedienteNoDia(m, data);

/** O horário livre mais perto de onde a consulta foi solta, ou undefined se nenhum estiver perto. */
export function horarioMaisProximo<T extends { inicio: string }>(horarios: T[], minutos: number, tolerancia: number) {
  let melhor: T | undefined;
  let distancia = tolerancia;
  for (const h of horarios) {
    const d = Math.abs(minutosDe(h.inicio) - minutos);
    if (d <= distancia) { melhor = h; distancia = d; }
  }
  return melhor;
}
