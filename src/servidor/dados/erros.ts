/** Erro da API já traduzido. `codigo` decide o que fazer; `message` é o texto para a pessoa. */
export class ErroDaApi extends Error {
  readonly codigo: string;
  readonly status: number;
  constructor(codigo: string, mensagem: string, status: number) {
    super(mensagem);
    this.name = 'ErroDaApi';
    this.codigo = codigo;
    this.status = status;
  }
}

/** Respostas sem `codigo`: problema de configuração ou da própria automação. */
export function erroDaResposta(status: number, corpo: unknown): ErroDaApi {
  const c = (corpo ?? {}) as { codigo?: unknown; mensagem?: unknown };
  if (typeof c.codigo === 'string' && typeof c.mensagem === 'string') return new ErroDaApi(c.codigo, c.mensagem, status);
  if (status === 401) return new ErroDaApi('token_recusado', 'O painel não foi aceito pela automação. Avise o suporte.', status);
  if (status === 404) return new ErroDaApi('api_desligada', 'A ligação com a automação está desligada. Avise o suporte.', status);
  return new ErroDaApi('falha_na_api', 'A automação não conseguiu responder agora. Tente de novo em instantes.', status);
}

export const semConexao = () => new ErroDaApi('sem_conexao', 'Sem conexão com a automação. Tente de novo em instantes.', 0);
