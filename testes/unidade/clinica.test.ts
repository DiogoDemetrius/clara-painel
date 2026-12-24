import { describe, expect, it } from 'vitest';
import { dataPorExtenso, iniciais, nomeDoMedico, resumoDosHorarios, saudacao } from '@/dominio/clinica';
import { emailValido, problemaDaSenha } from '@/dominio/equipe';

const e = (inicio: string, fim: string) => ({ inicio, fim });
describe('textos da clínica', () => {
  it('usa a especialidade quando o médico não tem nome', () => {
    expect(nomeDoMedico({ nome: ' ', especialidade: 'Nutrologia' })).toBe('Nutrologia');
  });
  it('agrupa os dias com o mesmo horário', () => {
    const d = e('08:00', '18:00');
    expect(resumoDosHorarios({ seg: d, ter: d, qua: null, qui: d, sex: d, sab: e('08:00', '12:00'), dom: null })).toEqual([
      'seg e ter, 08:00 às 18:00', 'qui e sex, 08:00 às 18:00', 'sáb, 08:00 às 12:00',
    ]);
    expect(resumoDosHorarios({ seg: d, ter: d, qua: d, qui: d, sex: d, sab: null, dom: null })).toEqual(['seg a sex, 08:00 às 18:00']);
  });
  it('saudação e data seguem o fuso da clínica, não o do servidor', () => {
    const d = new Date('2026-12-25T02:30:00Z');
    expect(saudacao(d, 'America/Sao_Paulo')).toBe('Boa noite');
    expect(dataPorExtenso(d, 'America/Sao_Paulo')).toBe('Quinta, 24 de dezembro');
    expect(saudacao(new Date('2026-12-25T11:00:00Z'), 'America/Sao_Paulo')).toBe('Bom dia');
  });
  it('iniciais', () => {
    expect(['Dra. Helena Prado', 'Clínica Aurora', 'Ana', '', 'Ana de Souza', 'Clínica dos Olhos'].map(iniciais)).toEqual(['HP', 'A', 'A', '?', 'AS', 'O']);
  });
});
describe('regras da equipe', () => {
  it('senha', () => {
    expect(problemaDaSenha('curta', 'a@b.com')).toContain('10');
    expect(problemaDaSenha('aaaaaaaaaaaa', 'a@b.com')).toBeTruthy();
    expect(problemaDaSenha('renata-2026-x', 'renata@b.com')).toContain('e-mail');
    expect(problemaDaSenha('cafe com leite', 'renata@b.com')).toBeUndefined();
  });
  it('e-mail que vai no cabeçalho não aceita quebra de linha nem acento', () => {
    expect(emailValido('ana@clinica.com')).toBe(true);
    for (const x of ['ana', 'a@b', 'a@b.com\nx: y', 'joão@b.com', `${'a'.repeat(120)}@b.com`, 'a@b@c.com']) expect(emailValido(x), x).toBe(false);
  });
});
