'use client';

import { BellRing, Paperclip, Smartphone } from 'lucide-react';
import { Fragment, useEffect, useLayoutEffect, useRef } from 'react';
import { horaDe, nomeDoDia } from '@/dominio/agenda';
import { comNegrito, ehLembrete, MAX_TURNOS, partesDaMensagem, type Turno, turnosPorDia } from '@/dominio/conversas';
import { cn } from '../cn';

const balao = 'w-fit max-w-[85%] rounded-g px-3.5 py-2.5 wrap-anywhere whitespace-pre-wrap md:max-w-[34rem]';

/** Paciente à esquerda, Clara à direita, como no celular da clínica. */
export function Mensagens({ turnos, hoje }: { turnos: Turno[]; hoje: string }) {
  const fim = useRef<HTMLDivElement>(null);
  const noFim = useRef(true);
  const ultima = turnos.at(-1)?.em;
  // Abre na última mensagem e acompanha as novas, a não ser que a pessoa esteja lendo mais acima.
  useLayoutEffect(() => { if (noFim.current) fim.current?.scrollIntoView({ block: 'end' }); }, [ultima]);
  useEffect(() => {
    const o = new IntersectionObserver(([e]) => { noFim.current = e!.isIntersecting; }, { rootMargin: '0px 0px 120px' });
    o.observe(fim.current!);
    return () => o.disconnect();
  }, []);
  return (
    <div role="region" aria-label="Mensagens" tabIndex={0} className="relative min-h-0 flex-1 px-4 -outline-offset-2! md:overflow-y-auto md:px-6">
      {turnos.length >= MAX_TURNOS && <p className="pt-5 text-center text-legenda text-suave">Mostrando as {MAX_TURNOS} trocas mais recentes.</p>}
      {turnosPorDia(turnos).map((d) => (
        <section key={d.data} aria-label={nomeDoDia(d.data, hoje)}>
          <h2 className="pt-6 pb-3 text-center text-legenda font-medium text-suave first-letter:uppercase">{nomeDoDia(d.data, hoje)}</h2>
          <ol className="grid gap-5">
            {d.turnos.map((t, i) => (
              <li key={`${t.em}-${i}`} className="grid grid-cols-1 gap-1.5">
                {ehLembrete(t) ? (
                  <p className="flex items-center gap-1.5 justify-self-end text-legenda text-suave"><BellRing className="size-3.5" aria-hidden />Lembrete automático</p>
                ) : t.paciente.trim() && (
                  <div className={cn(balao, 'rounded-bl-[4px] border border-linha bg-superficie')}>
                    <span className="sr-only">Paciente: </span>
                    {partesDaMensagem(t.paciente).map((p, n) => p.tipo === 'anexo'
                      ? <span key={n} className="flex items-center gap-1.5 text-suave"><Paperclip className="size-3.5 shrink-0" aria-hidden />{p.texto}</span>
                      : <span key={n} className="block">{p.texto}</span>)}
                  </div>
                )}
                {t.clara.trim() ? (
                  <div className={cn(balao, 'justify-self-end rounded-br-[4px] bg-acao-suave')}>
                    <span className="sr-only">Clara: </span>
                    {comNegrito(t.clara.trim()).map((x, n) => (n % 2 ? <strong key={n} className="font-semibold">{x}</strong> : <Fragment key={n}>{x}</Fragment>))}
                  </div>
                ) : (
                  <p className="flex items-center gap-1.5 justify-self-end text-legenda text-suave"><Smartphone className="size-3.5 shrink-0" aria-hidden />Equipe atendendo pelo celular</p>
                )}
                <time dateTime={t.em} className="justify-self-end text-legenda text-suave">{horaDe(t.em)}</time>
              </li>
            ))}
          </ol>
        </section>
      ))}
      <div ref={fim} className="h-6 scroll-mb-32 md:scroll-mb-0" />
    </div>
  );
}
