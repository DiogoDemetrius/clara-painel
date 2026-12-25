import { z } from 'zod';
import { recusaDoArquivo } from '@/dominio/anexos';
import { MAX_TEXTO } from '@/dominio/conversas';
import { comSessao, lerTelefone } from '@/servidor/acao';
import { clinica } from '@/servidor/contexto';
import { ErroDaApi } from '@/servidor/dados/erros';
import { exigirSessao } from '@/servidor/sessao';

const MB = 1024 * 1024;
const campos = z.object({
  id_cliente: z.uuid(),
  legenda: z.string().trim().max(MAX_TEXTO),
  voz: z.enum(['true', 'false']).transform((v) => v === 'true'),
  duracao: z.coerce.number().min(0).max(36_000),
});

/** Envia um arquivo ao paciente. É uma rota, e não uma ação, para o limite de tamanho das ações continuar baixo. */
export async function POST(req: Request) {
  const u = await exigirSessao();
  const origem = req.headers.get('sec-fetch-site');
  if (origem && origem !== 'same-origin') return new Response(null, { status: 403 });
  return Response.json(await comSessao(true, async (d) => {
    const regras = (await clinica(u)).anexos;
    if (!regras) throw new ErroDaApi('sem_anexos', 'A automação ainda não aceita arquivos.', 400);
    const tamanho = Number(req.headers.get('content-length') ?? NaN);
    if (!(tamanho <= (regras.tamanho_max_mb + 1) * MB)) throw new ErroDaApi('arquivo_grande', `O arquivo passa de ${regras.tamanho_max_mb} MB.`, 413);
    const f = await req.formData();
    const arquivo = z.instanceof(File).parse(f.get('arquivo'));
    const recusa = recusaDoArquivo(arquivo, regras);
    if (recusa) throw new ErroDaApi('arquivo_recusado', recusa, 422);
    const { id_cliente, ...c } = campos.parse(Object.fromEntries(['id_cliente', 'legenda', 'voz', 'duracao'].map((n) => [n, f.get(n)])));
    const m = await d.enviarAnexo(lerTelefone(f.get('telefone')), { ...c, arquivo, idCliente: id_cliente }, u.email);
    return { id: Number(m.id) };
  }));
}
