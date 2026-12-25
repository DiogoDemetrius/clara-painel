import { describe, expect, it } from 'vitest';
import { instanteNaClinica } from '@/dominio/agenda';
import { conflitos, type DadosDoMedico, mudancas, problemaDosHorarios, repetirHorario, type Semana } from '@/dominio/medicos';
import { DadosDeDemonstracao } from '@/servidor/dados/demo';

const e = { inicio: '08:00', fim: '18:00', almoco: { inicio: '12:00', fim: '13:00' } };
const semana = (o: Partial<Semana> = {}): Semana => ({ seg: e, ter: e, qua: null, qui: e, sex: e, sab: null, dom: null, ...o });
const dados = (o: Partial<DadosDoMedico> = {}): DadosDoMedico => ({ nome: 'Dra. Lúcia Ramos', especialidade: 'Pediatria', atende: '', calendar_id: '', duracao_minutos: null, intervalo_minutos: null, valores: null, horarios: null, ...o });

describe('cadastro de médicos', () => {
  it('confere os horários da semana', () => {
    expect(problemaDosHorarios(semana())).toBeUndefined();
    expect(problemaDosHorarios({ seg: null, ter: null, qua: null, qui: null, sex: null, sab: null, dom: null })).toContain('pelo menos um dia');
    expect(problemaDosHorarios(semana({ ter: { ...e, fim: '08:00' } }))).toBe('Terça: o fim precisa ser depois do início.');
    expect(problemaDosHorarios(semana({ sab: { ...e, fim: '12:00' } }))).toContain('Sábado: o almoço');
    expect(problemaDosHorarios(semana({ seg: { ...e, inicio: '' } }))).toContain('preencha');
  });
  it('repete o horário só nos dias ligados', () => {
    const r = repetirHorario(semana({ seg: { inicio: '09:00', fim: '12:00', almoco: null } }), 'seg');
    expect([r.sex?.inicio, r.qua, r.dom]).toEqual(['09:00', null, null]);
  });
  it('manda só o que mudou', () => {
    const antes = dados({ horarios: semana() });
    expect(mudancas(antes, dados({ horarios: structuredClone(semana()) }))).toEqual({});
    expect(mudancas(dados({ valores: '' }), dados())).toEqual({});
    expect(mudancas(antes, dados({ duracao_minutos: 40 }))).toEqual({ duracao_minutos: 40, horarios: null });
    // A API pode omitir o almoço ou mandar null: é o mesmo horário.
    expect(mudancas(dados({ horarios: semana({ seg: { inicio: '08:00', fim: '12:00' } }) }), dados({ horarios: semana({ seg: { inicio: '08:00', fim: '12:00', almoco: null } }) }))).toEqual({});
  });
  it('avisa do que a clínica não atende, sem ligar para acento e plural', () => {
    const fora = 'Urgências e emergências, cirurgias plásticas, gestação de alto risco.';
    expect(conflitos(fora, { especialidade: 'Cirurgia plástica', atende: 'Lipo' })).toEqual(['cirurgias plásticas']);
    expect(conflitos(fora, { especialidade: 'Clínica', atende: 'Consultas e urgencia' })).toEqual(['Urgências']);
    expect(conflitos(fora, { especialidade: 'Cardiologia', atende: 'Avaliação antes de cirurgia, risco cardíaco' })).toEqual([]);
    expect(conflitos('', { especialidade: 'Pediatria', atende: 'Tudo' })).toEqual([]);
  });
});

describe('médicos na demonstração', () => {
  const agora = Date.parse(instanteNaClinica('2027-01-12', '10:25', 'America/Sao_Paulo'));
  it('cadastra, atende na hora, edita e desativa como a API', async () => {
    const d = new DadosDeDemonstracao(() => agora);
    const novo = await d.criarMedico(dados({ duracao_minutos: 60 }));
    expect(novo).toMatchObject({ id: 'dra-lucia-ramos', ativo: true, consultas_futuras: 0 });
    expect((await d.criarMedico(dados())).id).toBe('dra-lucia-ramos-2');
    expect((await d.clinica()).medicos).toHaveLength(6);
    const [h] = (await d.horarios('2027-01-14', novo.id)).horarios;
    const { google_event_id } = await d.marcar({ telefone: '5561988887777', nome: 'Nova Pessoa', medico_id: novo.id, inicio: h!.inicio });
    await expect(d.definirMedicoAtivo(novo.id, false)).rejects.toMatchObject({ codigo: 'medico_com_consultas', status: 409 });
    await expect(d.editarMedico(novo.id, { calendar_id: 'x@group.calendar.google.com' })).rejects.toMatchObject({ codigo: 'medico_com_consultas' });
    await d.editarMedico(novo.id, { nome: 'Dra. Lúcia R.' });
    expect((await d.agenda('2027-01-14', '2027-01-14', novo.id)).consultas).toMatchObject([{ medico_nome: 'Dra. Lúcia R.' }]);
    await d.cancelar(google_event_id);
    expect(await d.definirMedicoAtivo(novo.id, false)).toMatchObject({ ativo: false });
    await expect(d.horarios('2027-01-14', novo.id)).rejects.toMatchObject({ codigo: 'medico_invalido' });
    await d.definirMedicoAtivo(novo.id, true);
    expect((await d.clinica()).medicos.some((m) => m.id === novo.id)).toBe(true);
  });
  it('bloqueio da clínica toda vale também para quem entrou depois', async () => {
    const d = new DadosDeDemonstracao(() => agora);
    await d.bloquear({ titulo: 'Feriado', medico_id: null, dia_inteiro: true, inicio: '2027-01-14', fim: '2027-01-14' });
    const { id } = await d.criarMedico(dados());
    expect((await d.horarios('2027-01-14', id)).horarios).toEqual([]);
  });
  it('recusa horário ruim e agenda sem acesso', async () => {
    const d = new DadosDeDemonstracao(() => agora);
    await expect(d.criarMedico(dados({ horarios: semana({ seg: { ...e, fim: '07:00' } }) }))).rejects.toMatchObject({ codigo: 'horario_invalido' });
    await expect(d.criarMedico(dados({ calendar_id: 'abc' }))).rejects.toMatchObject({ codigo: 'agenda_sem_acesso' });
    await expect(d.editarMedico('nenhum', {})).rejects.toMatchObject({ codigo: 'medico_nao_encontrado' });
  });
});
