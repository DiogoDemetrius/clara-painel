'use client';

import { ChevronDown, Eye, EyeOff } from 'lucide-react';
import { type ComponentProps, useId, useState } from 'react';
import { cn } from '../cn';

const estilo =
  'h-11 w-full rounded-p border border-linha-forte bg-superficie px-3 text-base text-tinta transition-colors placeholder:text-suave aria-invalid:border-perigo';

type Props = ComponentProps<'input'> & { rotulo: string; ajuda?: string; erro?: string };

export function Campo({ rotulo, ajuda, erro, className, type, ...p }: Props) {
  const id = useId();
  const [visivel, setVisivel] = useState(false);
  const senha = type === 'password';
  const nota = erro ?? ajuda;
  return (
    <div className={cn('grid grid-cols-1 content-start gap-1.5', className)}>
      <label htmlFor={id} className="text-corpo font-medium">{rotulo}</label>
      <div className="relative">
        <input
          id={id}
          type={senha && visivel ? 'text' : type}
          aria-invalid={erro ? true : undefined}
          aria-describedby={nota ? `${id}-nota` : undefined}
          className={cn(estilo, senha && 'pr-12')}
          {...p}
        />
        {senha && (
          <button
            type="button"
            onClick={() => setVisivel(!visivel)}
            aria-label={visivel ? 'Esconder senha' : 'Mostrar senha'}
            className="absolute inset-y-0 right-0 grid w-11 place-items-center rounded-p text-suave hover:text-tinta"
          >
            {visivel ? <EyeOff className="size-4.5" aria-hidden /> : <Eye className="size-4.5" aria-hidden />}
          </button>
        )}
      </div>
      {nota && <p id={`${id}-nota`} className={cn('text-legenda', erro ? 'text-perigo' : 'text-suave')}>{nota}</p>}
    </div>
  );
}

/** Escolha curta, com teclado nativo (setas). */
export function Opcoes({ rotulo, name, opcoes, inicial, aoMudar }: { rotulo: string; name: string; opcoes: { valor: string; texto: string; nota: string }[]; inicial: string; aoMudar?: (valor: string) => void }) {
  return (
    <fieldset className="grid gap-1.5">
      <legend className="mb-1.5 text-corpo font-medium">{rotulo}</legend>
      {opcoes.map((o) => (
        <label
          key={o.valor}
          className="flex cursor-pointer gap-3 rounded-m border border-linha p-3 transition-colors hover:bg-rebaixo has-checked:border-acao has-checked:bg-acao-suave has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-acao"
        >
          <input type="radio" name={name} value={o.valor} defaultChecked={o.valor === inicial} onChange={() => aoMudar?.(o.valor)} className="mt-0.5 size-4 accent-acao outline-none" />
          <span className="text-corpo">
            <span className="block font-medium">{o.texto}</span>
            <span className="text-suave">{o.nota}</span>
          </span>
        </label>
      ))}
    </fieldset>
  );
}

export function Selecao({ rotulo, className, children, ...p }: ComponentProps<'select'> & { rotulo: string }) {
  const id = useId();
  return (
    <div className={cn('grid grid-cols-1 content-start gap-1.5', className)}>
      <label htmlFor={id} className="text-corpo font-medium">{rotulo}</label>
      <div className="relative">
        <select id={id} className={cn(estilo, 'cursor-pointer appearance-none truncate pr-10')} {...p}>{children}</select>
        <ChevronDown aria-hidden className="pointer-events-none absolute top-3.5 right-3 size-4 text-suave" />
      </div>
    </div>
  );
}

export function TextoLongo({ rotulo, ajuda, className, ...p }: ComponentProps<'textarea'> & { rotulo: string; ajuda?: string }) {
  const id = useId();
  return (
    <div className={cn('grid grid-cols-1 content-start gap-1.5', className)}>
      <label htmlFor={id} className="text-corpo font-medium">{rotulo}</label>
      <textarea id={id} rows={3} aria-describedby={ajuda ? `${id}-nota` : undefined} className={cn(estilo, 'h-auto resize-y py-2.5')} {...p} />
      {ajuda && <p id={`${id}-nota`} className="text-legenda text-suave">{ajuda}</p>}
    </div>
  );
}
