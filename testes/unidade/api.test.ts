import { afterEach, describe, expect, it, vi } from 'vitest';
import { DadosDaApi } from '@/servidor/dados/api';

const TOKEN = 'token-de-teste';
const montar = (resposta: () => Response | Promise<Response>) => {
  const logs: string[] = [];
  const f = vi.fn(async (...a: Parameters<typeof fetch>) => (void a, resposta()));
  vi.stubGlobal('fetch', f);
  return { api: new DadosDaApi({ url: 'http://api/gestao/v1', token: TOKEN, usuario: 'ana@clinica.com', registrar: (l) => logs.push(l) }), f, logs };
};
afterEach(() => vi.unstubAllGlobals());

describe('cliente da API de gestão', () => {
  it('manda o token e quem está usando', async () => {
    const { api, f } = montar(() => Response.json({ nome: 'X' }));
    expect(await api.clinica()).toEqual({ nome: 'X' });
    const [url, o] = f.mock.calls[0]!;
    expect(url).toBe('http://api/gestao/v1/clinica');
    expect(o).toMatchObject({ headers: { authorization: `Bearer ${TOKEN}`, 'x-gestao-usuario': 'ana@clinica.com' }, redirect: 'error', cache: 'no-store' });
  });
  it('anota a falha só na saída do servidor, sem console', async () => {
    montar(() => Promise.reject(new Error('fora do ar')));
    const saida = vi.spyOn(process.stderr, 'write').mockReturnValue(true);
    const tela = vi.spyOn(console, 'error').mockReturnValue();
    try {
      await expect(new DadosDaApi({ url: 'http://api/gestao/v1', token: TOKEN, usuario: 'ana@clinica.com' }).agenda('2027-01-04', '2027-01-04')).rejects.toThrow();
      expect(saida).toHaveBeenCalledWith('API de gestão: GET /agenda sem resposta\n');
      expect(tela).not.toHaveBeenCalled();
    } finally {
      vi.restoreAllMocks();
    }
  });
  it.each([
    [409, { codigo: 'horario_ocupado', mensagem: 'Ocupado.' }, 'horario_ocupado', 'Ocupado.'],
    [401, { message: 'Unauthorized' }, 'token_recusado', /suporte/],
    [404, { message: 'Not Found' }, 'api_desligada', /desligada/],
    [500, { message: 'x' }, 'falha_na_api', /Tente de novo/],
  ])('traduz o erro %s', async (status, corpo, codigo, mensagem) => {
    const { api, logs } = montar(() => Response.json(corpo, { status }));
    const e = await api.clinica().catch((x) => x);
    expect(e).toMatchObject({ codigo, status });
    expect(e.message).toMatch(mensagem);
    expect(JSON.stringify([e, logs])).not.toContain(TOKEN);
  });
  it('trata queda de rede e resposta que não é JSON', async () => {
    for (const r of [() => Promise.reject(new Error('ECONNREFUSED')), () => new Response('<html>')]) {
      expect(await montar(r).api.clinica().catch((x) => x)).toMatchObject({ codigo: 'sem_conexao' });
    }
  });
  it('monta a rota sem deixar o id mudar o caminho, e o log não leva o telefone', async () => {
    const { api, f, logs } = montar(() => Response.json({ message: 'x' }, { status: 500 }));
    await api.liberar('+5561999990142').catch(() => {});
    expect(f.mock.calls[0]![0]).toBe('http://api/gestao/v1/conversas/%2B5561999990142/liberar');
    expect(logs).toEqual(['API de gestão: POST /conversas/:telefone/liberar respondeu 500 (falha_na_api)']);
    await api.cancelar('a/../b').catch(() => {});
    expect(f.mock.calls[1]![0]).toBe('http://api/gestao/v1/consultas/a%2F..%2Fb/cancelar');
    for (const id of ['', '.', '..']) await expect(api.cancelar(id)).rejects.toMatchObject({ codigo: 'parametros_invalidos' });
    expect(f).toHaveBeenCalledTimes(2);
  });
  it('entrega o arquivo, repassa o 416 e traduz o resto', async () => {
    const pedir = (status: number) => montar(() => new Response('x', { status })).api.arquivo('5561999990142', 9);
    expect([(await pedir(206)).status, (await pedir(416)).status]).toEqual([206, 416]);
    await expect(pedir(404)).rejects.toMatchObject({ codigo: 'arquivo_nao_encontrado' });
    await expect(pedir(500)).rejects.toMatchObject({ codigo: 'sem_conexao' });
  });
  it('só manda na busca o que foi preenchido', async () => {
    const { api, f } = montar(() => Response.json({}));
    await api.agenda('2027-01-12', '2027-01-12');
    await api.desbloquear('x', null);
    await api.conversas({ busca: 'ana', pausadas: false, limite: 6 });
    await api.conversa('5561999990142');
    await api.pausar('5561999990142');
    await api.pedidos();
    await api.pedidos(true);
    await api.atender(7, 'ok');
    await api.excluirPaciente('5561999990142');
    await api.alertas(200);
    await api.auditoria({ limite: 500 });
    await api.auditoria({ limite: 500, deslocamento: 500, ate_id: 90, usuario: 'ana@x.example', de: '2027-01-01', ate: '2027-01-12' });
    await api.corrigirNome('5561999990142', 'Ana Lima');
    expect(f.mock.calls.at(-1)![1]).toMatchObject({ method: 'PATCH', body: '{"nome":"Ana Lima"}' });
    await api.conversas({ aguardando: true });
    await api.conversa('5561999990142', { limite: 100, antes_de: 40 });
    await api.enviarMensagem('5561999990142', 'Oi', 'abc');
    expect(f.mock.calls.at(-1)![1]).toMatchObject({ method: 'POST', body: '{"texto":"Oi","id_cliente":"abc"}' });
    await api.enviarAnexo('5561999990142', { arquivo: new File(['x'], 'exame.pdf', { type: 'application/pdf' }), idCliente: 'abc', legenda: 'Oi', voz: false, duracao: 0 });
    const enviado = f.mock.calls.at(-1)![1] as RequestInit;
    expect(Object.fromEntries(enviado.body as FormData)).toMatchObject({ id_cliente: 'abc', legenda: 'Oi', voz: 'false', arquivo: { name: 'exame.pdf' } });
    expect(Object.keys(enviado.headers!)).not.toContain('content-type'); // quem põe é o fetch, com o separador
    await api.arquivo('5561999990142', 9, 'bytes=0-');
    expect(f.mock.calls.at(-1)![1]).toMatchObject({ headers: { range: 'bytes=0-' } });
    await api.reenviarMensagem('5561999990142', 9);
    expect(f.mock.calls.map((x) => String(x[0]).split('/v1')[1])).toEqual(['/agenda?de=2027-01-12&ate=2027-01-12', '/bloqueios/x', '/conversas?busca=ana&limite=6', '/conversas/5561999990142', '/conversas/5561999990142/pausar', '/privacidade', '/privacidade?abertos=false', '/privacidade/7/atender', '/pacientes/5561999990142', '/alertas?limite=200', '/auditoria?limite=500', '/auditoria?limite=500&deslocamento=500&ate_id=90&usuario=ana%40x.example&de=2027-01-01&ate=2027-01-12', '/pacientes/5561999990142', '/conversas?aguardando=true', '/conversas/5561999990142?limite=100&antes_de=40', '/conversas/5561999990142/mensagens', '/conversas/5561999990142/anexos', '/conversas/5561999990142/mensagens/9/arquivo', '/conversas/5561999990142/mensagens/9/reenviar']);
  });
});
