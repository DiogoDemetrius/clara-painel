import { describe, expect, it } from 'vitest';
import { descreverAcesso, enderecoDaAuditoria, explicarAlerta, juntarSeguidos, lerFiltroDaAuditoria, mascararNumeros, porDia } from '@/dominio/registros';
import { DadosDeDemonstracao } from '@/servidor/dados/demo';
import { anotando } from '@/servidor/dados/demo-registros';

const ler = (metodo: string, rota: string) => { const d = descreverAcesso({ metodo, rota: `/gestao/v1${rota}` }); return [d.acao, d.alvo].filter(Boolean).join(', '); };

describe('auditoria', () => {
  it('traduz cada rota da API', () => {
    expect(ler('GET', '/agenda?de=2027-01-11&ate=2027-01-17')).toBe('Viu a agenda, 11/01 a 17/01');
    expect(ler('GET', '/agenda?de=2027-01-11&ate=2027-01-11')).toBe('Viu a agenda, 11/01');
    expect(ler('POST', '/consultas')).toBe('Marcou uma consulta');
    expect(ler('POST', '/consultas/abc123/remarcar')).toBe('Remarcou uma consulta');
    expect(ler('POST', '/conversas/5561999990142/pausar')).toBe('Pausou a Clara, final 0142');
    expect(ler('GET', '/conversas?pausadas=true&limite=200')).toBe('Viu a lista de conversas, pausadas');
    expect(ler('POST', '/privacidade/7/atender')).toBe('Atendeu um pedido LGPD, nº 7');
    expect(ler('DELETE', '/bloqueios/x?medico_id=a')).toBe('Removeu um bloqueio');
    expect(ler('PATCH', '/pacientes/5561999990142')).toBe('Corrigiu o nome de um paciente, final 0142');
    expect(ler('POST', '/medicos')).toBe('Cadastrou um médico');
    expect(ler('PATCH', '/medicos/dra-lucia-ramos')).toBe('Editou um médico, dra-lucia-ramos');
    expect(ler('POST', '/medicos/dra-lucia-ramos/desativar')).toBe('Desativou um médico, dra-lucia-ramos');
    expect(ler('PATCH', '/medicos/5561999990142')).toBe('Editou um médico');
    expect(ler('PATCH', '/novidade/5561999990142')).toBe('Fez outra mudança');
  });
  it('nunca devolve telefone completo, busca ou identificador', () => {
    for (const [m, r] of [['GET', '/conversas/%2B5561999990142'], ['GET', '/conversas?busca=Maria%20Souza'], ['GET', '/conversas?busca=61999990142'], ['DELETE', '/pacientes/5561999990142'], ['POST', '/consultas/evento-secreto/cancelar'], ['GET', '/conversas/%E0%A4%A'], ['POST', '/privacidade/5561999990142/atender'], ['GET', '/horarios?data=5561999990142']] as const)
      expect(JSON.stringify(descreverAcesso({ metodo: m, rota: `/gestao/v1${r}` }))).not.toMatch(/9999|Maria|secreto/);
  });
  it('junta só o que se repete em seguida, no mesmo dia', () => {
    const x = (a: string, h: string) => ({ a, criado_em: h });
    const r = juntarSeguidos([x('v', '2027-01-12T10:04'), x('v', '2027-01-12T10:02'), x('m', '2027-01-12T10:01'), x('v', '2027-01-12T00:01'), x('v', '2027-01-11T23:59')], (i) => i.a);
    expect(r.map((i) => [i.a, i.vezes, i.desde.slice(11)])).toEqual([['v', 2, '10:02'], ['m', 1, '10:01'], ['v', 1, '00:01'], ['v', 1, '23:59']]);
    expect(porDia(r).map((d) => d.itens.length)).toEqual([3, 1]);
  });
  it('lê os filtros do endereço e ignora o que não serve', () => {
    expect(lerFiltroDaAuditoria({ pessoa: '3', de: '2027-01-12', ate: '2027-01-01', pagina: '2', ate_id: '90' })).toEqual({ pessoa: '3', de: '2027-01-01', ate: '2027-01-12', pagina: 2, ateId: 90 });
    expect(lerFiltroDaAuditoria({ pessoa: ['1', '2'], de: '2027-13-40', pagina: '2' })).toEqual({ pessoa: '', de: '', ate: '', pagina: 1, ateId: undefined });
    for (const u of ['/auditoria', '/auditoria?pessoa=3&de=2027-01-01', '/auditoria?pagina=2&ate_id=90'])
      expect(enderecoDaAuditoria(lerFiltroDaAuditoria(Object.fromEntries(new URL(u, 'http://x').searchParams)))).toBe(u);
  });
  it('a demonstração filtra e pagina como a API', async () => {
    const demo = new DadosDeDemonstracao();
    const { itens } = await demo.auditoria({ limite: 500 });
    demo.anotar('x', 'GET', '/agenda', 200);
    const segunda = await demo.auditoria({ limite: 5, deslocamento: 5, ate_id: itens[0]!.id });
    expect(segunda.itens).toEqual(itens.slice(5, 10));
    const dele = await demo.auditoria({ limite: 500, usuario: 'julia@clinica-aurora.example' });
    expect(dele.itens).toEqual(itens.filter((x) => x.usuario.startsWith('julia')));
  });
  it('a demonstração anota quem fez o quê, inclusive o que falhou', async () => {
    const demo = new DadosDeDemonstracao();
    const d = anotando(demo, 'ana@x.example');
    await d.pausar('5561900000101');
    await d.cancelar('nao-existe').catch(() => {});
    const { itens } = await demo.auditoria({ limite: 2 });
    expect(itens.map((i) => [i.usuario, i.metodo, i.rota, i.status])).toEqual([['ana@x.example', 'POST', '/gestao/v1/consultas/x/cancelar', 404], ['ana@x.example', 'POST', '/gestao/v1/conversas/5561900000101/pausar', 200]]);
    expect((await demo.auditoria({ limite: 500 })).itens.map((i) => i.criado_em)).toEqual((await demo.auditoria({ limite: 500 })).itens.map((i) => i.criado_em).toSorted().toReversed());
  });
});

describe('alertas', () => {
  it('explica os conhecidos e aceita um novo', () => {
    expect(explicarAlerta('não foi possível ler audio').titulo).toBe('Não deu para ler um áudio');
    expect(explicarAlerta('ferramenta create_appointment falhou').titulo).toBe('A Clara não completou uma tarefa');
    expect(explicarAlerta('banco fora do ar').titulo).toBe('Banco fora do ar');
  });
  it('mascara telefone no meio do erro técnico e deixa o resto', () => {
    expect(mascararNumeros('{"number":"5561999990142"} e +55 (61) 99999-0142')).toBe('{"number":"•••0142"} e •••0142');
    expect(mascararNumeros('Erro 500 em 2027-01-12: 0.1 seconds')).toBe('Erro 500 em 2027-01-12: 0.1 seconds');
  });
});
