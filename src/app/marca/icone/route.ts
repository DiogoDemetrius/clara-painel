import { iniciais } from '@/dominio/clinica';
import { coresDaMarca } from '@/dominio/cores';
import { marca } from '@/servidor/contexto';

export const dynamic = 'force-dynamic';

/** Ícone da aba: a inicial da clínica na cor dela. */
export async function GET() {
  const { nome, cor } = await marca();
  const c = coresDaMarca(cor, 'claro');
  const letra = iniciais(nome).charAt(0).replace(/[<&>]/g, '');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="9" fill="${c.acao}"/><text x="16" y="22" text-anchor="middle" font-family="system-ui,sans-serif" font-size="17" font-weight="600" fill="${c['acao-sobre']}">${letra}</text></svg>`;
  return new Response(svg, { headers: { 'content-type': 'image/svg+xml', 'cache-control': 'public, max-age=300' } });
}
