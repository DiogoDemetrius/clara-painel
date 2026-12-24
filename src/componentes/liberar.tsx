'use client';

import { toast } from 'sonner';
import { liberarConversa } from '@/app/(painel)/agenda/acoes';
import { Botao } from './ui/botao';
import { useAcao } from './usar-acao';

export function BotaoDeLiberar({ telefone, nome }: { telefone: string; nome: string }) {
  const { ocupado, executar } = useAcao();
  return (
    <Botao ocupado={ocupado} aria-label={`Liberar ${nome}`} onClick={() => executar(() => liberarConversa(telefone), () => toast.success(`A Clara voltou a atender ${nome}`))}>
      Liberar
    </Botao>
  );
}
