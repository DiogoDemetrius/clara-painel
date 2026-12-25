'use client';

import { X } from 'lucide-react';
import { Dialog } from 'radix-ui';
import type { ReactNode } from 'react';
import { Botao } from './botao';

type Props = { aberto: boolean; aoFechar: () => void; titulo: string; subtitulo?: ReactNode; children: ReactNode; rodape?: ReactNode; /** Um clique fora não joga fora um formulário longo. */ manterAberto?: boolean };

/** Painel lateral no computador; folha que sobe de baixo no celular. */
export function Painel({ aberto, aoFechar, titulo, subtitulo, children, rodape, manterAberto }: Props) {
  return (
    <Dialog.Root open={aberto} onOpenChange={(a) => !a && aoFechar()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 animate-surgir bg-veu" />
        <Dialog.Content
          aria-describedby={undefined}
          onInteractOutside={(e) => manterAberto && e.preventDefault()}
          className="fixed z-40 flex flex-col overflow-hidden border border-linha bg-superficie shadow-alta max-md:inset-x-0 max-md:bottom-0 max-md:max-h-[92dvh] max-md:animate-subir max-md:rounded-t-gg md:inset-y-3 md:right-3 md:w-[25rem] md:animate-deslizar md:rounded-gg"
        >
          <header className="flex items-start gap-3 px-6 pt-5 pb-4">
            <div className="min-w-0 flex-1">
              <Dialog.Title className="text-titulo font-semibold text-pretty">{titulo}</Dialog.Title>
              {subtitulo && <div className="mt-0.5 text-suave">{subtitulo}</div>}
            </div>
            <Dialog.Close asChild><Botao tipo="discreto" tamanho="icone" aria-label="Fechar" className="-mt-1 -mr-2"><X aria-hidden /></Botao></Dialog.Close>
          </header>
          <div className="relative min-h-0 flex-1 overflow-y-auto px-6 pb-6">{children}</div>
          {rodape && <footer className="border-t border-linha px-6 py-4 max-md:pb-[max(1rem,env(safe-area-inset-bottom))]">{rodape}</footer>}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
