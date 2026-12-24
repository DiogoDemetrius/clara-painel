'use client';

import { Unplug } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTransition } from 'react';
import { EstadoVazio } from '@/componentes/ui/basicos';
import { Botao } from '@/componentes/ui/botao';

export default function ErroNaTela({ reset }: { reset: () => void }) {
  const rota = useRouter();
  const [ocupado, iniciar] = useTransition();
  return (
    <EstadoVazio
      icone={Unplug}
      titulo="Não deu para carregar esta tela"
      acao={<Botao ocupado={ocupado} onClick={() => iniciar(() => { rota.refresh(); reset(); })}>Tentar de novo</Botao>}
    >
      A ligação com a automação pode estar fora do ar. Se continuar assim, avise o suporte.
    </EstadoVazio>
  );
}
