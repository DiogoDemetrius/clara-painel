import { afterEach, describe, expect, it, vi } from 'vitest';
import { instanteNaClinica } from '@/dominio/agenda';
import { comNegrito, falasPorDia, finalDoTelefone, juntarMensagens, notaDaExclusao, PAGINA_DE_MENSAGENS, partesDaMensagem, pausadaAgora, previaDaMensagem, quandoNaLista, textoDaRemarcacao, textoDoCancelamento } from '@/dominio/conversas';
import { DadosDeDemonstracao } from '@/servidor/dados/demo';
import { criarReferencias } from '@/servidor/referencia';

const t = (texto: string) => ({ tipo: 'texto' as const, texto });

describe('mensagens', () => {
  it('troca os avisos internos por um texto para a recepção', () => {
    const foto = '[O paciente enviou uma foto ou vídeo. Você não vê o conteúdo: não descreva nem avalie. Veja FOTOS E VÍDEOS.]';
    expect(partesDaMensagem(t(`Oi\n${foto}\nLegenda: olha isso`))).toEqual([{ tipo: 'texto', texto: 'Oi' }, { tipo: 'anexo', texto: 'Foto ou vídeo' }, { tipo: 'texto', texto: 'olha isso' }]);
    expect(partesDaMensagem(t(`${foto}\n${foto}`)).map((p) => p.tipo)).toEqual(['anexo', 'anexo']);
    expect(partesDaMensagem(t('segue\n\n[Texto do PDF enviado]\nHemograma'))).toEqual([{ tipo: 'texto', texto: 'segue' }, { tipo: 'anexo', texto: 'PDF' }, { tipo: 'texto', texto: 'Hemograma' }]);
    expect(partesDaMensagem(t('Anexo recebido sem conteúdo processável. Solicite ao paciente texto ou PDF.'))).toEqual([{ tipo: 'anexo', texto: 'Anexo que a Clara não conseguiu abrir' }]);
    expect(partesDaMensagem(t('tenho [dúvida]'))).toEqual([{ tipo: 'texto', texto: 'tenho [dúvida]' }]);
    expect(partesDaMensagem({ tipo: 'audio', texto: 'chego às dez' })).toEqual([{ tipo: 'anexo', texto: 'Áudio, transcrito' }, { tipo: 'texto', texto: 'chego às dez' }]);
    expect(partesDaMensagem({ tipo: 'imagem', texto: '' })).toHaveLength(1);
  });
  it('destaca só o negrito do WhatsApp', () => {
    expect(comNegrito('Tenho *sexta, às 9:00*. Pode?')).toEqual(['Tenho ', 'sexta, às 9:00', '. Pode?']);
    for (const t of ['2 * 3 * 4', 'a*b*c', '* item', '**']) expect(comNegrito(t)).toEqual([t]);
  });
  it('separa por dia e resume a data', () => {
    const m = (id: number, em: string, autor: 'paciente' | 'clara' = 'paciente') => ({ id, em, autor, origem: 'whatsapp' as const, quem: null });
    const dias = falasPorDia([m(1, '2027-01-11T23:59:00-03:00'), m(2, '2027-01-12T00:01:00-03:00'), m(3, '2027-01-12T00:03:00-03:00'), m(4, '2027-01-12T00:04:00-03:00', 'clara'), m(5, '2027-01-12T09:00:00-03:00', 'clara')]);
    expect(dias.map((d) => d.falas.map((f) => f.mensagens.map((x) => x.id)))).toEqual([[[1]], [[2, 3], [4], [5]]]);
    expect(['2027-01-12T09:05:00-03:00', '2027-01-11T09:05:00-03:00', '2026-12-30T09:05:00-03:00'].map((x) => quandoNaLista(x, '2027-01-12'))).toEqual(['09:05', 'ontem', '30/12']);
  });
  it('resume a última mensagem na lista', () => {
    expect(previaDaMensagem({ autor: 'equipe', tipo: 'texto', texto: 'Fica *sexta*\nàs 9h' })).toMatch(/Fica sexta às 9h$/);
    expect(previaDaMensagem({ autor: 'paciente', tipo: 'texto', texto: '[O paciente enviou uma foto ou vídeo. Você não vê o conte' })).not.toContain('[');
  });
  it('guarda as antigas já abertas e troca as recentes', () => {
    const n = (de: number, quantas: number) => Array.from({ length: quantas }, (_, i) => ({ id: de + i }));
    const r = juntarMensagens([...n(1, 100), ...n(101, 100)], n(103, PAGINA_DE_MENSAGENS));
    expect(r.map((m) => m.id)).toEqual(n(1, 202).map((m) => m.id));
    expect(juntarMensagens(n(1, 5), n(3, 1))).toEqual(n(3, 1)); // o resto foi apagado
  });
  it('escreve o aviso para o paciente', () => {
    const a = { nome: 'Ana Lima', clinica: 'Clínica X', medico: 'Dr. Caio', inicio: '2027-01-15T09:00:00-03:00' };
    for (const x of [textoDaRemarcacao(a), textoDoCancelamento(a)]) expect(x).toMatch(/Ana.*Clínica X.*Dr\. Caio.*15.*9:00|Ana.*Clínica X.*Dr\. Caio.*15.*09:00/);
    expect(textoDaRemarcacao({ ...a, nome: null as never })).not.toContain('null');
  });
  it('a pausa acaba na hora marcada', () => {
    const c = { pausada: true, pausada_ate: '2027-01-12T10:00:00-03:00' };
    expect(pausadaAgora(c, Date.parse('2027-01-12T09:59:00-03:00'))).toBe(true);
    expect(pausadaAgora(c, Date.parse('2027-01-12T10:00:00-03:00'))).toBe(false);
  });
});

