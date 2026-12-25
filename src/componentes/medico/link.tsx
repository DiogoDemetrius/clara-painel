'use client';

import Link from 'next/link';
import { useParams, usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { cn } from '../cn';

export const enderecoDaConsulta = (id: string, dia: string) => `/meu-dia/${encodeURIComponent(id)}?dia=${dia}`;

/** Ocupa a linha ou o cartão inteiro. No computador, marca o paciente aberto ao lado. */
export function LinkDaConsulta({ id, dia, destaque, className, children }: { id: string; dia: string; destaque?: boolean; className?: string; children: ReactNode }) {
  const aberta = useParams<{ id?: string }>().id;
  const noDia = usePathname() === '/meu-dia';
  const atual = aberta ? decodeURIComponent(aberta) === id : !!destaque && noDia;
  return (
    <Link href={enderecoDaConsulta(id, dia)} scroll={false} aria-current={atual ? 'true' : undefined} className={cn(className, 'after:absolute after:inset-0', !destaque && 'after:-inset-x-2 after:rounded-p hover:after:bg-tinta/4', !destaque && atual && 'text-acao')}>
      {children}
    </Link>
  );
}
