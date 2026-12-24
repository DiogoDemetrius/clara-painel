import 'server-only';
import { z } from 'zod';
import { corValida, MARCA_PADRAO } from '@/dominio/cores';

const texto = z.string().trim().default('');
const esquema = z
  .object({
    MODO_DEMONSTRACAO: texto.transform((v) => v === 'true'),
    GESTAO_URL: texto.transform((v) => v.replace(/\/+$/, '')),
    GESTAO_TOKEN: texto,
    MARCA_NOME: texto,
    MARCA_COR: texto.transform((v) => v || MARCA_PADRAO).refine(corValida, 'use o formato #0b7a6b, com aspas'),
    MARCA_LOGO: texto,
    BANCO_ARQUIVO: texto.transform((v) => v || 'dados/painel.db'),
  })
  .superRefine((a, ctx) => {
    if (a.MODO_DEMONSTRACAO) return;
    if (!/^https?:\/\//.test(a.GESTAO_URL)) ctx.addIssue({ code: 'custom', path: ['GESTAO_URL'], message: 'preencha com a URL da API' });
    if (!a.GESTAO_TOKEN) ctx.addIssue({ code: 'custom', path: ['GESTAO_TOKEN'], message: 'preencha com o token da API' });
  });

let lido: z.output<typeof esquema> | undefined;

/** Lido no primeiro uso, para o build não exigir o .env. O erro diz a variável, nunca o valor. */
export function ambiente() {
  if (lido) return lido;
  const r = esquema.safeParse(process.env);
  if (!r.success) throw new Error(`Configuração do painel: ${r.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ')}`);
  return (lido = r.data);
}