describe('referência da conversa', () => {
  const r = criarReferencias(Buffer.alloc(32, 7));
  const ref = r.fechar('+5561900000101');
  it('esconde o telefone, é estável e abre de volta', () => {
    expect(Buffer.from(ref, 'base64url').toString('latin1')).not.toContain('5561900000101');
    expect(ref).toMatch(/^[\w-]+$/);
    expect(r.fechar('+5561900000101')).toBe(ref);
    expect(r.fechar('+5561900000102')).not.toBe(ref);
    expect(r.abrir(ref)).toBe('+5561900000101');
  });
  it('recusa o que foi mexido, inventado ou feito com outra chave', () => {
    const b = Buffer.from(ref, 'base64url');
    b[30]! ^= 1;
    for (const x of [b.toString('base64url'), '', '..', '5561900000101', 'a'.repeat(5000)]) expect(r.abrir(x)).toBeUndefined();
    expect(criarReferencias(Buffer.alloc(32, 8)).abrir(ref)).toBeUndefined();
  });
});

describe('conversas da demonstração', () => {
  const agora = Date.parse(instanteNaClinica('2027-01-12', '10:25', 'America/Sao_Paulo'));
  it('são coerentes com a agenda e com a lista', async () => {
    const d = new DadosDeDemonstracao(() => agora);
    const { itens } = await d.conversas({ limite: 200 });
    expect(itens.length).toBeGreaterThan(60);
    expect(itens.map((c) => c.ultima_mensagem_em)).toEqual(itens.map((c) => c.ultima_mensagem_em).toSorted().toReversed());
    for (const c of itens) {
      const x = await d.conversa(c.telefone);
      expect(x.mensagens.length, c.telefone).toBeGreaterThan(0);
      expect(x.mensagens).toHaveLength(c.mensagens);
      expect(x.mensagens.at(-1)!.em).toBe(c.ultima_mensagem_em);
      expect(Date.parse(x.mensagens.at(-1)!.em)).toBeLessThanOrEqual(agora);
      expect(x.pausada).toBe(c.pausada);
      if (c.proxima_consulta) expect(x.consultas.map((y) => y.inicio)).toContain(c.proxima_consulta);
      expect(x.consultas.length).toBeLessThan(4);
    }
  });
  it('pausa, libera, aceita telefone sem o + e recusa quem não existe', async () => {
    const d = new DadosDeDemonstracao(() => agora);
    const { telefone } = (await d.conversas({ busca: 'vilela' })).itens[0]!;
    await d.pausar(telefone.slice(1));
    expect((await d.conversa(telefone)).pausada_ate).toContain('T11:25');
    expect((await d.conversas({ pausadas: true })).itens.map((c) => c.telefone)).toContain(telefone);
    await d.liberar(telefone);
    expect((await d.conversa(telefone)).pausada).toBe(false);
    await expect(d.conversa('5561988887777')).rejects.toMatchObject({ codigo: 'conversa_nao_encontrada' });
  });
});

describe('resposta da equipe na demonstração', () => {
  afterEach(() => { vi.useRealTimers(); });
  it('pausa a Clara, evolui até lida, não repete o envio e recebe a resposta', async () => {
    vi.useFakeTimers();
    const d = new DadosDeDemonstracao(() => Date.parse('2027-01-12T10:25:00-03:00'));
    const { telefone } = (await d.conversas({ busca: 'vilela' })).itens[0]!;
    const avisos: string[] = [];
    const parar = d.ouvir((a) => avisos.push(a.tipo));
    const m = await d.enviarMensagem(telefone, ' Oi! ', 'id-1', 'ana@x.example');
    expect(m).toMatchObject({ autor: 'equipe', origem: 'painel', usuario: 'ana@x.example', texto: 'Oi!', situacao: 'enviando' });
    expect((await d.enviarMensagem(telefone, 'Oi!', 'id-1', 'ana@x.example')).id).toBe(m.id);
    expect((await d.conversa(telefone)).pausada).toBe(true);
    await expect(d.enviarMensagem('+5561900000977', 'x', 'id-1', 'a')).rejects.toMatchObject({ codigo: 'id_cliente_em_uso' });
    await expect(d.reenviarMensagem(telefone, m.id)).rejects.toMatchObject({ codigo: 'mensagem_nao_falhou' });
    await vi.advanceTimersByTimeAsync(5000);
    expect((await d.conversa(telefone)).mensagens.find((x) => x.id === m.id)!.situacao).toBe('lida');
    await vi.advanceTimersByTimeAsync(5000);
    expect((await d.conversa(telefone)).mensagens.at(-1)).toMatchObject({ autor: 'paciente' });
    expect((await d.conversas({ aguardando: true })).itens.map((c) => c.telefone)).toContain(telefone);
    expect(avisos).toContain('conversa');
    parar();
  });
  it('pagina para trás', async () => {
    const d = new DadosDeDemonstracao(() => Date.parse('2027-01-12T10:25:00-03:00'));
    const { telefone } = (await d.conversas({ busca: 'vilela' })).itens[0]!;
    const todas = (await d.conversa(telefone)).mensagens;
    expect((await d.conversa(telefone, { limite: 2, antes_de: todas.at(-1)!.id })).mensagens).toEqual(todas.slice(-3, -1));
  });
});

