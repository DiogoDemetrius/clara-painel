'use client';

import { ChevronLeft, ChevronRight } from 'lucide-react';
import { type KeyboardEvent, useEffect, useRef, useState } from 'react';
import { diaDaSemana, diaPorExtenso, mesEmSemanas, mesPorExtenso, somarDias } from '@/dominio/agenda';
import { cn } from '../cn';
import { Botao } from './botao';

const LETRAS = [['seg', 'S'], ['ter', 'T'], ['qua', 'Q'], ['qui', 'Q'], ['sex', 'S'], ['sáb', 'S'], ['dom', 'D']] as const;
const mudarMes = (data: string, n: number) => {
  const [a, m] = data.split('-').map(Number) as [number, number];
  return new Date(Date.UTC(a, m - 1 + n, 1)).toISOString().slice(0, 10);
};

type Props = { valor: string; hoje: string; aoEscolher: (data: string) => void; permitida?: (data: string) => boolean };

/** Mês com navegação por setas, Page Up/Down, Home e End. */
export function Calendario({ valor, hoje, aoEscolher, permitida = () => true }: Props) {
  const [cursor, setCursor] = useState(valor);
  const tabela = useRef<HTMLTableElement>(null);
  const focar = useRef(false);
  const mes = cursor.slice(0, 7);

  useEffect(() => {
    if (!focar.current) return;
    focar.current = false;
    tabela.current?.querySelector<HTMLElement>(`[data-dia="${cursor}"]`)?.focus();
  }, [cursor]);

  function teclar(e: KeyboardEvent) {
    const destino: Record<string, () => string> = {
      ArrowLeft: () => somarDias(cursor, -1),
      ArrowRight: () => somarDias(cursor, 1),
      ArrowUp: () => somarDias(cursor, -7),
      ArrowDown: () => somarDias(cursor, 7),
      Home: () => somarDias(cursor, -diaDaSemana(cursor)),
      End: () => somarDias(cursor, 6 - diaDaSemana(cursor)),
      PageUp: () => mudarMes(cursor, -1),
      PageDown: () => mudarMes(cursor, 1),
    };
    const ir = destino[e.key];
    if (!ir) return;
    e.preventDefault();
    focar.current = true;
    setCursor(ir());
  }

  return (
    <div>
      <div className="mb-1 flex items-center justify-between">
        <Botao tipo="discreto" tamanho="icone" aria-label="Mês anterior" onClick={() => setCursor(mudarMes(cursor, -1))}><ChevronLeft aria-hidden /></Botao>
        <p aria-live="polite" className="font-medium">{mesPorExtenso(mes)}</p>
        <Botao tipo="discreto" tamanho="icone" aria-label="Próximo mês" onClick={() => setCursor(mudarMes(cursor, 1))}><ChevronRight aria-hidden /></Botao>
      </div>
      <table ref={tabela} role="grid" aria-label={mesPorExtenso(mes)} onKeyDown={teclar} className="w-full table-fixed border-separate border-spacing-0.5">
        <thead>
          <tr>{LETRAS.map(([nome, letra]) => <th key={nome} scope="col" className="h-7 text-legenda font-normal text-suave"><abbr title={nome} className="no-underline">{letra}</abbr></th>)}</tr>
        </thead>
        <tbody>
          {mesEmSemanas(mes).map((semana) => (
            <tr key={semana[0]}>
              {semana.map((d) => {
                if (!d.startsWith(mes)) return <td key={d} />;
                const pode = permitida(d);
                const escolhido = d === valor;
                return (
                  <td key={d} aria-selected={escolhido} className="p-0">
                    <button
                      type="button"
                      data-dia={d}
                      tabIndex={d === cursor ? 0 : -1}
                      aria-label={`${diaPorExtenso(d)}${d === hoje ? ', hoje' : ''}`}
                      aria-disabled={!pode || undefined}
                      onClick={() => { if (pode) { setCursor(d); aoEscolher(d); } }}
                      className={cn(
                        'relative grid h-9 w-full place-items-center rounded-p transition-colors max-md:h-11',
                        escolhido ? 'bg-acao font-medium text-acao-sobre' : pode ? 'hover:bg-rebaixo' : 'cursor-not-allowed text-suave opacity-55',
                      )}
                    >
                      {Number(d.slice(8))}
                      {d === hoje && <span aria-hidden className={cn('absolute bottom-1 size-1 rounded-full', escolhido ? 'bg-acao-sobre' : 'bg-acao')} />}
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
