import { describe, expect, it } from 'vitest';
import { dataDe, diaDaSemana, diaPorExtenso, expedienteNoDia, instanteNaClinica, naClinica, resumoDoDia, semanaDe, somarDias } from '@/dominio/agenda';
import { agoraDaDemonstracao, DadosDeDemonstracao } from '@/servidor/dados/demo';

const SP = 'America/Sao_Paulo';
describe('demonstração', () => {
  it('é sempre manhã de dia útil', () => {
    for (let d = 0; d < 7; d++) {
      const { data, minutos } = naClinica(agoraDaDemonstracao(Date.parse('2027-01-11T23:00:00Z') + d * 86_400_000), SP);
      expect(diaDaSemana(data)).toBeLessThan(5);
      expect(minutos).toBe(625);
    }
  });
  it('todo dia útil do ano tem agenda cheia, sem choque e sem paciente repetido', async () => {
    for (let i = 0; i < 365; i += 5) {
      const agora = agoraDaDemonstracao(Date.parse('2027-01-04T15:00:00Z') + i * 86_400_000);
      const d = new DadosDeDemonstracao(() => agora);
      const hoje = naClinica(agora, SP).data;
      const { consultas, bloqueios } = await d.agenda(hoje, hoje);
      const r = resumoDoDia(consultas);
      expect(r.total, hoje).toBeGreaterThan(20);
      expect(r.aguardando, hoje).toBeGreaterThan(1);
      expect(r.confirmadas, hoje).toBeGreaterThan(r.aguardando);
      expect(bloqueios.length).toBeGreaterThan(0);
      expect(new Set(consultas.map((c) => c.paciente.telefone)).size).toBe(consultas.length);
      for (const a of consultas) for (const b of consultas)
        if (a !== b && a.medico_id === b.medico_id) expect(a.inicio < b.fim && a.fim > b.inicio).toBe(false);
    }
  });
  it('marca, remarca, recusa horário ocupado e cancela como a API', async () => {
    const agora = Date.parse(instanteNaClinica('2027-01-12', '10:25', SP));
    const d = new DadosDeDemonstracao(() => agora);
    const livre = async () => {
      for (const data of semanaDe('2027-01-19')) {
        const h = (await d.horarios(data, 'dermatologia')).horarios;
        if (h.length > 1) return h;
      }
      throw new Error('sem vaga');
    };
    const [h1, h2] = await livre();
    await expect(d.marcar({ telefone: '5561988887777', nome: '', medico_id: 'dermatologia', inicio: h1!.inicio })).rejects.toMatchObject({ codigo: 'paciente_sem_nome' });
    const { google_event_id: id } = await d.marcar({ telefone: '5561988887777', nome: 'Nova Pessoa', medico_id: 'dermatologia', inicio: h1!.inicio });
    await expect(d.marcar({ telefone: '5561988887777', nome: '', medico_id: 'dermatologia', inicio: h1!.inicio })).rejects.toMatchObject({ codigo: 'horario_ocupado', status: 409 });
    await d.confirmar(id);
    await expect(d.registrarPresenca(id, 'compareceu')).rejects.toMatchObject({ codigo: 'consulta_futura' });
    await d.remarcar(id, h2!.inicio);
    const dia = dataDe(h2!.inicio);
    const achar = async () => (await d.agenda(dia, dia, 'dermatologia')).consultas.find((c) => c.google_event_id === id);
    expect(await achar()).toMatchObject({ inicio: h2!.inicio, status: 'remarcada', confirmada_em: null, paciente: { nome: 'Nova Pessoa' } });
    await d.cancelar(id);
    expect(await achar()).toBeUndefined();
    expect((await d.horarios(dia, 'dermatologia')).horarios.map((h) => h.inicio)).toContain(h2!.inicio);
    await expect(d.horarios(dia, 'nenhum')).rejects.toMatchObject({ codigo: 'medico_invalido' });
  });
  it('bloqueio fecha os horários, avisa das consultas e só remove o do painel', async () => {
    const agora = Date.parse(instanteNaClinica('2027-01-12', '10:25', SP));
    const d = new DadosDeDemonstracao(() => agora);
    const r = await d.bloquear({ titulo: 'Feriado', medico_id: null, dia_inteiro: true, inicio: '2027-01-14', fim: '2027-01-15' });
    expect(r.consultas_no_periodo).toBeGreaterThan(0);
    expect((await d.horarios('2027-01-15', 'cardiologia')).horarios).toEqual([]);
    const doDia = (await d.agenda('2027-01-15', '2027-01-15')).bloqueios.filter((b) => b.id === r.id);
    expect(doDia).toHaveLength(4);
    expect(dataDe(doDia[0]!.fim)).toBe(somarDias('2027-01-15', 1));
    await d.desbloquear(r.id);
    expect((await d.agenda('2027-01-15', '2027-01-15')).bloqueios.some((b) => b.id === r.id)).toBe(false);
    const fixo = (await d.agenda('2027-01-12', '2027-01-12')).bloqueios.find((b) => !b.removivel)!;
    await expect(d.desbloquear(fixo.id)).rejects.toMatchObject({ codigo: 'bloqueio_nao_encontrado' });
  });
  it('busca sem acento e libera conversa', async () => {
    const d = new DadosDeDemonstracao();
    expect((await d.conversas({ busca: 'sonia' })).itens.map((x) => x.nome)).toEqual(['Sônia Ribeiro']);
    const p = (await d.conversas({ pausadas: true })).itens;
    expect(p).toHaveLength(3);
    await d.liberar(p[0]!.telefone);
    expect((await d.conversas({ pausadas: true })).itens).toHaveLength(2);
    expect(diaPorExtenso('2027-01-12')).toBe('terça, 12 de janeiro');
  });
  it('em qualquer dia, todo médico que atende tem horário para marcar', async () => {
    for (let i = 0; i < 21; i++) {
      const t = agoraDaDemonstracao(Date.parse('2026-12-21T12:00:00-03:00') + i * 86_400_000);
      const d = new DadosDeDemonstracao(() => t);
      const hoje = naClinica(t, 'America/Sao_Paulo').data;
      const { medicos } = await d.clinica();
      for (const m of medicos.filter((x) => expedienteNoDia(x, hoje))) expect((await d.horarios(hoje, m.id)).horarios.length, `${hoje} ${m.id}`).toBeGreaterThan(0);
    }
  });
});
