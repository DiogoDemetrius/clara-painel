import type { Clinica } from '@/dominio/clinica';
import { ErroDaApi, erroDaResposta, semConexao } from './erros';
import type { FonteDeDados } from './fonte';

type Opcoes = { rota?: Record<string, string>; busca?: Record<string, string | undefined>; corpo?: unknown };
export type Config = { url: string; token: string; usuario: string; registrar?: (linha: string) => void };

/** Cliente da API de gestão. Só roda no servidor: é o único lugar que usa o token. */
export class DadosDaApi implements FonteDeDados {
  readonly #config: Config;
  constructor(config: Config) {
    this.#config = config;
  }

  clinica() {
    return this.#chamar<Clinica>('GET', '/clinica');
  }

  /**
   * `modelo` é a rota com :parametros. O log usa o modelo, nunca a URL montada,
   * que pode ter telefone ou nome de paciente (LGPD).
   */
  async #chamar<T>(metodo: string, modelo: string, o: Opcoes = {}): Promise<T> {
    const { url, token, usuario, registrar = console.error } = this.#config;
    const caminho = modelo.replace(/:(\w+)/g, (_, n: string) => encodeURIComponent(o.rota![n]!));
    const busca = new URLSearchParams(Object.entries(o.busca ?? {}).filter((e): e is [string, string] => e[1] !== undefined));
    let r: Response;
    let corpo: unknown;
    try {
      r = await fetch(`${url}${caminho}${busca.size ? `?${busca}` : ''}`, {
        method: metodo,
        headers: {
          authorization: `Bearer ${token}`,
          'x-gestao-usuario': usuario,
          ...(o.corpo === undefined ? {} : { 'content-type': 'application/json' }),
        },
        body: o.corpo === undefined ? undefined : JSON.stringify(o.corpo),
        cache: 'no-store',
        redirect: 'error',
        signal: AbortSignal.timeout(20_000),
      });
      const texto = await r.text();
      try {
        corpo = JSON.parse(texto);
      } catch {
        if (r.ok) throw semConexao();
      }
    } catch {
      registrar(`API de gestão: ${metodo} ${modelo} sem resposta`);
      throw semConexao();
    }
    if (r.ok) return corpo as T;
    const erro: ErroDaApi = erroDaResposta(r.status, corpo);
    if (r.status >= 500 || r.status === 401) registrar(`API de gestão: ${metodo} ${modelo} respondeu ${r.status} (${erro.codigo})`);
    throw erro;
  }
}
