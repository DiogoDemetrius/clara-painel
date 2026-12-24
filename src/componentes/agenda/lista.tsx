'use client';

import { CalendarCheck2, ChevronLeft, ChevronRight } from 'lucide-react';
import {
  type Agenda, agruparBloqueios, type BloqueioAgrupado, type Consulta, dataDe, diaCurto, diaPorExtenso, estadoDaConsulta, horaDe, naClinica, nomeDoPaciente, paraHora, recorteNoDia,
  semanaDe, somarDias, TEXTO_DO_ESTADO,
} from '@/dominio/agenda';
import { type Clinica, type Medico, nomeDoMedico } from '@/dominio/clinica';
import { cn } from '../cn';
import { EstadoVazio } from '../ui/basicos';
import { Botao } from '../ui/botao';
import { coresDe, ICONES, Ponto } from './estado';

type Item = { em: number; consulta: Consulta } | { em: number; bloqueio: BloqueioAgrupado; ate: number };
type Props = { clinica: Clinica; medicos: Medico[]; agenda: Agenda; data: string; agora: number; aoAbrirConsulta: (id: string) => void; aoAbrirBloqueio: (id: string) => void };

/** Semana em uma linha, para trocar de dia com o polegar. */
export function FaixaDeDias({ data, hoje, aoIr }: { data: string; hoje: string; aoIr: (d: string) => void }) {
  return (
    <div className="flex items-center gap-0.5">
      <Botao tipo="discreto" aria-label="Semana anterior" className="w-7 px-0" onClick={() => aoIr(somarDias(data, -7))}><ChevronLeft aria-hidden /></Botao>
      <div className="grid flex-1 grid-cols-7 gap-0.5">
        {semanaDe(data).map((d) => (
          <button
            key={d}
            type="button"
            aria-label={diaPorExtenso(d)}
            aria-current={d === data ? 'date' : undefined}
            onClick={() => aoIr(d)}
            className={cn('grid justify-items-center rounded-m py-1.5 text-legenda transition-colors', d === data ? 'bg-acao text-acao-sobre' : d === hoje ? 'text-acao' : 'text-suave')}
          >
            {diaCurto(d)}
            <span className={cn('text-base font-semibold', d !== data && d !== hoje && 'text-tinta')}>{Number(d.slice(8))}</span>
          </button>
        ))}
      </div>
      <Botao tipo="discreto" aria-label="Próxima semana" className="w-7 px-0" onClick={() => aoIr(somarDias(data, 7))}><ChevronRight aria-hidden /></Botao>
    </div>
  );
}

/** O dia em ordem de horário, com todos os médicos juntos. */
export function Lista({ clinica, medicos, agenda, data, agora, aoAbrirConsulta, aoAbrirBloqueio }: Props) {
  const ids = new Set(medicos.map((m) => m.id));
  const nome = (id: string) => { const m = clinica.medicos.find((x) => x.id === id); return m ? nomeDoMedico(m) : ''; };
  const consultas: Item[] = agenda.consultas.filter((c) => ids.has(c.medico_id) && dataDe(c.inicio) === data).map((c) => ({ em: Date.parse(c.inicio), consulta: c }));
  const bloqueios: Item[] = agruparBloqueios(agenda.bloqueios.filter((b) => ids.has(b.medico_id))).filter((b) => recorteNoDia(b, data)).map((b) => ({ em: Date.parse(b.inicio), ate: Date.parse(b.fim), bloqueio: b }));
  const itens = [...consultas, ...bloqueios].sort((a, b) => a.em - b.em);
  const relogio = naClinica(agora, clinica.fuso);
  const proximo = itens.findIndex((i) => i.em > agora);

  if (!itens.length) return <EstadoVazio icone={CalendarCheck2} titulo="Dia livre">Nenhuma consulta marcada em {diaPorExtenso(data)}.</EstadoVazio>;
  const marcador = <li key="agora" aria-hidden className="flex items-center gap-2 text-legenda font-semibold text-agora">Agora, {paraHora(relogio.minutos)}<span className="flex-1 border-t-2 border-agora" /></li>;
  return (
    <ul className="px-4 pb-6">
      {itens.map((i, n) => {
        const agoraAqui = relogio.data === data && n === proximo && marcador;
        if ('bloqueio' in i) {
          const b = i.bloqueio;
          return [agoraAqui, (
            <li key={b.id} className="border-b border-linha py-2">
              <button type="button" onClick={() => aoAbrirBloqueio(b.id)} className="textura flex min-h-11 w-full items-center gap-3 rounded-m border border-linha bg-superficie px-3 py-2 text-left text-suave">
                <span className="rounded-p bg-superficie px-1.5">{b.dia_inteiro ? 'Dia inteiro' : `${horaDe(b.inicio)} – ${horaDe(b.fim)}`}</span>
                <span className="min-w-0 truncate rounded-p bg-superficie px-1.5">{b.titulo || 'Bloqueado'}, {b.da_clinica ? 'clínica toda' : nome(b.medico_id)}</span>
              </button>
            </li>
          )];
        }
        const c = i.consulta;
        const estado = estadoDaConsulta(c, agora);
        const Icone = ICONES[estado];
        const passada = Date.parse(c.fim) <= agora;
        return [agoraAqui, (
          <li key={c.google_event_id} className="border-b border-linha">
            <button type="button" onClick={() => aoAbrirConsulta(c.google_event_id)} style={coresDe(clinica.medicos, c.medico_id)} className="flex min-h-16 w-full items-center gap-3 rounded-p text-left">
              <span className={cn('w-11 shrink-0 font-semibold', passada && 'text-suave')}>{horaDe(c.inicio)}</span>
              <Ponto />
              <span className="min-w-0 flex-1">
                <span className={cn('block truncate font-medium', passada && 'text-suave')}>{nomeDoPaciente(c.paciente)}</span>
                <span className="block truncate text-legenda text-suave">{nome(c.medico_id)}</span>
              </span>
              <Icone role="img" aria-label={TEXTO_DO_ESTADO[estado]} className={cn('size-4.5 shrink-0', estado === 'faltou' ? 'text-perigo' : estado === 'confirmada' || estado === 'compareceu' ? 'text-acao' : 'text-suave')} />
            </button>
          </li>
        )];
      })}
      {relogio.data === data && proximo === -1 && marcador}
    </ul>
  );
}
