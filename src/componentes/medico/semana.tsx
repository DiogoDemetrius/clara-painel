import { ChevronDown, ChevronLeft, ChevronRight, Lock } from 'lucide-react';
import Link from 'next/link';
import { type Agenda, dataDe, diaCurto, diasDaSemanaVisiveis, estadoDaConsulta, expedienteNoDia, faixaVisivel, horaDe, minutosDe, nomeDoPaciente, paraMinutos, recorteNoDia, somarDias, tituloDoPeriodo } from '@/dominio/agenda';
import type { Medico } from '@/dominio/clinica';
import { EstadoDaConsulta } from '../agenda/estado';
import { cn } from '../cn';
import { Reler } from '../tempo';
import { Botao } from '../ui/botao';
import { Cabecalho } from '../ui/basicos';
import { LinkDaConsulta } from './link';

const contar = (n: number) => (n === 1 ? '1 consulta' : `${n} consultas`);

/** Cada dia numa faixa, para ver de relance onde está cheio, livre ou bloqueado. */
export function Semana({ medico, agenda, data, hoje, agora }: { medico: Medico; agenda: Pick<Agenda, 'consultas' | 'bloqueios'>; data: string; hoje: string; agora: number }) {
  const dias = diasDaSemanaVisiveis(data, [medico], agenda);
  const faixa = faixaVisivel(dias.map((d) => ({ medico, data: d })), agenda);
  const lugar = (de: number, ate: number) => {
    const [a, b] = [Math.max(de, faixa.de), Math.min(ate, faixa.ate)].map((m) => ((m - faixa.de) / (faixa.ate - faixa.de)) * 100) as [number, number];
    return b > a ? { left: `${a}%`, width: `${b - a}%` } : undefined;
  };
  const horas = [faixa.de, Math.round((faixa.de + faixa.ate) / 120) * 60, faixa.ate];
  return (
    <div className="w-full max-w-4xl px-4 pb-10 md:px-6 xl:px-8">
      <Reler avisos={['agenda']} />
      <Cabecalho titulo="Minha semana">
        <div className="flex items-center gap-1">
          <Botao asChild tipo="discreto" tamanho="icone"><Link href={`/minha-semana?data=${somarDias(data, -7)}`} aria-label="Semana anterior"><ChevronLeft aria-hidden /></Link></Botao>
          {!dias.includes(hoje) && <Botao asChild><Link href="/minha-semana">Hoje</Link></Botao>}
          <Botao asChild tipo="discreto" tamanho="icone"><Link href={`/minha-semana?data=${somarDias(data, 7)}`} aria-label="Próxima semana"><ChevronRight aria-hidden /></Link></Botao>
        </div>
        <p className="-mt-3 w-full text-suave">{tituloDoPeriodo('semana', data)}, {contar(agenda.consultas.length)}</p>
      </Cabecalho>
      <div aria-hidden className="relative mb-1 h-5 text-legenda text-suave">
        {horas.map((h, i) => <span key={h} style={{ left: lugar(h - 0.01, h + 0.01)?.left ?? '100%' }} className={cn('absolute', i === 1 && '-translate-x-1/2', i === 2 && 'right-0 left-auto!')}>{h / 60}h</span>)}
      </div>
      <ul>
        {dias.map((d) => {
          const consultas = agenda.consultas.filter((c) => dataDe(c.inicio) === d);
          const bloqueios = agenda.bloqueios.flatMap((b) => { const r = recorteNoDia(b, d); return r ? [{ ...b, ...r }] : []; }).toSorted((a, b) => a.de - b.de);
          const almoco = expedienteNoDia(medico, d)?.almoco;
          const primeiro = bloqueios[0];
          return (
            <li key={d} className="border-b border-linha">
              <details className="group">
                <summary className="-mx-2 cursor-pointer list-none rounded-m px-2 py-3.5 transition-colors hover:bg-rebaixo [&::-webkit-details-marker]:hidden">
                  <span className="mb-2 flex items-baseline justify-between gap-3">
                    <span className={cn('shrink-0 text-secao font-semibold first-letter:uppercase', d === hoje && 'text-acao')}>{d === hoje ? 'Hoje' : diaCurto(d)}, {Number(d.slice(8))}</span>
                    <span className="flex min-w-0 items-center gap-1.5 text-suave">
                      <span className="truncate">{contar(consultas.length)}{primeiro && `, ${primeiro.titulo || 'bloqueio'}${primeiro.dia_inteiro ? '' : ` às ${horaDe(primeiro.inicio)}`}`}</span>
                      <ChevronDown className="size-4 shrink-0 transition-transform group-open:rotate-180" aria-hidden />
                    </span>
                  </span>
                  <span aria-hidden className="relative block h-7 overflow-hidden rounded-p border border-linha bg-superficie md:h-9">
                    {almoco && <span style={lugar(paraMinutos(almoco.inicio), paraMinutos(almoco.fim))} className="absolute inset-y-0 bg-rebaixo" />}
                    {bloqueios.map((b) => <span key={b.id} style={lugar(b.de, b.ate)} className="textura-de-alerta absolute inset-y-0" />)}
                    {consultas.map((c) => <span key={c.google_event_id} style={lugar(minutosDe(c.inicio), minutosDe(c.fim))} className="absolute inset-y-0.5 rounded-mini bg-acao" />)}
                  </span>
                </summary>
                <ul className="pb-3">
                  {!consultas.length && !bloqueios.length && <li className="py-2 text-suave">Dia livre.</li>}
                  {[...consultas.map((c) => ({ de: minutosDe(c.inicio), c, b: undefined })), ...bloqueios.map((b) => ({ de: b.de, b, c: undefined }))].toSorted((x, y) => x.de - y.de).map(({ c, b }) => c ? (
                    <li key={c.google_event_id} className="relative flex min-h-11 items-center gap-3.5 border-t border-linha py-2">
                      <span className="w-11 font-semibold">{horaDe(c.inicio)}</span>
                      <LinkDaConsulta id={c.google_event_id} dia={d} className="min-w-0 flex-1 truncate font-medium">{nomeDoPaciente(c.paciente)}</LinkDaConsulta>
                      <EstadoDaConsulta curto estado={estadoDaConsulta(c, agora)} className="text-legenda" />
                    </li>
                  ) : (
                    <li key={b.id} className="flex min-h-11 items-center gap-3.5 border-t border-linha py-2 text-suave">
                      <span className="w-11">{b.dia_inteiro ? 'Dia' : horaDe(b.inicio)}</span>
                      <span className="min-w-0 flex-1 truncate">{b.titulo || 'Bloqueado'}</span>
                      <span className="flex items-center gap-1.5 text-legenda"><Lock className="size-4" aria-hidden />Bloqueado</span>
                    </li>
                  ))}
                </ul>
              </details>
            </li>
          );
        })}
      </ul>
      <p aria-hidden className="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-suave">
        {[['Consulta', 'bg-acao'], ['Livre', 'border border-linha-forte bg-superficie'], ['Bloqueado', 'textura-de-alerta border border-linha'], ['Almoço', 'border border-linha bg-rebaixo']].map(([t, c]) => <span key={t} className="flex items-center gap-2"><span className={cn('size-3.5 rounded-mini', c)} />{t}</span>)}
      </p>
    </div>
  );
}
