'use client';

import { CalendarClock, CalendarDays, CalendarOff, Ellipsis, History, House, type LucideIcon, MessagesSquare, ShieldCheck, Stethoscope, TriangleAlert, Users } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Fragment } from 'react';
import type { Perfil } from '@/dominio/equipe';
import { cn } from './cn';
import { Menu, MenuConteudo, MenuGatilho, MenuItem, MenuRotulo } from './ui/menu';

type Item = { href: string; texto: string; /** No celular. */ curto?: string; icone: LucideIcon };
type Quem = { perfil: Perfil; atende: boolean };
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
const DO_MEDICO: Item[] = [
  { href: '/meu-dia', texto: 'Meu dia', icone: CalendarClock },
  { href: '/minha-semana', texto: 'Minha semana', curto: 'Semana', icone: CalendarDays },
  { href: '/bloquear', texto: 'Bloquear agenda', curto: 'Bloquear', icone: CalendarOff },
];
const principais = ({ perfil }: Quem) => (perfil === 'medico' ? DO_MEDICO : DO_DIA);
/** Quem administra e também atende tem as duas áreas. */
const outros = ({ perfil, atende }: Quem) => (perfil !== 'admin' ? [] : [...(atende ? [{ titulo: 'Meus atendimentos', itens: DO_MEDICO }] : []), { titulo: 'Administração', itens: DO_ADMIN }]);
const estaEm = (rota: string, href: string) => (href === '/' ? rota === '/' : rota === href || rota.startsWith(`${href}/`));

export function NavegacaoLateral(quem: Quem) {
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
      {lista(principais(quem))}
      {outros(quem).map((g) => <Fragment key={g.titulo}><p className="mt-4 mb-1 px-2.5 text-legenda text-suave max-xl:sr-only">{g.titulo}</p>{lista(g.itens)}</Fragment>)}
    </nav>
  );
}

const botao = 'flex h-15 flex-1 flex-col items-center justify-center gap-1 rounded-p text-legenda';
export function NavegacaoDeBaixo(quem: Quem) {
  const rota = usePathname();
  const mais = outros(quem);
  const noMais = mais.flatMap((g) => g.itens).find((i) => estaEm(rota, i.href));
  return (
    <nav aria-label="Principal" className="fixed inset-x-0 bottom-0 z-30 flex border-t border-linha bg-superficie px-2 pb-[env(safe-area-inset-bottom)] md:hidden">
      {principais(quem).map(({ href, texto, curto, icone: Icone }) => {
        const atual = estaEm(rota, href);
        return (
          <Link key={href} href={href} aria-current={atual ? 'page' : undefined} className={cn(botao, atual ? 'font-medium text-acao' : 'text-suave')}>
            <Icone className="size-5" strokeWidth={1.75} aria-hidden />
            {curto ?? texto}
          </Link>
        );
      })}
      {mais.length > 0 && (
        <Menu>
          <MenuGatilho aria-label={noMais ? `Mais, em ${noMais.texto}` : undefined} className={cn(botao, noMais ? 'font-medium text-acao' : 'text-suave')}>
            <Ellipsis className="size-5" strokeWidth={1.75} aria-hidden />Mais
          </MenuGatilho>
          <MenuConteudo align="end" side="top">
            {mais.map((g) => <Fragment key={g.titulo}>{mais.length > 1 && <MenuRotulo>{g.titulo}</MenuRotulo>}{g.itens.map(({ href, texto, icone: Icone }) => (
              <MenuItem key={href} asChild><Link href={href} aria-current={noMais?.href === href ? 'page' : undefined} className={noMais?.href === href ? 'font-medium text-acao [&_svg]:text-acao' : ''}><Icone aria-hidden />{texto}</Link></MenuItem>
            ))}</Fragment>)}
          </MenuConteudo>
        </Menu>
      )}
    </nav>
  );
}
