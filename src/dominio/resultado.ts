/** Resposta das ações do servidor. `codigo` vem da API e decide o que a tela faz. */
export type Falha = { ok: false; codigo?: string; erro: string };
export type Resultado<T = object> = ({ ok: true } & T) | Falha;
export const SEM_CONEXAO: Falha = { ok: false, codigo: 'sem_conexao', erro: 'Não deu certo. Confira a conexão e tente de novo.' };
