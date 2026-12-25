import type { Agenda, HorariosLivres, Presenca } from '@/dominio/agenda';
import type { Clinica } from '@/dominio/clinica';
import type { Conversa, ConversaCompleta, Exclusao, Mensagem, Pedido } from '@/dominio/conversas';
import type { CadastroDeMedicos, DadosDoMedico, MedicoCadastrado } from '@/dominio/medicos';
import type { Acesso, Alerta, FiltroDaAuditoria } from '@/dominio/registros';

export type NovaConsulta = { telefone: string; nome: string; medico_id: string; inicio: string };
export type NovoBloqueio = { titulo: string; medico_id: string | null; dia_inteiro: boolean; inicio: string; fim: string };
export type BloqueioCriado = { id: string; medicos_afetados: string[]; consultas_no_periodo: number };
export type FiltroDeConversas = { busca?: string; pausadas?: boolean; aguardando?: boolean; limite?: number; deslocamento?: number };

export type NovoAnexo = { arquivo: File; idCliente: string; legenda: string; /** Gravado na hora: chega como mensagem de voz. */ voz: boolean; duracao: number };

/** O que as telas podem pedir. Há duas versões: a API de gestão e a demonstração. */
export interface FonteDeDados {
  clinica(): Promise<Clinica>;
  /** Todos, com os desativados. */
  medicos(): Promise<CadastroDeMedicos>;
  criarMedico(m: DadosDoMedico): Promise<MedicoCadastrado>;
  /** Só os campos que mudaram. */
  editarMedico(id: string, m: Partial<DadosDoMedico>): Promise<MedicoCadastrado>;
  definirMedicoAtivo(id: string, ativo: boolean): Promise<MedicoCadastrado>;
  agenda(de: string, ate: string, medicoId?: string): Promise<Agenda>;
  horarios(data: string, medicoId: string): Promise<HorariosLivres>;
  marcar(c: NovaConsulta): Promise<{ google_event_id: string; rotulo: string }>;
  remarcar(id: string, inicio: string): Promise<{ rotulo: string }>;
  cancelar(id: string): Promise<unknown>;
  confirmar(id: string): Promise<unknown>;
  registrarPresenca(id: string, presenca: Presenca | null): Promise<unknown>;
  bloquear(b: NovoBloqueio): Promise<BloqueioCriado>;
  desbloquear(id: string, medicoId: string | null): Promise<unknown>;
  conversas(f: FiltroDeConversas): Promise<{ itens: Conversa[] }>;
  /** As mais recentes, ou as anteriores a uma mensagem. */
  conversa(telefone: string, f?: { limite?: number; antes_de?: number }): Promise<ConversaCompleta>;
  /** Pausa a Clara. Repetir com o mesmo `idCliente` não envia de novo. `por` só é usado na demonstração. */
  enviarMensagem(telefone: string, texto: string, idCliente: string, por: string): Promise<Mensagem>;
  /** Como `enviarMensagem`, com um arquivo. */
  enviarAnexo(telefone: string, a: NovoAnexo, por: string): Promise<Mensagem>;
  /** O conteúdo do arquivo de uma mensagem, inteiro ou só o trecho pedido (cabeçalho Range). */
  arquivo(telefone: string, id: number, trecho?: string): Promise<Response>;
  reenviarMensagem(telefone: string, id: number): Promise<Mensagem>;
  pausar(telefone: string): Promise<unknown>;
  liberar(telefone: string): Promise<unknown>;
  /** Só os abertos, ou todos. */
  pedidos(todos?: boolean): Promise<{ itens: Pedido[] }>;
  /** `por` só é usado na demonstração: a API sabe quem é pelo cabeçalho. */
  atender(id: number, nota: string, por: string): Promise<unknown>;
  /** Também troca o nome nas consultas do Google Agenda. Repetir é seguro. */
  corrigirNome(telefone: string, nome: string): Promise<{ consultas_atualizadas: number }>;
  /** Sem volta: apaga cadastro, consultas e conversa. No Google Agenda, tira as futuras e o nome das passadas. */
  excluirPaciente(telefone: string): Promise<Exclusao>;
  /** Mais novos primeiro. A API entrega até 500. */
  alertas(limite: number): Promise<{ itens: Alerta[] }>;
  auditoria(f: FiltroDaAuditoria): Promise<{ itens: Acesso[] }>;
}
