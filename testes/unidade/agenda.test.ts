import { describe, expect, it } from 'vitest';
import {
  agruparBloqueios, type Bloqueio, comDesativados, type Consulta, dataValida, diasDaSemanaVisiveis, estadoDaConsulta, faixaVisivel, foraDoExpediente, horarioMaisProximo,
  instanteNaClinica, limitesParaMarcar, mesEmSemanas, naClinica, periodoDoBloqueio, podeMarcarEm, quandoCurto, recorteNoDia, resumoDoDia, semanaDe, somarDias, textoDoLembrete, tituloDoPeriodo,
} from '@/dominio/agenda';
import type { Medico } from '@/dominio/clinica';
import { textoDoPrazo } from '@/dominio/conversas';
import { mesmoTelefone, mostrarTelefone, normalizarTelefone } from '@/dominio/telefone';

const SP = 'America/Sao_Paulo';
const em = (s: string) => `${s}:00.000-03:00`;
const c = (o: Partial<Consulta> = {}): Consulta => ({
  google_event_id: '1', inicio: em('2027-01-12T09:00'), fim: em('2027-01-12T09:30'), status: 'agendada', medico_id: 'm', medico_nome: 'M', paciente: { telefone: '+5561900000101', nome: 'X' },
  confirmada_em: null, lembrete_enviado_em: null, marcada_em: em('2027-01-01T09:00'), presenca: null, ...o,
});
const b = (o: Partial<Bloqueio> = {}): Bloqueio => ({
  id: 'b', medico_id: 'm', titulo: '', inicio: em('2027-01-12T10:00'), fim: em('2027-01-12T11:00'), dia_inteiro: false, da_clinica: false, removivel: false, ...o,
});
const e = { inicio: '08:00', fim: '18:00', almoco: { inicio: '12:00', fim: '13:00' } };
const medico: Medico = { id: 'm', nome: '', especialidade: 'E', duracao_minutos: 30, horarios: { seg: e, ter: e, qua: e, qui: e, sex: e, sab: null, dom: null } };

describe('datas', () => {
  it('valida e soma sem depender do fuso', () => {
    expect([dataValida('2028-02-29'), dataValida('2027-02-29'), dataValida('2027-1-1'), dataValida(undefined)]).toEqual([true, false, false, false]);
    expect(somarDias('2026-12-31', 1)).toBe('2027-01-01');
    expect(semanaDe('2027-01-17')[0]).toBe('2027-01-11');
    expect(mesEmSemanas('2027-02')).toHaveLength(4);
    expect(mesEmSemanas('2027-05')).toHaveLength(6);
  });
  it('títulos', () => {
    expect(tituloDoPeriodo('dia', '2027-01-12')).toBe('Terça, 12 de janeiro');
    expect(tituloDoPeriodo('semana', '2027-01-12')).toBe('11 a 17 de janeiro');
    expect(tituloDoPeriodo('semana', '2026-12-30')).toBe('28 de dezembro a 3 de janeiro');
    expect(quandoCurto(em('2027-01-11T09:00'), '2027-01-12')).toBe('ontem às 09:00');
  });
  it('relógio da clínica, inclusive na troca de horário de verão', () => {
    expect(naClinica(Date.parse('2027-01-12T02:30:00Z'), SP)).toEqual({ data: '2027-01-11', minutos: 23 * 60 + 30 });
    expect(instanteNaClinica('2027-01-12', '09:00', SP)).toBe('2027-01-12T09:00:00.000-03:00');
    expect(instanteNaClinica('2027-03-14', '01:30', 'America/New_York')).toBe('2027-03-14T01:30:00.000-05:00');
    expect(instanteNaClinica('2027-03-14', '03:30', 'America/New_York')).toBe('2027-03-14T03:30:00.000-04:00');
    expect(instanteNaClinica('2027-01-12', '09:00', 'UTC')).toBe('2027-01-12T09:00:00.000+00:00');
  });
});

