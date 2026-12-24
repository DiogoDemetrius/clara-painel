import { iniciais } from '@/dominio/clinica';
import { cn } from './cn';

/** Logo da clínica; sem logo, as iniciais sobre a cor da marca. */
export function Marca({ nome, temLogo, className, soSimbolo }: { nome: string; temLogo: boolean; className?: string; soSimbolo?: string }) {
  return (
    <div className={cn('flex items-center gap-2.5', className)}>
      {temLogo ? (
        // eslint-disable-next-line @next/next/no-img-element -- arquivo local, já no tamanho certo
        <img src="/marca/logo" alt="" className="h-8 max-w-28 object-contain" />
      ) : (
        <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-m bg-acao text-corpo font-semibold text-acao-sobre">{iniciais(nome)}</span>
      )}
      <span className={cn('truncate font-semibold', soSimbolo)}>{nome}</span>
    </div>
  );
}
