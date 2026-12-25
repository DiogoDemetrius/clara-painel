/** Avisos de GET /eventos. `tudo`: a ligação caiu e voltou, e o que passou no meio se perdeu. */
export type Aviso = { tipo: 'conversa'; telefone: string } | { tipo: 'agenda'; de: string; ate: string } | { tipo: 'pedido' } | { tipo: 'tudo' };
type Ouvinte = (a: Aviso) => void;

function lerAviso(bloco: string): Aviso | undefined {
  const campo = (n: string) => bloco.split('\n').filter((l) => l.startsWith(`${n}:`)).map((l) => l.slice(n.length + 1).trim()).join('\n');
  try {
    const d = JSON.parse(campo('data') || '{}') as Record<string, unknown>;
    switch (campo('event')) {
      case 'conversa': return typeof d.telefone === 'string' ? { tipo: 'conversa', telefone: d.telefone } : undefined;
      case 'agenda': return typeof d.de === 'string' && typeof d.ate === 'string' ? { tipo: 'agenda', de: d.de, ate: d.ate } : undefined;
      case 'pedido': return { tipo: 'pedido' };
      default: return undefined;
    }
  } catch {
    return undefined;
  }
}

const SILENCIO = 70_000; // a API manda um ping a cada 25 segundos
const SOBRA = 60_000;

/** Uma ligação só com a automação, repartida entre todas as abas abertas. Abre com a primeira e fecha depois da última. */
export class Central {
  readonly #abrir: (fim: AbortSignal) => Promise<ReadableStream<Uint8Array>>;
  readonly #ouvintes = new Set<Ouvinte>();
  readonly #espera: number;
  #ligacao?: AbortController;
  #fechar?: ReturnType<typeof setTimeout>;

  constructor(abrir: (fim: AbortSignal) => Promise<ReadableStream<Uint8Array>>, espera = 1000) {
    this.#abrir = abrir;
    this.#espera = espera;
  }

  ouvir(fn: Ouvinte) {
    clearTimeout(this.#fechar);
    this.#ouvintes.add(fn);
    if (!this.#ligacao) { this.#ligacao = new AbortController(); void this.#manter(this.#ligacao.signal); }
    return () => {
      if (!this.#ouvintes.delete(fn) || this.#ouvintes.size) return;
      this.#fechar = setTimeout(() => { this.#ligacao?.abort(); this.#ligacao = undefined; }, SOBRA);
      this.#fechar.unref();
    };
  }

  #avisar(a: Aviso) {
    for (const f of [...this.#ouvintes]) f(a);
  }

  async #manter(fim: AbortSignal) {
    let espera = this.#espera;
    let caiu = false;
    while (!fim.aborted) {
      const esta = new AbortController();
      let vigia = setTimeout(() => esta.abort(), SILENCIO);
      try {
        const corpo = await this.#abrir(AbortSignal.any([fim, esta.signal]));
        if (caiu) this.#avisar({ tipo: 'tudo' });
        espera = this.#espera;
        const texto = new TextDecoder();
        let resto = '';
        for await (const pedaco of corpo) {
          clearTimeout(vigia);
          vigia = setTimeout(() => esta.abort(), SILENCIO);
          const blocos = (resto + texto.decode(pedaco, { stream: true })).replace(/\r\n/g, '\n').split('\n\n');
          resto = blocos.pop()!;
          for (const b of blocos) { const a = lerAviso(b); if (a) this.#avisar(a); }
        }
      } catch { /* a API caiu ou está reiniciando: tenta de novo abaixo */ }
      clearTimeout(vigia);
      esta.abort();
      if (fim.aborted) return;
      caiu = true;
      await new Promise((r) => setTimeout(r, espera).unref());
      espera = Math.min(espera * 2, 30_000);
    }
  }
}
