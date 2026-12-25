import type { Agenda, HorariosLivres, Presenca } from '@/dominio/agenda';
import type { Clinica } from '@/dominio/clinica';
import type { Conversa, ConversaCompleta, Exclusao, Mensagem, Pedido } from '@/dominio/conversas';
import type { CadastroDeMedicos, DadosDoMedico, MedicoCadastrado } from '@/dominio/medicos';
import type { Acesso, Alerta, FiltroDaAuditoria } from '@/dominio/registros';
import { ErroDaApi, erroDaResposta, semConexao } from './erros';
import type { BloqueioCriado, FiltroDeConversas, FonteDeDados, NovaConsulta, NovoAnexo, NovoBloqueio } from './fonte';

type Opcoes = { rota?: Record<string, string>; busca?: Record<string, string | undefined>; corpo?: unknown; formulario?: FormData };
/** Direto na saída do servidor: em desenvolvimento, o Next repete `console.error` no navegador como se fosse erro da tela. */
const anotar = (linha: string) => void process.stderr.write(`${linha}\n`);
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
  medicos() {
    return this.#chamar<CadastroDeMedicos>('GET', '/medicos');
  }
  criarMedico(corpo: DadosDoMedico) {
    return this.#chamar<MedicoCadastrado>('POST', '/medicos', { corpo });
  }
  editarMedico(id: string, corpo: Partial<DadosDoMedico>) {
    return this.#chamar<MedicoCadastrado>('PATCH', '/medicos/:id', { rota: { id }, corpo });
  }
  definirMedicoAtivo(id: string, ativo: boolean) {
    return this.#chamar<MedicoCadastrado>('POST', ativo ? '/medicos/:id/reativar' : '/medicos/:id/desativar', { rota: { id } });
  }
  agenda(de: string, ate: string, medicoId?: string) {
    return this.#chamar<Agenda>('GET', '/agenda', { busca: { de, ate, medico_id: medicoId } });
  }
  horarios(data: string, medicoId: string) {
    return this.#chamar<HorariosLivres>('GET', '/horarios', { busca: { data, medico_id: medicoId } });
  }
  marcar(corpo: NovaConsulta) {
    return this.#chamar<{ google_event_id: string; rotulo: string }>('POST', '/consultas', { corpo });
  }
  remarcar(id: string, inicio: string) {
    return this.#chamar<{ rotulo: string }>('POST', '/consultas/:id/remarcar', { rota: { id }, corpo: { inicio } });
  }
  cancelar(id: string) {
    return this.#chamar('POST', '/consultas/:id/cancelar', { rota: { id } });
  }
  confirmar(id: string) {
    return this.#chamar('POST', '/consultas/:id/confirmar', { rota: { id } });
  }
  registrarPresenca(id: string, presenca: Presenca | null) {
    return this.#chamar('POST', '/consultas/:id/presenca', { rota: { id }, corpo: { presenca } });
  }
  bloquear(corpo: NovoBloqueio) {
    return this.#chamar<BloqueioCriado>('POST', '/bloqueios', { corpo });
  }
  desbloquear(id: string, medicoId: string | null) {
    return this.#chamar('DELETE', '/bloqueios/:id', { rota: { id }, busca: { medico_id: medicoId ?? undefined } });
  }
  conversas(f: FiltroDeConversas) {
    return this.#chamar<{ itens: Conversa[] }>('GET', '/conversas', {
      busca: { busca: f.busca || undefined, pausadas: f.pausadas ? 'true' : undefined, aguardando: f.aguardando ? 'true' : undefined, limite: f.limite?.toString(), deslocamento: f.deslocamento?.toString() },
    });
  }
  conversa(telefone: string, f: { limite?: number; antes_de?: number } = {}) {
    return this.#chamar<ConversaCompleta>('GET', '/conversas/:telefone', { rota: { telefone }, busca: { limite: f.limite?.toString(), antes_de: f.antes_de?.toString() } });
  }
  enviarMensagem(telefone: string, texto: string, idCliente: string) {
    return this.#chamar<Mensagem>('POST', '/conversas/:telefone/mensagens', { rota: { telefone }, corpo: { texto, id_cliente: idCliente } });
  }
  enviarAnexo(telefone: string, a: NovoAnexo) {
    const formulario = new FormData();
    for (const [n, v] of Object.entries({ id_cliente: a.idCliente, legenda: a.legenda, voz: String(a.voz), duracao: String(a.duracao) })) formulario.set(n, v);
    formulario.set('arquivo', a.arquivo);
    return this.#chamar<Mensagem>('POST', '/conversas/:telefone/anexos', { rota: { telefone }, formulario });
  }
  async arquivo(telefone: string, id: number, trecho?: string) {
    const { url, token, usuario, registrar = anotar } = this.#config;
    const r = await fetch(`${url}/conversas/${encodeURIComponent(telefone)}/mensagens/${id}/arquivo`, {
      headers: { authorization: `Bearer ${token}`, 'x-gestao-usuario': usuario, ...(trecho && { range: trecho }) }, cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(60_000),
    }).catch(() => undefined);
    if (r?.ok || r?.status === 416) return r; // 416: o navegador pediu um trecho além do fim
    await r?.body?.cancel();
    if (r?.status === 404) throw new ErroDaApi('arquivo_nao_encontrado', 'Esse arquivo não está mais guardado.', 404);
    registrar(`API de gestão: GET /conversas/:telefone/mensagens/:id/arquivo ${r ? `respondeu ${r.status}` : 'sem resposta'}`);
    throw semConexao();
  }
  reenviarMensagem(telefone: string, id: number) {
    return this.#chamar<Mensagem>('POST', '/conversas/:telefone/mensagens/:id/reenviar', { rota: { telefone, id: String(id) } });
  }
  pausar(telefone: string) {
    return this.#chamar('POST', '/conversas/:telefone/pausar', { rota: { telefone } });
  }
  liberar(telefone: string) {
    return this.#chamar('POST', '/conversas/:telefone/liberar', { rota: { telefone } });
  }
  pedidos(todos = false) {
    return this.#chamar<{ itens: Pedido[] }>('GET', '/privacidade', { busca: { abertos: todos ? 'false' : undefined } });
  }
  atender(id: number, nota: string) {
    return this.#chamar('POST', '/privacidade/:id/atender', { rota: { id: String(id) }, corpo: { nota } });
  }
  corrigirNome(telefone: string, nome: string) {
    return this.#chamar<{ consultas_atualizadas: number }>('PATCH', '/pacientes/:telefone', { rota: { telefone }, corpo: { nome } });
  }
  excluirPaciente(telefone: string) {
    return this.#chamar<Exclusao>('DELETE', '/pacientes/:telefone', { rota: { telefone } });
  }

  alertas(limite: number) {
    return this.#chamar<{ itens: Alerta[] }>('GET', '/alertas', { busca: { limite: String(limite) } });
  }
  auditoria({ limite, deslocamento, ate_id, usuario, de, ate }: FiltroDaAuditoria) {
    return this.#chamar<{ itens: Acesso[] }>('GET', '/auditoria', { busca: { limite: String(limite), deslocamento: deslocamento?.toString(), ate_id: ate_id?.toString(), usuario, de, ate } });
  }

  /** Fica aberta até `fim`. Quem lê é a Central, uma só para todo o painel. */
  async eventos(fim: AbortSignal) {
    const { url, token, usuario } = this.#config;
    const r = await fetch(`${url}/eventos`, { headers: { authorization: `Bearer ${token}`, 'x-gestao-usuario': usuario, accept: 'text/event-stream' }, cache: 'no-store', redirect: 'error', signal: fim });
    if (!r.ok || !r.body) { await r.body?.cancel(); throw semConexao(); }
    return r.body;
  }

  /**
   * `modelo` é a rota com :parametros. O log usa o modelo, nunca a URL montada,
   * que pode ter telefone ou nome de paciente (LGPD).
   */
  async #chamar<T>(metodo: string, modelo: string, o: Opcoes = {}): Promise<T> {
    const { url, token, usuario, registrar = anotar } = this.#config;
    const caminho = modelo.replace(/:(\w+)/g, (_, n: string) => {
      const v = o.rota?.[n] ?? '';
      // "." e ".." mudariam a rota chamada.
      if (/^\.{0,2}$/.test(v)) throw new ErroDaApi('parametros_invalidos', 'Não encontrei esse registro.', 400);
      return encodeURIComponent(v);
    });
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
        body: o.formulario ?? (o.corpo === undefined ? undefined : JSON.stringify(o.corpo)),
        cache: 'no-store',
        redirect: 'error',
        signal: AbortSignal.timeout(o.formulario ? 90_000 : 20_000),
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
