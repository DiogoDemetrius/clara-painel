'use client';

import { useRouter } from 'next/navigation';
import { useTransition } from 'react';
import { Botao } from './ui/botao';

export function TentarDeNovo() {
  const rota = useRouter();
  const [ocupado, iniciar] = useTransition();
  return <Botao ocupado={ocupado} onClick={() => iniciar(() => rota.refresh())}>Tentar de novo</Botao>;
}
