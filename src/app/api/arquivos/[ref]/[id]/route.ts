import { abreNoPainel, mimeSimples } from '@/dominio/anexos';
import { dados, referencias } from '@/servidor/contexto';
import { ErroDaApi } from '@/servidor/dados/erros';
import { podeVerArquivo } from '@/servidor/medico';
import { exigirLogin } from '@/servidor/sessao';

/** O conteúdo de um arquivo da conversa. O endereço leva a referência, nunca o telefone. */
export async function GET(req: Request, { params }: { params: Promise<{ ref: string; id: string }> }) {
  const u = await exigirLogin();
  const { ref, id } = await params;
  const telefone = referencias().abrir(ref);
  if (!telefone || !/^\d{1,15}$/.test(id)) return new Response(null, { status: 404 });
  try {
    if (u.perfil === 'medico' && !(await podeVerArquivo(u, telefone, Number(id)))) return new Response(null, { status: 404 });
    const r = await dados(u).arquivo(telefone, Number(id), req.headers.get('range') ?? undefined);
    const mime = r.headers.get('content-type') ?? '';
    const abre = abreNoPainel(mime);
    const cabecalhos = new Headers({
      'content-type': abre ? mimeSimples(mime) : 'application/octet-stream',
      'content-disposition': abre ? 'inline' : 'attachment',
      'cache-control': 'private, no-store',
    });
    for (const n of ['content-length', 'content-range', 'accept-ranges']) { const v = r.headers.get(n); if (v) cabecalhos.set(n, v); }
    return new Response(r.body, { status: r.status, headers: cabecalhos });
  } catch (e) {
    if (e instanceof ErroDaApi) return new Response(null, { status: e.status === 404 ? 404 : 502 });
    throw e;
  }
}
