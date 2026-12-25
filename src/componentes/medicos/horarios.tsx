'use client';

import { type Dia, DIAS, type Expediente } from '@/dominio/clinica';
import { NOME_DO_DIA, repetirHorario, type Semana } from '@/dominio/medicos';
import { cn } from '../cn';
import { Botao } from '../ui/botao';

const COMECO: Expediente = { inicio: '08:00', fim: '18:00', almoco: { inicio: '12:00', fim: '13:00' } };
const hora = 'h-9 min-w-0 flex-1 rounded-p border border-linha-forte bg-superficie px-2 text-corpo text-tinta max-md:h-11 max-md:text-base';

function Periodo({ rotulo, valor, aoMudar }: { rotulo: string; valor: { inicio: string; fim: string }; aoMudar: (v: { inicio: string; fim: string }) => void }) {
  return (
    <span className="flex min-w-0 flex-1 items-center gap-2">
      <input type="time" required aria-label={`${rotulo}, começa às`} value={valor.inicio} onChange={(e) => aoMudar({ ...valor, inicio: e.target.value })} className={hora} />
      <span aria-hidden className="text-legenda text-suave">às</span>
      <input type="time" required aria-label={`${rotulo}, termina às`} value={valor.fim} onChange={(e) => aoMudar({ ...valor, fim: e.target.value })} className={hora} />
    </span>
  );
}

/** Um dia por linha; o almoço aparece só nos dias ligados. */
export function HorariosDaSemana({ valor, padrao, aoMudar }: { valor: Semana; padrao: Semana; aoMudar: (s: Semana) => void }) {
  const mudar = (d: Dia, e: Expediente | null) => aoMudar({ ...valor, [d]: e });
  const ligados = DIAS.filter((d) => valor[d]);
  /** Dia recém-ligado começa como a clínica nesse dia, ou como o último dia já preenchido. */
  const sugestao = (d: Dia) => structuredClone(padrao[d] ?? valor[ligados.at(-1) ?? 'seg'] ?? COMECO);
  const primeiro = ligados[0];
  return (
    <div className="rounded-m border border-linha">
      {DIAS.map((d) => {
        const e = valor[d];
        const nome = NOME_DO_DIA[d];
        return (
          <div key={d} role="group" aria-label={nome} className="grid gap-2 border-linha px-3 py-2 not-first:border-t">
            <div className="flex min-h-9 items-center gap-2 max-md:min-h-11">
              <label className={cn('flex w-21 shrink-0 items-center gap-2 self-stretch', !e && 'text-suave')}>
                <input type="checkbox" checked={!!e} onChange={(x) => mudar(d, x.target.checked ? sugestao(d) : null)} className="size-4 accent-acao" />{nome}
              </label>
              {e ? <Periodo rotulo={nome} valor={e} aoMudar={(p) => mudar(d, { ...e, ...p })} /> : <span className="text-legenda text-suave">Não atende</span>}
            </div>
            {e && (
              <div className="flex min-h-9 items-center gap-2 max-md:min-h-11">
                <label className="flex w-21 shrink-0 items-center gap-2 self-stretch text-legenda text-suave">
                  <input type="checkbox" checked={!!e.almoco} onChange={(x) => mudar(d, { ...e, almoco: x.target.checked ? { ...COMECO.almoco! } : null })} className="size-4 accent-acao" />Almoço
                </label>
                {e.almoco ? <Periodo rotulo={`Almoço de ${nome.toLowerCase()}`} valor={e.almoco} aoMudar={(p) => mudar(d, { ...e, almoco: p })} /> : <span className="text-legenda text-suave">Sem pausa</span>}
              </div>
            )}
            {d === primeiro && ligados.length > 1 && <Botao tipo="discreto" className="-mx-2 justify-self-start px-2" onClick={() => aoMudar(repetirHorario(valor, d))}>Repetir nos outros dias</Botao>}
          </div>
        );
      })}
    </div>
  );
}
