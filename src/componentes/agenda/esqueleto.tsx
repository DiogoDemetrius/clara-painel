import { Esqueleto } from '../ui/basicos';

const ALTURAS = [[0, 1], [1.4, 1], [3, 1.6], [5.4, 1], [7, 1], [8.6, 1.6]];
export function EsqueletoDaGrade() {
  return (
    <div role="status" aria-label="Carregando a agenda" className="min-h-0 flex-1 overflow-hidden border-t border-linha bg-superficie">
      <div className="grid h-full grid-cols-4 pl-14 max-md:hidden">
        {[0, 1, 2, 3].map((c) => (
          <div key={c} className="border-l border-linha">
            <div className="grid gap-1.5 border-b border-linha px-3 py-3"><Esqueleto className="h-4 w-32" /><Esqueleto className="h-3 w-20" /></div>
            <div className="relative">{ALTURAS.map(([t, h], i) => <Esqueleto key={i} className="absolute inset-x-1" style={{ top: `${(t! + (c % 2) * 0.7) * 3.4 + 0.3}rem`, height: `${h! * 2.6}rem` }} />)}</div>
          </div>
        ))}
      </div>
      <div className="grid gap-5 p-4 md:hidden">{Array.from({ length: 8 }, (_, i) => <div key={i} className="flex items-center gap-3"><Esqueleto className="h-4 w-11" /><div className="grid flex-1 gap-1.5"><Esqueleto className="h-4 w-40" /><Esqueleto className="h-3 w-28" /></div></div>)}</div>
    </div>
  );
}
