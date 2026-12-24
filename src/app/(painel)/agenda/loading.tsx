import { EsqueletoDaGrade } from '@/componentes/agenda/esqueleto';
import { Esqueleto } from '@/componentes/ui/basicos';

export default function Carregando() {
  return (
    <div className="flex flex-1 flex-col md:h-dvh md:flex-none">
      <div className="flex items-center justify-between px-4 pt-5 pb-4 md:px-6"><Esqueleto className="h-7 w-52" /><Esqueleto className="h-9 w-36" /></div>
      <div className="flex gap-2 px-4 pb-3 md:px-6">{[0, 1, 2].map((i) => <Esqueleto key={i} className="h-8 w-32 rounded-full" />)}</div>
      <EsqueletoDaGrade />
    </div>
  );
}
