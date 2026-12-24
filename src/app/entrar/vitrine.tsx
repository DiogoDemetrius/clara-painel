import { Check } from 'lucide-react';
import type { CSSProperties } from 'react';
import { cn } from '@/componentes/cn';

type Bloco = [inicio: number, duracao: number, estado: 'c' | 'a' | 'b'];
/** Um dia de agenda desenhado, sem nomes: é ilustração, não dado. Unidade: meia hora. */
const COLUNAS: { cor: number; blocos: Bloco[] }[] = [
  { cor: 1, blocos: [[0, 1, 'c'], [1.5, 1, 'c'], [3, 1, 'a'], [5, 2, 'c'], [8, 1, 'c'], [9.5, 1, 'a'], [11, 1, 'c'], [13, 1, 'c'], [14.5, 1, 'c']] },
  { cor: 2, blocos: [[0, 2, 'c'], [2.5, 2, 'c'], [5.5, 1.5, 'a'], [8, 2, 'c'], [10.5, 2, 'b'], [13, 2, 'c']] },
  { cor: 3, blocos: [[1, 1, 'c'], [2.5, 1, 'a'], [4, 1, 'c'], [5.5, 1, 'c'], [8, 1, 'c'], [9.5, 1, 'c'], [11, 1, 'a'], [12.5, 1, 'c'], [14, 1, 'c']] },
  { cor: 4, blocos: [[0, 2, 'b'], [2.5, 1.5, 'c'], [4.5, 1.5, 'c'], [8, 1.5, 'a'], [10, 1.5, 'c'], [12.5, 1.5, 'c'], [14.5, 1.5, 'c']] },
];
const u = (n: number) => `calc(${n} * 2.75rem)`;

export function Vitrine() {
  return (
    <div aria-hidden className="relative h-full overflow-hidden border-l border-linha bg-superficie max-lg:hidden">
      <div className="absolute inset-y-0 left-14 w-[max(100%,56rem)]">
        {Array.from({ length: 13 }, (_, i) => (
          <div key={i} className="absolute inset-x-0 border-t border-linha" style={{ top: u(i * 2 + 1) }}>
            <span className="absolute -left-10 mt-1 text-legenda text-suave">{String(8 + i).padStart(2, '0')}h</span>
          </div>
        ))}
        <div className="absolute inset-0 grid grid-cols-4">
          {COLUNAS.map(({ cor, blocos }) => (
            <div key={cor} className="relative border-l border-linha">
              {blocos.map(([inicio, duracao, estado]) => {
                const estilo: CSSProperties = { top: `calc(${u(inicio + 1)} + 2px)`, height: `calc(${u(duracao)} - 4px)`, color: `var(--medico-${cor}-texto)` };
                if (estado === 'c') estilo.background = `var(--medico-${cor}-fundo)`;
                if (estado === 'a') estilo.borderColor = `var(--medico-${cor}-borda)`;
                if (estado === 'b') estilo.background = 'repeating-linear-gradient(135deg, transparent 0 6px, var(--linha) 6px 7px)';
                return (
                  <div key={inicio} style={estilo} className={cn('absolute inset-x-1.5 flex gap-2 rounded-p p-2.5', estado === 'a' && 'border-[1.5px] border-dashed bg-superficie', estado === 'b' && 'inset-x-0 rounded-none')}>
                    {estado === 'c' && <Check className="size-3.5 shrink-0" strokeWidth={2.4} />}
                    {estado === 'a' && <span className="size-3.5 shrink-0 rounded-full border-[1.5px] border-dashed border-current" />}
                    {estado !== 'b' && <span className="mt-1 h-1.5 rounded-full bg-current opacity-35" style={{ width: `${38 + ((inicio * 17 + cor * 11) % 34)}%` }} />}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
        <div className="absolute inset-x-0 border-t-2 border-agora" style={{ top: u(8.4) }}>
          <span className="absolute -top-1.5 -left-1.5 size-2.5 rounded-full bg-agora" />
        </div>
      </div>
      <div className="absolute inset-x-0 bottom-0 h-40 bg-linear-to-t from-superficie to-transparent" />
    </div>
  );
}
