import type { Metadata } from 'next';
import { type ReactNode, Suspense } from 'react';
import { EsqueletoDaLista } from '@/componentes/conversas/esqueleto';
import { Estrutura } from '@/componentes/conversas/estrutura';
import { Lista } from '@/componentes/conversas/lista';
import { ambiente } from '@/servidor/ambiente';
import { agora, clinica, dados } from '@/servidor/contexto';
import { comReferencia, versaoDasConversas } from '@/servidor/conversas';
import { ErroDaApi } from '@/servidor/dados/erros';
import { exigirSessao } from '@/servidor/sessao';

// O nome do paciente não vai no título: ele ficaria no histórico do navegador.
export const metadata: Metadata = { title: 'Conversas' };

async function ListaInicial() {
  const u = await exigirSessao();
  const [c, inicial] = await Promise.all([
    clinica(u),
    dados(u).conversas({ limite: 50 }).then(
      (r) => ({ itens: comReferencia(r.itens), versao: versaoDasConversas(r.itens) }),
      (e) => { if (e instanceof ErroDaApi) return { falha: e.message }; throw e; },
    ),
  ]);
  return <Lista inicial={inicial} fuso={c.fuso} agora={agora()} relogioParado={ambiente().MODO_DEMONSTRACAO} />;
}

export default async function EstruturaDasConversas({ children }: { children: ReactNode }) {
  await exigirSessao();
  return <Estrutura lista={<Suspense fallback={<EsqueletoDaLista />}><ListaInicial /></Suspense>}>{children}</Estrutura>;
}
