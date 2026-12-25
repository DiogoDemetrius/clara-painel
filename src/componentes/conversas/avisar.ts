'use client';

import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { enderecoDaConversa } from '@/app/(painel)/conversas/acoes';
import { SEM_CONEXAO } from '@/dominio/resultado';
import { sugerir } from './envios';

/** Abre a conversa do paciente com um texto pronto, para a pessoa conferir e enviar. */
export function useAvisarPaciente() {
  const rota = useRouter();
  return async (telefone: string, texto: string) => {
    const r = await enderecoDaConversa(telefone).catch(() => SEM_CONEXAO);
    if (!r.ok) return void toast.error(r.erro);
    sugerir(r.telefone, texto);
    rota.push(r.rota, { scroll: false });
  };
}
