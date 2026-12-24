import { type ClassValue, clsx } from 'clsx';
import { extendTailwindMerge } from 'tailwind-merge';

// Os tamanhos de texto do painel têm nome próprio: sem isto, seriam confundidos com cor.
const juntar = extendTailwindMerge({
  extend: { classGroups: { 'font-size': [{ text: ['legenda', 'corpo', 'secao', 'titulo', 'destaque'] }] } },
});
export const cn = (...c: ClassValue[]) => juntar(clsx(c));
