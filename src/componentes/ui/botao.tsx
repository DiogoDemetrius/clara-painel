import { cva, type VariantProps } from 'class-variance-authority';
import { LoaderCircle } from 'lucide-react';
import { Slot } from 'radix-ui';
import type { ComponentProps } from 'react';
import { cn } from '../cn';

const estilos = cva(
  'inline-flex shrink-0 items-center justify-center gap-2 rounded-p font-medium whitespace-nowrap transition-colors disabled:opacity-55 aria-disabled:opacity-55 [&_svg]:size-4 [&_svg]:shrink-0',
  {
    variants: {
      tipo: {
        principal: 'bg-acao text-acao-sobre hover:bg-acao-viva',
        neutro: 'border border-linha bg-superficie hover:bg-rebaixo',
        discreto: 'text-suave hover:bg-rebaixo hover:text-tinta',
        perigo: 'bg-perigo text-superficie hover:opacity-90',
      },
      tamanho: {
        normal: 'h-9 px-3.5 text-corpo max-md:h-11',
        grande: 'h-11 px-4 text-secao',
        icone: 'size-9 max-md:size-11',
      },
    },
    defaultVariants: { tipo: 'neutro', tamanho: 'normal' },
  },
);

type Props = ComponentProps<'button'> & VariantProps<typeof estilos> & { asChild?: boolean; ocupado?: boolean };

/** Ocupado, o botão ignora cliques mas não fica `disabled`: isso tiraria dele o foco do teclado. */
export function Botao({ className, tipo, tamanho, asChild, ocupado, onClick, children, ...p }: Props) {
  const classe = cn(estilos({ tipo, tamanho }), className);
  if (asChild) return <Slot.Root className={classe} onClick={onClick} {...p}>{children}</Slot.Root>;
  return (
    <button type="button" className={classe} aria-disabled={ocupado || undefined} aria-busy={ocupado || undefined} {...p} onClick={ocupado ? (e) => e.preventDefault() : onClick}>
      {ocupado && <LoaderCircle className="animate-spin" aria-hidden />}
      {children}
    </button>
  );
}