describe('pedidos LGPD', () => {
  const agora = Date.parse(instanteNaClinica('2027-01-12', '10:25', 'America/Sao_Paulo'));
  it('atende com nota e só uma vez', async () => {
    const d = new DadosDeDemonstracao(() => agora);
    const { itens } = await d.pedidos();
    expect(itens.every((p) => !p.atendido_em)).toBe(true);
    await d.atender(itens[1]!.id, ' Enviado ', 'ana@x.example');
    expect((await d.pedidos()).itens).toHaveLength(itens.length - 1);
    expect((await d.pedidos(true)).itens.find((p) => p.id === itens[1]!.id)).toMatchObject({ nota: 'Enviado', atendido_por: 'ana@x.example' });
    await expect(d.atender(itens[1]!.id, 'x', 'y')).rejects.toMatchObject({ codigo: 'pedido_nao_encontrado' });
  });
  it('exclui o paciente de tudo, inclusive dos dias ainda não abertos', async () => {
    const d = new DadosDeDemonstracao(() => agora);
    const { telefone } = (await d.conversas({ busca: 'vilela' })).itens[0]!;
    const antes = await d.conversa(telefone);
    const futuras = antes.consultas.filter((c) => Date.parse(c.inicio) > agora).length;
    expect(await d.excluirPaciente(telefone.slice(1))).toEqual({ consultas_canceladas: futuras, consultas_anonimizadas: antes.consultas.length - futuras, mensagens_apagadas: antes.mensagens.length, arquivos_apagados: antes.mensagens.filter((m) => m.arquivo).length, cadastro_apagado: true });
    await expect(d.conversa(telefone)).rejects.toMatchObject({ codigo: 'conversa_nao_encontrada' });
    expect((await d.conversas({ busca: 'vilela' })).itens).toEqual([]);
    const { consultas } = await d.agenda('2027-01-04', '2027-02-12');
    expect(consultas.length).toBeGreaterThan(200);
    expect(consultas.filter((c) => c.paciente.telefone === telefone || !c.paciente.nome)).toEqual([]);
  });
  it('corrige o nome no cadastro, no pedido e na agenda', async () => {
    const d = new DadosDeDemonstracao(() => agora);
    const p = (await d.pedidos()).itens.find((x) => x.tipo === 'correcao')!;
    expect(p.nome).toBeTruthy();
    const { consultas } = await d.conversa(p.telefone);
    expect(await d.corrigirNome(p.telefone, 'Ivone Paixão Lima')).toEqual({ consultas_atualizadas: consultas.length });
    expect((await d.pedidos()).itens.find((x) => x.id === p.id)!.nome).toBe('Ivone Paixão Lima');
    expect((await d.conversa(p.telefone)).paciente!.nome).toBe('Ivone Paixão Lima');
    await expect(d.corrigirNome('5561988887777', 'X')).rejects.toMatchObject({ codigo: 'paciente_nao_encontrado' });
  });
  it('depois da exclusão, a consulta passada fica na agenda sem o nome', async () => {
    const d = new DadosDeDemonstracao(() => agora);
    const passada = (await d.agenda('2027-01-11', '2027-01-11')).consultas[0]!;
    await d.excluirPaciente(passada.paciente.telefone!);
    const { bloqueios } = await d.agenda('2027-01-11', '2027-01-11');
    expect(bloqueios.find((b) => b.id === passada.google_event_id)).toMatchObject({ inicio: passada.inicio, removivel: false });
    expect(JSON.stringify(bloqueios)).not.toContain(passada.paciente.nome);
  });
  it('escreve a nota da exclusão e pega o final do telefone', () => {
    expect(notaDaExclusao({ consultas_canceladas: 1, consultas_anonimizadas: 3, mensagens_apagadas: 6, cadastro_apagado: true })).toBe('Dados excluídos pelo painel. 1 consulta futura cancelada, 3 passadas sem o nome na agenda e 6 mensagens apagadas.');
    expect(notaDaExclusao({ consultas_canceladas: 0, consultas_anonimizadas: 0, mensagens_apagadas: 6, arquivos_apagados: 2, cadastro_apagado: true })).toMatch(/6 mensagens apagadas, com 2 arquivos\.$/);
    expect(finalDoTelefone('+55 61 90000-0634')).toBe('0634');
  });
});
