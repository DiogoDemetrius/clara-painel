'use client';

import { CalendarDays, House, type LucideIcon, MessagesSquare, ShieldCheck, Users } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from './cn';

/** As telas entram aqui conforme ficam prontas. */
const ITENS: { href: string; texto: string; icone: LucideIcon; admin?: boolean }[] = [
  { href: '/', texto: 'Resumo', icone: House },
  { href: '/agenda', texto: 'Agenda', icone: CalendarDays },
  { href: '/conversas', texto: 'Conversas', icone: MessagesSquare },
  { href: '/pedidos', texto: 'Pedidos', icone: ShieldCheck },
  { href: '/equipe', texto: 'Equipe', icone: Users, admin: true },
];

function useItens(admin: boolean) {
  const rota = usePathname();
  return ITENS.filter((i) => admin || !i.admin).map((i) => ({ ...i, atual: i.href === '/' ? rota === '/' : rota.startsWith(i.href) }));
}

export function NavegacaoLateral({ admin }: { admin: boolean }) {
  return (
    <nav aria-label="Principal" className="grid gap-0.5">
      {useItens(admin).map(({ href, texto, icone: Icone, atual }) => (
        <Link
          key={href}
          href={href}
          aria-current={atual ? 'page' : undefined}
          title={texto}
          className={cn('flex h-9 items-center gap-2.5 rounded-p px-2.5 transition-colors max-xl:justify-center', atual ? 'bg-acao-suave font-medium text-acao' : 'text-suave hover:bg-rebaixo hover:text-tinta')}
        >
          <Icone className="size-4.5 shrink-0" strokeWidth={1.75} aria-hidden />
          <span className="max-xl:sr-only">{texto}</span>
        </Link>
      ))}
    </nav>
  );
}

export function NavegacaoDeBaixo({ admin }: { admin: boolean }) {
  return (
    <nav aria-label="Principal" className="fixed inset-x-0 bottom-0 z-30 flex border-t border-linha bg-superficie px-2 pb-[env(safe-area-inset-bottom)] md:hidden">
      {useItens(admin).map(({ href, texto, icone: Icone, atual }) => (
        <Link key={href} href={href} aria-current={atual ? 'page' : undefined} className={cn('flex h-15 flex-1 flex-col items-center justify-center gap-1 rounded-p text-legenda', atual ? 'font-medium text-acao' : 'text-suave')}>
          <Icone className="size-5" strokeWidth={1.75} aria-hidden />
          {texto}
        </Link>
      ))}
    </nav>
  );
}
