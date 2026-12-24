export type Conversa = {
  telefone: string;
  nome: string | null;
  triagem_status: 'pendente' | 'aprovada' | 'reprovada' | null;
  pausada: boolean;
  pausada_ate: string | null;
  ultima_mensagem_em: string | null;
  mensagens: number;
  proxima_consulta: string | null;
};
export type TipoDePedido = 'acesso' | 'correcao' | 'exclusao' | 'revogar_consentimento' | 'outro';
export type Pedido = {
  id: number;
  telefone: string;
  tipo: TipoDePedido;
  detalhe: string;
  criado_em: string;
  prazo: string;
  atendido_em: string | null;
  atendido_por: string | null;
  nota: string | null;
};
export const TEXTO_DO_PEDIDO: Record<TipoDePedido, string> = {
  acesso: 'Acesso aos dados',
  correcao: 'Correção de dados',
  exclusao: 'Exclusão de dados',
  revogar_consentimento: 'Retirada do consentimento',
  outro: 'Outro pedido',
};

/** "Vence hoje", "Vence em 2 dias", "Venceu há 1 dia" */
export function textoDoPrazo(prazo: string, hoje: string) {
  const dias = Math.round((Date.parse(`${prazo}T00:00:00Z`) - Date.parse(`${hoje}T00:00:00Z`)) / 86_400_000);
  const n = (d: number) => `${d} ${d === 1 ? 'dia' : 'dias'}`;
  return { dias, texto: dias < 0 ? `Venceu há ${n(-dias)}` : dias === 0 ? 'Vence hoje' : dias === 1 ? 'Vence amanhã' : `Vence em ${n(dias)}` };
}
