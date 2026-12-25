import { dados } from '@/servidor/contexto';
import { versaoDasConversas } from '@/servidor/conversas';
import { ErroDaApi } from '@/servidor/dados/erros';
import { exigirSessao } from '@/servidor/sessao';

export const dynamic = 'force-dynamic';

/** Um código que muda quando chega mensagem ou a pausa muda. Nenhum dado de paciente sai daqui. */
export async function GET() {
  const u = await exigirSessao();
  const versao = await dados(u).conversas({ limite: 50 }).then((r) => versaoDasConversas(r.itens), (e) => { if (e instanceof ErroDaApi) return null; throw e; });
  return Response.json({ versao }, { headers: { 'cache-control': 'no-store' } });
}
