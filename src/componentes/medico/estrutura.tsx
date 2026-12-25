'use client';

import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { cn } from '../cn';

/** O dia e o preparo da consulta lado a lado; no celular, um de cada vez. */
export function Estrutura({ dia, children }: { dia: ReactNode; children: ReactNode }) {
  const noDia = usePathname() === '/meu-dia';
  return (
    <div className="flex flex-1 md:h-dvh md:flex-none">
      <div className={cn('w-full md:w-88 md:shrink-0 md:overflow-y-auto md:border-r md:border-linha lg:w-1/2', !noDia && 'max-md:hidden')}>{dia}</div>
      <div className={cn('flex min-w-0 flex-1 flex-col md:bg-superficie', noDia && 'max-md:hidden')}>{children}</div>
    </div>
  );
}
