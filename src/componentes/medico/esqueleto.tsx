import { Esqueleto } from '../ui/basicos';

export function EsqueletoDoPreparo() {
  return (
    <div role="status" aria-label="Carregando" className="grid gap-3 px-4 pt-6 md:px-8">
      <Esqueleto className="h-7 w-48" />
      <Esqueleto className="mb-4 h-4 w-60" />
      <Esqueleto className="h-24 rounded-g" />
      <div className="mt-4 grid grid-cols-3 gap-2.5">{[0, 1, 2].map((i) => <Esqueleto key={i} className="h-36 rounded-g" />)}</div>
    </div>
  );
}
