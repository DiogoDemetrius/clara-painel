'use client';

import { Check } from 'lucide-react';
import { DropdownMenu as M } from 'radix-ui';
import type { ComponentProps } from 'react';
import { cn } from '../cn';

const item =
  'relative flex min-h-9 items-center gap-2.5 rounded-p px-2.5 text-corpo outline-none select-none data-highlighted:bg-rebaixo data-disabled:opacity-55 max-md:min-h-11 [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-suave';

/** Não modal: a página atrás continua acessível ao leitor de tela, e o Esc ou um clique fora fecha. */
export const Menu = (p: ComponentProps<typeof M.Root>) => <M.Root modal={false} {...p} />;
export const MenuGatilho = M.Trigger;
export const MenuGrupo = M.RadioGroup;

export function MenuConteudo({ className, ...p }: ComponentProps<typeof M.Content>) {
  return (
    <M.Portal>
      <M.Content sideOffset={6} collisionPadding={12} className={cn('z-50 min-w-56 animate-surgir rounded-g border border-linha bg-superficie p-1.5 shadow-alta', className)} {...p} />
    </M.Portal>
  );
}
export function MenuItem({ className, perigo, ...p }: ComponentProps<typeof M.Item> & { perigo?: boolean }) {
  return <M.Item className={cn(item, perigo && 'text-perigo [&_svg]:text-perigo', className)} {...p} />;
}
export function MenuOpcao({ children, ...p }: ComponentProps<typeof M.RadioItem>) {
  return (
    <M.RadioItem className={item} {...p}>
      {children}
      <M.ItemIndicator className="ml-auto"><Check aria-hidden /></M.ItemIndicator>
    </M.RadioItem>
  );
}
export const MenuRotulo = (p: ComponentProps<typeof M.Label>) => <M.Label className="px-2.5 pt-2 pb-1 text-legenda text-suave" {...p} />;
export const MenuLinha = () => <M.Separator className="my-1.5 h-px bg-linha" />;
