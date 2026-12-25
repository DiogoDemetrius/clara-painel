import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { type Aviso, Central } from '@/servidor/avisos';

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

function montar() {
  const ligacoes: { mandar: (t: string) => void; cair: () => void; fim: AbortSignal }[] = [];
  const central = new Central((fim) => {
    let c!: ReadableStreamDefaultController<Uint8Array>;
    const corpo = new ReadableStream<Uint8Array>({ start: (x) => { c = x; } });
    fim.addEventListener('abort', () => { try { c.error(new Error('fim')); } catch { /* já caiu */ } });
    ligacoes.push({ mandar: (t) => c.enqueue(new TextEncoder().encode(t)), cair: () => c.close(), fim });
    return Promise.resolve(corpo);
  }, 1000);
  return { central, ligacoes };
}
const passar = (ms = 0) => vi.advanceTimersByTimeAsync(ms);

it('reparte uma ligação só e junta o aviso que chega em pedaços', async () => {
  const { central, ligacoes } = montar();
  const a: Aviso[] = [], b: Aviso[] = [];
  central.ouvir((x) => a.push(x));
  central.ouvir((x) => b.push(x));
  await passar();
  expect(ligacoes).toHaveLength(1);
  ligacoes[0]!.mandar(': ping\n\nevent: conversa\nda');
  ligacoes[0]!.mandar('ta: {"telefone":"+55"}\n\nevent: agenda\r\ndata: {"de":"2027-01-12","ate":"2027-01-12"}\r\n\r\nevent: pedido\ndata: {}\n\nevent: novo\ndata: {}\n\nevent: conversa\ndata: quebrado\n\n');
  await passar();
  expect(a).toEqual([{ tipo: 'conversa', telefone: '+55' }, { tipo: 'agenda', de: '2027-01-12', ate: '2027-01-12' }, { tipo: 'pedido' }]);
  expect(b).toEqual(a);
});

it('liga de novo quando cai ou se cala, e manda reler tudo', async () => {
  const { central, ligacoes } = montar();
  const a: Aviso[] = [];
  central.ouvir((x) => a.push(x));
  await passar();
  ligacoes[0]!.cair();
  await passar(1100);
  expect(ligacoes).toHaveLength(2);
  expect(a).toEqual([{ tipo: 'tudo' }]);
  await passar(72_000);
  expect(ligacoes).toHaveLength(3);
  expect(a).toHaveLength(2);
});

it('fecha um minuto depois da última aba, e volta se alguém abrir', async () => {
  const { central, ligacoes } = montar();
  const sair = central.ouvir(() => {});
  await passar();
  sair();
  await passar(30_000);
  const sair2 = central.ouvir(() => {});
  expect(ligacoes).toHaveLength(1);
  sair2();
  ligacoes[0]!.mandar(': ping\n\n');
  await passar(61_000);
  expect(ligacoes[0]!.fim.aborted).toBe(true);
  central.ouvir(() => {});
  await passar();
  expect(ligacoes).toHaveLength(2);
});
