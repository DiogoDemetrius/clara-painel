import { type NextRequest, NextResponse } from 'next/server';

/** Política de conteúdo: só roda script do próprio painel, e o navegador só fala com o próprio painel. */
export function proxy(req: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString('base64');
  const dev = process.env.NODE_ENV === 'development';
  const csp = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ''}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "media-src 'self' blob:",
    "font-src 'self'",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join('; ');
  const cabecalhos = new Headers(req.headers);
  cabecalhos.set('content-security-policy', csp);
  const r = NextResponse.next({ request: { headers: cabecalhos } });
  r.headers.set('content-security-policy', csp);
  return r;
}

// api/anexos fica de fora: o proxy guardaria e cortaria os envios grandes.
export const config = { matcher: ['/((?!_next/static|_next/image|marca/|api/saude|api/anexos).*)'] };
