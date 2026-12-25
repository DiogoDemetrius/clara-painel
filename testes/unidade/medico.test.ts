import { describe, expect, it } from 'vitest';
import { type Bloqueio, instanteNaClinica, semanaDe } from '@/dominio/agenda';
import { DIAS, type Medico } from '@/dominio/clinica';
import type { ConsultaDaConversa } from '@/dominio/conversas';
import { atalhosDeBloqueio, consultasNoPeriodo, dividirODia, possoRemover, quantoFalta, resumoEDesta, tratamento, ultimaComigo } from '@/dominio/medico';
import { agoraDaDemonstracao, DadosDeDemonstracao } from '@/servidor/dados/demo';
import { exameDeExemplo } from '@/servidor/dados/demo-exames';

const SP = 'America/Sao_Paulo';
const em = (d: string, h: string) => instanteNaClinica(d, h, SP);
const HOJE = '2027-01-14'; // quinta
const as = (h: string) => Date.parse(em(HOJE, h));
const consulta = (id: string, d: string, h: string, mais: Partial<ConsultaDaConversa> = {}): ConsultaDaConversa => ({ google_event_id: id, inicio: em(d, h), fim: em(d, `${h.slice(0, 3)}30`), status: 'agendada', medico_id: 'eu', medico_nome: 'Eu', confirmada_em: null, presenca: null, ...mais });

describe('meu dia', () => {
  it('a que começou fica em destaque até a presença ser registrada', () => {
    const [a, b, c, d] = [consulta('a', HOJE, '08:00'), consulta('b', HOJE, '09:00', { presenca: 'faltou' }), consulta('c', HOJE, '10:00'), consulta('d', HOJE, '11:00')];
    const r = dividirODia([d, c, b, a], as('10:10'));
    expect([r.proxima, r.depois, r.semRegistro, r.registradas]).toEqual([c, [d], [a], [b]]);
    expect(dividirODia([a, b, { ...c, presenca: 'compareceu' as const }, d], as('10:10')).proxima).toEqual(d);
    expect(dividirODia([a, b, c, d], as('12:00'))).toMatchObject({ proxima: undefined, depois: [] });
  });
  it('diz quanto falta', () => {
    const falta = (h: string) => quantoFalta(em(HOJE, '10:40'), as(h));
    expect(['10:25', '08:35', '08:40', '10:40', '10:50'].map(falta)).toEqual(['em 15 min', 'em 2 h 5 min', 'em 2 h', 'começa agora', 'começou há 10 min']);
    expect(['Dra. Helena Prado', 'Nutrologia', 'dr Caio Menezes'].map(tratamento)).toEqual(['Dra. Helena', 'Nutrologia', 'dr Caio']);
  });
  it('não atribui a esta consulta o resumo que pode ser de outra', () => {
    const esta = consulta('x', HOJE, '10:40');
    const outro = { medico_id: 'outro', medico_nome: 'Outro' };
    const certo = (...mais: ConsultaDaConversa[]) => resumoEDesta(esta, [esta, ...mais], as('10:25'));
    expect(certo()).toBe(true);
    expect(certo(consulta('a', '2026-08-12', '09:00', outro))).toBe(true);
    expect(certo(consulta('b', '2027-01-20', '09:00', outro))).toBe(false);
    expect(certo(consulta('b', '2027-01-20', '09:00', { ...outro, status: 'cancelada' }))).toBe(true);
    const passada = consulta('p', '2027-01-04', '09:00');
    expect(resumoEDesta(passada, [passada, consulta('c', '2027-01-12', '09:00', outro)], as('10:25'))).toBe(false);
  });
  it('falta, cancelada e consulta com colega não contam como já ter vindo', () => {
    const esta = consulta('x', HOJE, '10:40');
    expect(ultimaComigo(esta, [esta, consulta('a', '2026-08-12', '09:00', { presenca: 'faltou' }), consulta('b', '2026-08-13', '09:00', { status: 'cancelada' }), consulta('c', '2026-08-14', '09:00', { medico_id: 'outro' }), consulta('d', '2027-02-01', '09:00')])).toBeUndefined();
    expect(ultimaComigo(esta, [consulta('v', '2026-01-10', '09:00'), consulta('n', '2026-08-12', '09:00')])!.google_event_id).toBe('n');
  });
});

