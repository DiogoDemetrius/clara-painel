'use client';

import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { cn } from '../cn';

/** Lista e conversa lado a lado; no celular, uma de cada vez. */
export function Estrutura({ lista, children }: { lista: ReactNode; children: ReactNode }) {
  const naLista = usePathname() === '/conversas';
  return (
    <div className="flex flex-1 md:h-dvh md:flex-none">
      <div className={cn('flex min-h-0 w-full flex-col border-linha md:w-72 md:shrink-0 md:border-r xl:w-84', !naLista && 'max-md:hidden')}>{lista}</div>
      <div className={cn('flex min-h-0 min-w-0 flex-1 flex-col', naLista && 'max-md:hidden')}>{children}</div>
    </div>
  );
}
