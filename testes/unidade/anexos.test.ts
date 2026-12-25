import { describe, expect, it } from 'vitest';
import { abreNoPainel, mostrarDuracao, mostrarTamanho, recusaDoArquivo } from '@/dominio/anexos';
import { DadosDeDemonstracao } from '@/servidor/dados/demo';

describe('anexos', () => {
  it('recusa tipo, tamanho e arquivo vazio, com o nome', () => {
    const r = { tamanho_max_mb: 1, tipos: ['image/png', 'audio/webm'] };
    const a = (type: string, size = 10) => recusaDoArquivo({ name: 'x.png', type, size }, r);
    expect([a('image/png'), a('audio/webm;codecs=opus')]).toEqual([undefined, undefined]);
    expect(a('text/html')).toMatch(/não aceita.*x\.png/);
    expect(a('')).toMatch(/não aceita/);
    expect(a('image/png', 0)).toMatch(/vazio/);
    expect(a('image/png', 1024 * 1024 + 1)).toMatch(/Passa de 1 MB/);
  });
  it('só abre no painel o que não roda código', () => {
    for (const m of ['text/html', 'image/svg+xml', 'application/xhtml+xml', '']) expect(abreNoPainel(m), m).toBe(false);
    expect(abreNoPainel('audio/ogg; codecs=opus')).toBe(true);
  });
  it('mostra tamanho e duração', () => {
    expect([10, 820 * 1024, 2.4 * 1024 * 1024].map(mostrarTamanho)).toEqual(['1 KB', '820 KB', '2,4 MB']);
    expect([0, 7.9, 65].map(mostrarDuracao)).toEqual(['0:00', '0:07', '1:05']);
  });
  it('na demonstração, guarda o arquivo, entrega por trechos e apaga com o paciente', async () => {
    const d = new DadosDeDemonstracao(() => Date.parse('2027-01-12T10:25:00-03:00'));
    const { telefone } = (await d.conversas({ busca: 'vilela' })).itens[0]!;
    const novo = { arquivo: new File(['0123456789'], 'exame.pdf', { type: 'application/pdf' }), idCliente: 'id-1', legenda: 'Segue', voz: false, duracao: 0 };
    const m = await d.enviarAnexo(telefone, novo, 'ana@x.example');
    expect(m).toMatchObject({ tipo: 'pdf', arquivo: { nome: 'exame.pdf', tamanho: 10, legenda: 'Segue', duracao: null } });
    expect((await d.enviarAnexo(telefone, novo, 'ana@x.example')).id).toBe(m.id);
    expect(await (await d.arquivo(telefone, m.id)).text()).toBe('0123456789');
    const parte = await d.arquivo(telefone, m.id, 'bytes=2-4');
    expect([parte.status, parte.headers.get('content-range'), await parte.text()]).toEqual([206, 'bytes 2-4/10', '234']);
    await expect(d.arquivo('+5561900000977', m.id)).rejects.toMatchObject({ status: 404 });
    // Este, mais os exames de exemplo que ele já tinha.
    const total = (await d.conversa(telefone)).mensagens.filter((x) => x.arquivo).length;
    expect(await d.excluirPaciente(telefone)).toMatchObject({ arquivos_apagados: total });
    await expect(d.arquivo(telefone, m.id)).rejects.toMatchObject({ status: 404 });
  });
});
