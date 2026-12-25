'use client';

import { ChevronsUpDown, KeyRound, LogOut, Monitor, Moon, RotateCcw, Sun } from 'lucide-react';
import Link from 'next/link';
import { useState, useTransition } from 'react';
import { recomecarDemonstracao, sair } from '@/app/entrar/acoes';
import { PERFIS, type Perfil } from '@/dominio/equipe';
import { cn } from './cn';
import { Avatar } from './ui/basicos';
import { Menu, MenuConteudo, MenuGatilho, MenuGrupo, MenuItem, MenuLinha, MenuOpcao, MenuRotulo } from './ui/menu';

const TEMAS = [
  { valor: 'sistema', texto: 'Igual ao aparelho', icone: Monitor },
  { valor: 'claro', texto: 'Claro', icone: Sun },
  { valor: 'escuro', texto: 'Escuro', icone: Moon },
];

/** O tema fica num cookie para o servidor já desenhar a página certa, sem piscar. */
function aplicarTema(tema: string) {
  if (tema === 'sistema') delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = tema;
  document.cookie = `tema=${tema}; path=/; max-age=31536000; samesite=lax`;
}

type Props = { nome: string; email: string; perfil: Perfil; temaInicial: string; demo: boolean; compacta?: boolean };

export function Conta({ nome, email, perfil, temaInicial, demo, compacta }: Props) {
  const [tema, setTema] = useState(temaInicial);
  const [, iniciar] = useTransition();
  return (
    <Menu>
      <MenuGatilho
        aria-label={`Conta de ${nome}`}
        className={cn('flex items-center gap-2.5 rounded-m text-left transition-colors hover:bg-rebaixo data-[state=open]:bg-rebaixo', compacta ? 'size-11 justify-center' : 'w-full p-2 max-xl:justify-center')}
      >
        <Avatar nome={nome} className={cn(!compacta && 'size-8')} />
        {!compacta && (
          <>
            <span className="min-w-0 flex-1 max-xl:hidden">
              <span className="block truncate font-medium">{nome}</span>
              <span className="block truncate text-legenda text-suave">{PERFIS[perfil]}</span>
            </span>
            <ChevronsUpDown className="size-4 text-suave max-xl:hidden" aria-hidden />
          </>
        )}
      </MenuGatilho>
      <MenuConteudo align={compacta ? 'end' : 'start'} side={compacta ? 'bottom' : 'top'}>
        <div className="px-2.5 py-2">
          <p className="font-medium">{nome}</p>
          <p className="max-w-60 truncate text-legenda text-suave">{email}</p>
        </div>
        <MenuLinha />
        <MenuRotulo>Tema</MenuRotulo>
        <MenuGrupo value={tema} onValueChange={(t) => { setTema(t); aplicarTema(t); }}>
          {TEMAS.map(({ valor, texto, icone: Icone }) => (
            <MenuOpcao key={valor} value={valor} onSelect={(e) => e.preventDefault()}><Icone aria-hidden />{texto}</MenuOpcao>
          ))}
        </MenuGrupo>
        <MenuLinha />
        {demo && <MenuItem onSelect={() => iniciar(() => recomecarDemonstracao())}><RotateCcw aria-hidden />Recomeçar demonstração</MenuItem>}
        {!demo && <MenuItem asChild><Link href="/trocar-senha"><KeyRound aria-hidden />Trocar senha</Link></MenuItem>}
        <MenuItem onSelect={() => iniciar(() => sair())}><LogOut aria-hidden />Sair</MenuItem>
      </MenuConteudo>
    </Menu>
  );
}
