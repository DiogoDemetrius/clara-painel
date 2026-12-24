import type { LucideIcon } from 'lucide-react';
import type { ComponentProps, ReactNode } from 'react';
import { iniciais } from '@/dominio/clinica';
import { cn } from '../cn';

export function Esqueleto({ className, ...p }: ComponentProps<'div'>) {
  return <div aria-hidden className={cn('animate-pulsar rounded-p bg-rebaixo', className)} {...p} />;
}

export function Etiqueta({ tom = 'neutro', className, ...p }: ComponentProps<'span'> & { tom?: 'neutro' | 'acao' | 'alerta' | 'perigo' }) {
  const tons = { neutro: 'bg-rebaixo text-suave', acao: 'bg-acao-suave text-acao', alerta: 'bg-alerta-suave text-alerta', perigo: 'bg-perigo-suave text-perigo' };
  return <span className={cn('inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-legenda font-medium whitespace-nowrap', tons[tom], className)} {...p} />;
}

export function Avatar({ nome, className }: { nome: string; className?: string }) {
  return (
    <span aria-hidden className={cn('grid size-9 shrink-0 place-items-center rounded-full bg-rebaixo text-legenda font-semibold text-suave', className)}>
      {iniciais(nome)}
    </span>
  );
}

export function EstadoVazio({ icone: Icone, titulo, children, acao }: { icone: LucideIcon; titulo: string; children?: ReactNode; acao?: ReactNode }) {
  return (
    <div className="mx-auto flex max-w-sm flex-col items-center px-6 py-16 text-center">
      <span className="mb-4 grid size-14 place-items-center rounded-gg border border-linha bg-superficie text-suave shadow-baixa"><Icone className="size-6" aria-hidden /></span>
      <h2 className="text-secao font-semibold">{titulo}</h2>
      {children && <p className="mt-1 text-corpo text-pretty text-suave">{children}</p>}
      {acao && <div className="mt-5">{acao}</div>}
    </div>
  );
}

export function Recado({ tom = 'perigo', children }: { tom?: 'perigo' | 'alerta'; children: ReactNode }) {
  return (
    <p role="alert" className={cn('rounded-m px-3.5 py-2.5 text-corpo', tom === 'perigo' ? 'bg-perigo-suave text-perigo' : 'bg-alerta-suave text-alerta')}>
      {children}
    </p>
  );
}

export function Cabecalho({ titulo, children }: { titulo: string; children?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 pt-4 pb-5 md:pt-6">
      <h1 className="text-titulo font-semibold">{titulo}</h1>
      {children}
    </header>
  );
}
