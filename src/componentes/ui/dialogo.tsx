'use client';

import { X } from 'lucide-react';
import { Dialog } from 'radix-ui';
import type { ReactNode } from 'react';
import { Botao } from './botao';

type Props = { aberto: boolean; aoMudar: (aberto: boolean) => void; titulo: string; descricao?: ReactNode; children: ReactNode };

/** Centralizado no computador; folha que sobe de baixo no celular. */
export function Dialogo({ aberto, aoMudar, titulo, descricao, children }: Props) {
  return (
    <Dialog.Root open={aberto} onOpenChange={aoMudar}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 grid animate-surgir place-items-center overflow-y-auto bg-veu md:p-6 max-md:items-end">
          <Dialog.Content
            {...(descricao ? {} : { 'aria-describedby': undefined })}
            className="relative w-full animate-subir rounded-gg border border-linha bg-superficie p-6 shadow-alta max-md:rounded-b-none max-md:pb-[max(1.5rem,env(safe-area-inset-bottom))] md:max-w-md md:animate-surgir"
          >
            <Dialog.Title className="pr-10 text-titulo font-semibold">{titulo}</Dialog.Title>
            {descricao && <Dialog.Description className="mt-1.5 text-corpo text-suave">{descricao}</Dialog.Description>}
            <Dialog.Close asChild>
              <Botao tipo="discreto" tamanho="icone" aria-label="Fechar" className="absolute top-4 right-4"><X aria-hidden /></Botao>
            </Dialog.Close>
            <div className="mt-5">{children}</div>
          </Dialog.Content>
        </Dialog.Overlay>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