describe('bloquear', () => {
  const e = { inicio: '08:00', fim: '18:00', almoco: { inicio: '12:00', fim: '13:00' } };
  const medico = (horarios: Partial<Medico['horarios']>): Medico => ({ id: 'eu', nome: '', especialidade: 'X', duracao_minutos: 30, horarios: { ...(Object.fromEntries(DIAS.map((d) => [d, null])) as Medico['horarios']), ...horarios } });
  const semana = medico({ seg: e, ter: e, qua: e, qui: e, sex: e });
  const nomes = (m: Medico, agora: number) => atalhosDeBloqueio(m, agora, SP).map((a) => `${a.nome} | ${a.detalhe}`);
  it('sugere só o que faz sentido agora e nos dias de atendimento', () => {
    expect(nomes(semana, as('10:25'))).toEqual(['Hoje à tarde | 13:00 às 18:00', 'Amanhã de manhã | 08:00 às 12:00', 'Amanhã à tarde | 13:00 às 18:00', 'Segunda, o dia todo | 18 de janeiro']);
    expect(nomes(semana, as('14:10'))[0]).toBe('O resto de hoje | 14:30 às 18:00');
    expect(nomes(semana, as('17:45'))[0]).toBe('Amanhã de manhã | 08:00 às 12:00');
    expect(nomes(medico({ ter: { inicio: '08:00', fim: '11:00', almoco: null } }), as('10:25'))).toEqual(['Terça de manhã | 08:00 às 11:00', 'Terça, o dia todo | 26 de janeiro']);
    expect(nomes(medico({}), as('10:25'))).toEqual([]);
  });
  it('conta as consultas do período, sem as que só encostam nele', () => {
    const c = [consulta('a', HOJE, '12:00'), consulta('b', HOJE, '13:00'), consulta('c', '2027-01-15', '08:00')];
    const p = { diaInteiro: false, de: HOJE, ate: HOJE, horaDe: '12:30', horaAte: '18:00' };
    expect(consultasNoPeriodo(c, p)).toBe(1);
    expect(consultasNoPeriodo(c, { ...p, diaInteiro: true, ate: '2027-01-15' })).toBe(3);
  });
  it('o médico não tira bloqueio da clínica, de colega nem do Google Agenda', () => {
    const b: Bloqueio = { id: 'b', medico_id: 'eu', titulo: '', inicio: em(HOJE, '08:00'), fim: em(HOJE, '09:00'), dia_inteiro: false, da_clinica: false, removivel: true };
    expect([b, { ...b, da_clinica: true }, { ...b, medico_id: 'outro' }, { ...b, removivel: false }].map((x) => possoRemover(x, 'eu'))).toEqual([true, false, false, false]);
  });
});

describe('demonstração do médico', () => {
  it('em qualquer dia útil há paciente por atender, com resumo certo e foto que abre', async () => {
    for (const d of semanaDe('2027-01-14').slice(0, 5)) {
      const agora = agoraDaDemonstracao(Date.parse(`${d}T15:00:00Z`));
      const demo = new DadosDeDemonstracao(() => agora);
      const { proxima, depois } = dividirODia((await demo.agenda(d, d, 'dermatologia')).consultas, agora);
      expect(depois.length, d).toBeGreaterThan(1);
      for (const c of [...(Date.parse(proxima!.inicio) > agora ? [proxima!] : []), ...depois]) {
        const x = await demo.conversa(c.paciente.telefone, { limite: 500 });
        expect(x.paciente!.triagem_resumo).toBeTruthy();
        expect(resumoEDesta(c, x.consultas, agora), `${d} ${c.inicio}`).toBe(true);
        const foto = x.mensagens.find((m) => m.autor === 'paciente' && m.arquivo)!;
        const r = await demo.arquivo(c.paciente.telefone, foto.id);
        expect((await r.arrayBuffer()).byteLength).toBe(foto.arquivo!.tamanho);
      }
    }
    expect(exameDeExemplo('constructor')).toBeUndefined();
    expect(Buffer.from(exameDeExemplo('Hemograma.pdf')!).toString('latin1')).toMatch(/^%PDF-1\.4[\s\S]*%%EOF\n$/);
  });
});
