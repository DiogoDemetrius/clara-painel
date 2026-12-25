import { type ClassValue, clsx } from 'clsx';
import { extendTailwindMerge } from 'tailwind-merge';

// Os tamanhos de texto e os cantos do painel têm nome próprio: sem isto, seriam confundidos com cor ou não seriam trocados.
const juntar = extendTailwindMerge({
  extend: { theme: { radius: ['mini', 'p', 'm', 'g', 'gg', 'caixa'] }, classGroups: { 'font-size': [{ text: ['legenda', 'corpo', 'secao', 'titulo', 'destaque'] }] } },
});
export const cn = (...c: ClassValue[]) => juntar(clsx(c));