describe('consultas', () => {
  const antes = Date.parse(em('2027-01-12T08:00'));
  const depois = Date.parse(em('2027-01-12T10:00'));
  it('estado', () => {
    expect(estadoDaConsulta(c(), antes)).toBe('aguardando');
    expect(estadoDaConsulta(c({ status: 'remarcada' }), antes)).toBe('remarcada');
    expect(estadoDaConsulta(c({ status: 'remarcada', confirmada_em: 'x' }), antes)).toBe('confirmada');
    expect(estadoDaConsulta(c({ presenca: 'faltou' }), depois)).toBe('faltou');
    expect(estadoDaConsulta(c({ presenca: 'faltou', status: 'remarcada' }), antes)).toBe('remarcada');
  });
  it('lembrete segue as regras da automação', () => {
    const cl = { fuso: SP, lembretes: { ativos: true, horas_antes: 24 } };
    expect(textoDoLembrete(c({ lembrete_enviado_em: em('2027-01-11T09:00') }), cl, antes)).toBe('Enviado ontem às 09:00');
    expect(textoDoLembrete(c({ marcada_em: em('2027-01-11T20:00') }), cl, antes)).toContain('em cima da hora');
    expect(textoDoLembrete(c(), cl, Date.parse(em('2027-01-05T08:00')))).toBe('Previsto para 1 dia antes');
    expect(textoDoLembrete(c(), { ...cl, lembretes: { ativos: false, horas_antes: 24 } }, antes)).toContain('desligados');
    expect(textoDoLembrete(c(), cl, depois)).toBe('Não foi enviado');
  });
  it('resumo do dia ignora canceladas', () => {
    expect(resumoDoDia([c(), c({ confirmada_em: 'x' }), c({ status: 'cancelada', confirmada_em: 'x' })])).toEqual({ total: 2, confirmadas: 1, aguardando: 1 });
  });
});

describe('bloqueios', () => {
  it('recorta por dia', () => {
    const v = b({ inicio: em('2027-01-11T14:00'), fim: em('2027-01-13T00:00') });
    expect(recorteNoDia(v, '2027-01-11')).toEqual({ de: 840, ate: 1440 });
    expect(recorteNoDia(v, '2027-01-12')).toEqual({ de: 0, ate: 1440 });
    expect(recorteNoDia(v, '2027-01-13')).toBeUndefined();
    expect(recorteNoDia(v, '2027-01-10')).toBeUndefined();
  });
  it('agrupa o da clínica pelo id', () => {
    const g = agruparBloqueios([b({ da_clinica: true }), b({ da_clinica: true, medico_id: 'n' }), b({ id: 'z' })]);
    expect(g.map((x) => [x.id, x.medicos])).toEqual([['b', ['m', 'n']], ['z', ['m']]]);
  });
  it('dia inteiro: o fim é a meia-noite seguinte', () => {
    expect(periodoDoBloqueio(b({ dia_inteiro: true, inicio: em('2027-01-12T00:00'), fim: em('2027-01-13T00:00') }))).toBe('Terça, 12 de janeiro, o dia inteiro');
    expect(periodoDoBloqueio(b({ dia_inteiro: true, inicio: em('2027-01-12T00:00'), fim: em('2027-01-14T00:00') }))).toBe('De terça, 12 de janeiro a quarta, 13 de janeiro');
    expect(periodoDoBloqueio(b())).toBe('Terça, 12 de janeiro, das 10:00 às 11:00');
  });
});

