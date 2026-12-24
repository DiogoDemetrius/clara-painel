import { Esqueleto } from '@/componentes/ui/basicos';

export default function Carregando() {
  return (
    <div role="status" aria-label="Carregando" className="px-4 md:px-6">
      <Esqueleto className="mt-4 mb-5 h-7 w-56 md:mt-6" />
      <div className="overflow-hidden rounded-g border border-linha bg-superficie">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="grid gap-2 border-linha px-5 py-4 not-first:border-t">
            <Esqueleto className="h-4 w-44" />
            <Esqueleto className="h-3.5 w-28" />
          </div>
        ))}
      </div>
    </div>
  );
}
