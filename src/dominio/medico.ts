import { type Bloqueio, type Consulta, dataDe, diaPorExtenso, expedienteNoDia, jaComecou, naClinica, paraHora, paraMinutos, somarDias } from './agenda';
import type { Medico } from './clinica';
import type { ConsultaDaConversa } from './conversas';

/** Regras da área do médico. */

/** "Dra. Helena Prado" vira "Dra. Helena". */
export const tratamento = (nome: string) => /^(dra?\.?\s+)?\S+/i.exec(nome.trim())?.[0] ?? '';

/** A próxima é a que está acontecendo ou a primeira que ainda vem. Registrada a presença, passa para a seguinte. */
export function dividirODia<C extends Pick<Consulta, 'inicio' | 'fim' | 'presenca'>>(consultas: C[], agora: number) {
  const emOrdem = consultas.toSorted((a, b) => Date.parse(a.inicio) - Date.parse(b.inicio));
  const passou = (c: C) => Date.parse(c.fim) <= agora;
  const registrada = (c: C) => !!c.presenca && jaComecou(c, agora);
  const [proxima, ...depois] = emOrdem.filter((c) => !passou(c) && !registrada(c));
  return { proxima, depois, semRegistro: emOrdem.filter((c) => passou(c) && !registrada(c)), registradas: emOrdem.filter(registrada) };
}

const tempo = (min: number) => (min < 60 ? `${min} min` : `${Math.floor(min / 60)} h${min % 60 ? ` ${min % 60} min` : ''}`);
/** "em 15 min", "em 2 h 5 min", "começa agora", "começou há 10 min" */
export function quantoFalta(inicio: string, agora: number) {
  const min = Math.ceil((Date.parse(inicio) - agora) / 60_000);
  return min > 0 ? `em ${tempo(min)}` : min === 0 ? 'começa agora' : `começou há ${tempo(-min)}`;
}

type DoPaciente = Pick<ConsultaDaConversa, 'google_event_id' | 'inicio' | 'status' | 'medico_id' | 'presenca'>;
/** As outras consultas não canceladas do paciente, da mais nova para a mais antiga. */
export const outrasConsultas = <C extends DoPaciente>(esta: Pick<Consulta, 'google_event_id'>, todas: C[]) =>
  todas.filter((c) => c.google_event_id !== esta.google_event_id && c.status !== 'cancelada').toSorted((a, b) => Date.parse(b.inicio) - Date.parse(a.inicio));

/** A última vez que o paciente esteve com este médico antes desta consulta. */
export const ultimaComigo = <C extends DoPaciente>(esta: Pick<Consulta, 'google_event_id' | 'inicio' | 'medico_id'>, todas: C[]) =>
  outrasConsultas(esta, todas).find((c) => c.medico_id === esta.medico_id && c.presenca !== 'faltou' && Date.parse(c.inicio) < Date.parse(esta.inicio));

/**
 * A API guarda um resumo só por paciente, o da última triagem. Com uma consulta mais nova ou futura
 * com outro médico, ele pode ser dela.
 */
export const resumoEDesta = (esta: Pick<Consulta, 'google_event_id' | 'inicio' | 'medico_id'>, todas: DoPaciente[], agora: number) =>
  !outrasConsultas(esta, todas).some((c) => c.medico_id !== esta.medico_id && (!jaComecou(c, agora) || Date.parse(c.inicio) > Date.parse(esta.inicio)));

// ---- Bloqueio ----

export type Periodo = { diaInteiro: boolean; de: string; ate: string; horaDe: string; horaAte: string };
export type Atalho = Periodo & { nome: string; detalhe: string; frase: string };

function turnos(m: Medico, data: string) {
  const e = expedienteNoDia(m, data);
  if (!e) return {};
  const [meio, volta] = e.almoco ? [e.almoco.inicio, e.almoco.fim] : ['12:00', '12:00'];
  return {
    manha: e.inicio < meio ? { horaDe: e.inicio, horaAte: e.fim < meio ? e.fim : meio } : undefined,
    tarde: e.fim > volta ? { horaDe: e.inicio > volta ? e.inicio : volta, horaAte: e.fim } : undefined,
  };
}

/** Os bloqueios mais comuns, só em dias em que o médico atende. */
export function atalhosDeBloqueio(m: Medico, agora: number, fuso: string): Atalho[] {
  const { data: hoje, minutos } = naClinica(agora, fuso);
  const amanha = somarDias(hoje, 1);
  const nomeDe = (d: string) => (d === hoje ? 'hoje' : d === amanha ? 'amanhã' : diaPorExtenso(d).split(',')[0]!);
  const montar = (d: string, quando: string, h: { horaDe: string; horaAte: string }): Atalho => {
    const frase = `${nomeDe(d)} ${quando}`;
    return { diaInteiro: false, de: d, ate: d, ...h, frase, nome: maiuscula(frase), detalhe: `${h.horaDe} às ${h.horaAte}` };
  };
  const r: Atalho[] = [];
  const { manha, tarde } = turnos(m, hoje);
  const fim = tarde?.horaAte ?? manha?.horaAte;
  const daqui = paraHora(Math.ceil(minutos / 30) * 30);
  if (tarde && daqui <= tarde.horaDe) r.push(montar(hoje, 'à tarde', tarde));
  else if (fim && paraMinutos(daqui) < paraMinutos(fim)) r.push({ ...montar(hoje, '', { horaDe: daqui, horaAte: fim }), nome: 'O resto de hoje', frase: 'o resto de hoje' });
  const [primeiro, segundo] = Array.from({ length: 14 }, (_, i) => somarDias(hoje, i + 1)).filter((d) => expedienteNoDia(m, d));
  if (primeiro) {
    const t = turnos(m, primeiro);
    if (t.manha) r.push(montar(primeiro, 'de manhã', t.manha));
    if (t.tarde) r.push(montar(primeiro, 'à tarde', t.tarde));
  }
  if (segundo) {
    const frase = `${nomeDe(segundo)}, o dia todo`;
    r.push({ diaInteiro: true, de: segundo, ate: segundo, horaDe: '00:00', horaAte: '00:00', frase, nome: maiuscula(frase), detalhe: diaPorExtenso(segundo).split(', ')[1]! });
  }
  return r;
}
const maiuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

/** Quantas consultas caem no período. Compara no relógio da clínica, que é o das duas pontas. */
export function consultasNoPeriodo(consultas: Pick<Consulta, 'inicio' | 'fim'>[], p: Periodo) {
  const [de, ate] = p.diaInteiro ? [`${p.de}T00:00`, `${somarDias(p.ate, 1)}T00:00`] : [`${p.de}T${p.horaDe}`, `${p.ate}T${p.horaAte}`];
  return consultas.filter((c) => c.inicio.slice(0, 16) < ate && c.fim.slice(0, 16) > de).length;
}
/** O médico só tira o que é da agenda dele e nasceu no painel. */
export const possoRemover = (b: Bloqueio, medicoId: string) => b.removivel && !b.da_clinica && b.medico_id === medicoId;

/** "12/08/2026" */
export const dataCurta = (iso: string) => dataDe(iso).split('-').reverse().join('/');
