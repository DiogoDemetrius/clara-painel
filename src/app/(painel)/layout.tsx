import { cookies } from 'next/headers';
import type { ReactNode } from 'react';
import { AoVivo } from '@/componentes/ao-vivo';
import { Conta } from '@/componentes/conta';
import { Marca } from '@/componentes/marca';
import { NavegacaoDeBaixo, NavegacaoLateral } from '@/componentes/navegacao';
import { Etiqueta } from '@/componentes/ui/basicos';
import { ambiente } from '@/servidor/ambiente';
import { marca } from '@/servidor/contexto';
import { exigirLogin } from '@/servidor/sessao';

export default async function EstruturaDoPainel({ children }: { children: ReactNode }) {
  const u = await exigirLogin();
  const [m, jar] = await Promise.all([marca(), cookies()]);
  const demo = ambiente().MODO_DEMONSTRACAO;
  const conta = { nome: u.nome, email: u.email, perfil: u.perfil, temaInicial: jar.get('tema')?.value ?? 'sistema', demo };
  const quem = { perfil: u.perfil, atende: !!u.medicoId };
  return (
    <div className="grid min-h-dvh md:grid-cols-[4.25rem_minmax(0,1fr)] xl:grid-cols-[15rem_minmax(0,1fr)]">
      <AoVivo />
      <a href="#conteudo" className="fixed top-2 left-2 z-50 -translate-y-20 rounded-p bg-acao px-4 py-2 text-acao-sobre focus:translate-y-0">Ir para o conteúdo</a>
      <aside className="sticky top-0 flex h-dvh flex-col gap-6 border-r border-linha px-3 py-4 max-md:hidden">
        <Marca nome={m.nome} temLogo={m.temLogo} className="px-1.5 pt-1 max-xl:justify-center" soSimbolo="max-xl:hidden" />
        <NavegacaoLateral {...quem} />
        <div className="mt-auto grid gap-3">
          {demo && <Etiqueta tom="alerta" className="justify-self-start max-xl:hidden">Demonstração</Etiqueta>}
          <Conta {...conta} />
        </div>
      </aside>
      <div className="flex min-w-0 flex-col max-md:pb-[calc(3.75rem+env(safe-area-inset-bottom))]">
        <div className="flex items-center justify-between gap-3 px-4 pt-3 md:hidden">
          <Marca nome={m.nome} temLogo={m.temLogo} className="min-w-0" />
          <div className="flex items-center gap-1.5">
            {demo && <Etiqueta tom="alerta">Demonstração</Etiqueta>}
            <Conta {...conta} compacta />
          </div>
        </div>
        <main id="conteudo" tabIndex={-1} className="flex min-w-0 flex-1 flex-col outline-none">{children}</main>
      </div>
      <NavegacaoDeBaixo {...quem} />
    </div>
  );
}
