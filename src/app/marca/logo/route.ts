import { readFile } from 'node:fs/promises';
import { extname } from 'node:path';
import { ambiente } from '@/servidor/ambiente';

export const dynamic = 'force-dynamic';
const TIPOS: Record<string, string> = { '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg' };

/** Só entrega o arquivo de MARCA_LOGO, e só se for imagem. */
export async function GET() {
  const arquivo = ambiente().MARCA_LOGO;
  const tipo = TIPOS[extname(arquivo).toLowerCase()];
  const conteudo = arquivo && tipo ? await readFile(/* turbopackIgnore: true */ arquivo).catch(() => null) : null;
  if (!conteudo) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(conteudo), {
    headers: { 'content-type': tipo!, 'cache-control': 'public, max-age=300', 'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; sandbox" },
  });
}
