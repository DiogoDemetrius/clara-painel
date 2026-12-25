import { cn } from '../cn';
import { Esqueleto } from '../ui/basicos';

export function EsqueletoDosItens() {
  return (
    <div role="status" aria-label="Carregando conversas" className="px-4">
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <div key={i} className="flex h-17 items-center gap-3 border-b border-linha">
          <Esqueleto className="size-9 rounded-full" />
          <div className="grid flex-1 gap-2"><Esqueleto className="h-3.5 w-32" /><Esqueleto className="h-3 w-40" /></div>
        </div>
      ))}
    </div>
  );
}
export function EsqueletoDaLista() {
  return (
    <>
      <div className="grid gap-3 px-4 pt-4 pb-3 md:pt-5"><Esqueleto className="h-7 w-32" /><Esqueleto className="h-11 md:h-9" /><Esqueleto className="h-11 w-36 md:h-9" /></div>
      <EsqueletoDosItens />
    </>
  );
}
export function EsqueletoDaConversa() {
  return (
    <div role="status" aria-label="Carregando conversa" className="flex flex-1 flex-col">
      <div className="flex items-center gap-3 border-b border-linha px-4 py-3.5 md:px-6"><div className="grid flex-1 gap-2"><Esqueleto className="h-5 w-40" /><Esqueleto className="h-3.5 w-28" /></div><Esqueleto className="h-9 w-32" /></div>
      <div className="grid gap-4 px-4 py-6 md:px-6">
        {['w-3/5', 'w-2/3 ml-auto', 'w-2/5', 'w-1/2 ml-auto'].map((c) => <Esqueleto key={c} className={cn('h-14 max-w-md rounded-g', c)} />)}
      </div>
    </div>
  );
}
