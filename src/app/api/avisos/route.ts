import { ouvir } from '@/servidor/contexto';
import { exigirLogin } from '@/servidor/sessao';

export const dynamic = 'force-dynamic';

const PING = 25_000;
/** Depois disso o navegador liga de novo, e o login é conferido outra vez. */
const VALIDADE = 10 * 60_000;

/** Ligações abertas. Sem fechá-las, o servidor não termina quando o Docker pede para parar. */
const g = globalThis as { ligacoesDeAvisos?: Set<() => void> };
function ligacoes() {
  if (g.ligacoesDeAvisos) return g.ligacoesDeAvisos;
  const abertas = (g.ligacoesDeAvisos = new Set<() => void>());
  for (const sinal of ['SIGTERM', 'SIGINT'] as const) process.once(sinal, () => { for (const fechar of [...abertas]) fechar(); });
  return abertas;
}

/** Avisa o navegador que algo mudou, para ele reler a tela. Nenhum dado de paciente sai daqui, nem o telefone. */
export async function GET() {
  const u = await exigirLogin();
  const abertas = ligacoes();
  let encerrar = () => {};
  const corpo = new ReadableStream<Uint8Array>({
    start(c) {
      const texto = new TextEncoder();
      const mandar = (t: string) => { try { c.enqueue(texto.encode(t)); } catch { encerrar(); } };
      mandar('retry: 2000\n\n');
      const parar = ouvir(u, (a) => (u.perfil !== 'medico' || a.tipo === 'agenda' || a.tipo === 'tudo') && mandar(`data: ${JSON.stringify(a.tipo === 'agenda' ? { tipo: a.tipo, de: a.de, ate: a.ate } : { tipo: a.tipo })}\n\n`));
      const ping = setInterval(() => mandar(': ping\n\n'), PING);
      const fechar = () => { encerrar(); try { c.close(); } catch { /* o navegador já saiu */ } };
      const prazo = setTimeout(fechar, VALIDADE);
      abertas.add(fechar);
      encerrar = () => { parar(); clearInterval(ping); clearTimeout(prazo); abertas.delete(fechar); };
    },
    cancel: () => encerrar(),
  });
  // no-transform: comprimido, o aviso ficaria preso até juntar bastante texto.
  return new Response(corpo, { headers: { 'content-type': 'text/event-stream; charset=utf-8', 'cache-control': 'no-cache, no-transform', 'x-accel-buffering': 'no' } });
}
