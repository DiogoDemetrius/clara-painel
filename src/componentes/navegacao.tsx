'use client';

import { CalendarDays, Ellipsis, History, House, type LucideIcon, MessagesSquare, ShieldCheck, Stethoscope, TriangleAlert, Users } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from './cn';
import { Menu, MenuConteudo, MenuGatilho, MenuItem } from './ui/menu';

type Item = { href: string; texto: string; icone: LucideIcon };
const DO_DIA: Item[] = [
  { href: '/', texto: 'Resumo', icone: House },
  { href: '/agenda', texto: 'Agenda', icone: CalendarDays },
  { href: '/conversas', texto: 'Conversas', icone: MessagesSquare },
  { href: '/pedidos', texto: 'Pedidos', icone: ShieldCheck },
];
const DO_ADMIN: Item[] = [
  { href: '/medicos', texto: 'Médicos', icone: Stethoscope },
  { href: '/equipe', texto: 'Equipe', icone: Users },
  { href: '/alertas', texto: 'Alertas', icone: TriangleAlert },
  { href: '/auditoria', texto: 'Auditoria', icone: History },
];
const estaEm = (rota: string, href: string) => (href === '/' ? rota === '/' : rota === href || rota.startsWith(`${href}/`));

export function NavegacaoLateral({ admin }: { admin: boolean }) {
  const rota = usePathname();
  const lista = (itens: Item[]) => itens.map(({ href, texto, icone: Icone }) => {
    const atual = estaEm(rota, href);
    return (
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
    );
  });
  return (
    <nav aria-label="Principal" className="grid gap-0.5">
      {lista(DO_DIA)}
      {admin && <><p className="mt-4 mb-1 px-2.5 text-legenda text-suave max-xl:sr-only">Administração</p>{lista(DO_ADMIN)}</>}
    </nav>
  );
}

const botao = 'flex h-15 flex-1 flex-col items-center justify-center gap-1 rounded-p text-legenda';
export function NavegacaoDeBaixo({ admin }: { admin: boolean }) {
  const rota = usePathname();
  const noMais = DO_ADMIN.find((i) => estaEm(rota, i.href));
  return (
    <nav aria-label="Principal" className="fixed inset-x-0 bottom-0 z-30 flex border-t border-linha bg-superficie px-2 pb-[env(safe-area-inset-bottom)] md:hidden">
      {DO_DIA.map(({ href, texto, icone: Icone }) => {
        const atual = estaEm(rota, href);
        return (
          <Link key={href} href={href} aria-current={atual ? 'page' : undefined} className={cn(botao, atual ? 'font-medium text-acao' : 'text-suave')}>
            <Icone className="size-5" strokeWidth={1.75} aria-hidden />
            {texto}
          </Link>
        );
      })}
      {admin && (
        <Menu>
          <MenuGatilho aria-label={noMais ? `Mais, em ${noMais.texto}` : undefined} className={cn(botao, noMais ? 'font-medium text-acao' : 'text-suave')}>
            <Ellipsis className="size-5" strokeWidth={1.75} aria-hidden />Mais
          </MenuGatilho>
          <MenuConteudo align="end" side="top">
            {DO_ADMIN.map(({ href, texto, icone: Icone }) => (
              <MenuItem key={href} asChild><Link href={href} aria-current={noMais?.href === href ? 'page' : undefined} className={noMais?.href === href ? 'font-medium text-acao [&_svg]:text-acao' : ''}><Icone aria-hidden />{texto}</Link></MenuItem>
            ))}
          </MenuConteudo>
        </Menu>
      )}
    </nav>
  );
}