describe('expediente e marcação', () => {
  const vazia = { consultas: [], bloqueios: [] };
  it('a faixa cresce com consulta fora do expediente, mas não com bloqueio de dia inteiro', () => {
    const col = [{ medico, data: '2027-01-12' }];
    expect(faixaVisivel(col, vazia)).toEqual({ de: 480, ate: 1080 });
    expect(faixaVisivel(col, { consultas: [c({ inicio: em('2027-01-12T18:30'), fim: em('2027-01-12T19:10') })], bloqueios: [] })).toEqual({ de: 480, ate: 1200 });
    expect(faixaVisivel(col, { consultas: [], bloqueios: [b({ dia_inteiro: true, inicio: em('2027-01-12T00:00'), fim: em('2027-01-13T00:00') })] })).toEqual({ de: 480, ate: 1080 });
    expect(faixaVisivel([{ medico, data: '2027-01-16' }], vazia)).toEqual({ de: 480, ate: 1080 });
  });
  it('trechos sem atendimento', () => {
    expect(foraDoExpediente(e, { de: 420, ate: 1080 }).map((t) => [t.de, t.ate, t.tipo])).toEqual([[420, 480, 'fora'], [720, 780, 'almoco']]);
    expect(foraDoExpediente(null, { de: 480, ate: 1080 })).toEqual([{ de: 480, ate: 1080, tipo: 'folga' }]);
  });
  it('fim de semana só aparece se tiver algo', () => {
    expect(diasDaSemanaVisiveis('2027-01-12', [medico], vazia)).toHaveLength(5);
    expect(diasDaSemanaVisiveis('2027-01-12', [medico], { consultas: [c({ inicio: em('2027-01-16T09:00') })] })).toHaveLength(6);
  });
  it('datas que dá para marcar', () => {
    const l = limitesParaMarcar({ antecedencia_minima_horas: 3, janela_agendamento_dias: 10, fuso: SP }, Date.parse(em('2027-01-12T22:00')));
    expect(l).toEqual({ de: '2027-01-13', ate: '2027-01-22' });
    expect(['2027-01-12', '2027-01-13', '2027-01-16', '2027-01-22', '2027-01-25'].map((d) => podeMarcarEm(medico, d, l))).toEqual([false, true, false, true, false]);
  });
  it('encaixa no horário livre mais perto', () => {
    const h = ['09:00', '09:40', '14:00'].map((x) => ({ inicio: em(`2027-01-12T${x}`) }));
    expect(horarioMaisProximo(h, 565, 30)).toBe(h[1]);
    expect(horarioMaisProximo(h, 700, 30)).toBeUndefined();
  });
});

describe('telefone e prazo', () => {
  it('normaliza o que a recepção digita', () => {
    expect(['(61) 99999-0142', '061 99999-0142', '+55 61 99999-0142', '5561999990142', '6133330142', '+351 912 345 678'].map(normalizarTelefone)).toEqual([
      '5561999990142', '5561999990142', '5561999990142', '5561999990142', '556133330142', '351912345678',
    ]);
    for (const x of ['', '99999-0142', '123', '61 1999', 'abc']) expect(normalizarTelefone(x), x).toBeUndefined();
  });
  it('mostra e compara', () => {
    expect(mostrarTelefone('+5561999990142')).toBe('(61) 99999-0142');
    expect(mostrarTelefone('+351912345678')).toBe('+351912345678');
    expect(mesmoTelefone('+556199990142', '5561999990142')).toBe(true);
    expect(mesmoTelefone('+5561999990142', '+5562999990142')).toBe(false);
  });
  it('prazo LGPD', () => {
    expect(['2027-01-10', '2027-01-12', '2027-01-13', '2027-01-14'].map((p) => textoDoPrazo(p, '2027-01-12').texto)).toEqual(['Venceu há 2 dias', 'Vence hoje', 'Vence amanhã', 'Vence em 2 dias']);
  });
});
describe('médicos desativados na agenda', () => {
  it('aparecem só se têm consulta no período, sem dia para marcar', () => {
    expect(comDesativados([medico], [c()])).toEqual([medico]);
    const todos = comDesativados([medico], [c(), c({ medico_id: 'antigo', medico_nome: 'Dra. Antiga' }), c({ medico_id: 'antigo', medico_nome: 'Dra. Antiga' })]);
    expect(todos.map((m) => m.nome)).toEqual(['', 'Dra. Antiga']);
    expect(podeMarcarEm(todos[1]!, '2027-01-12', { de: '2027-01-01', ate: '2027-02-01' })).toBe(false);
  });
});
