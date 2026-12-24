'use client';

import { useTransition } from 'react';
import { toast } from 'sonner';
import { type Falha, type Resultado, SEM_CONEXAO } from '@/dominio/resultado';

/** Chama uma ação do servidor e separa sucesso de falha. Sem `aoFalhar`, o erro vira notificação. */
export function useAcao() {
  const [ocupado, iniciar] = useTransition();
  function executar<T>(acao: () => Promise<Resultado<T>>, depois: (r: { ok: true } & T) => void, aoFalhar: (f: Falha) => void = (f) => toast.error(f.erro)) {
    iniciar(async () => {
      const r = await acao().catch(() => SEM_CONEXAO);
      if (r.ok) depois(r);
      else aoFalhar(r);
    });
  }
  return { ocupado, executar };
}
