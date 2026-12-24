'use client';

import { useCallback, useEffect, useState } from 'react';
import { horariosLivres } from '@/app/(painel)/agenda/acoes';
import { diaPorExtenso, horaDe, type HorariosLivres, limitesParaMarcar, naClinica, podeMarcarEm } from '@/dominio/agenda';
import type { Clinica, Medico } from '@/dominio/clinica';
import { type Resultado, SEM_CONEXAO } from '@/dominio/resultado';
import { cn } from '../cn';
import { Esqueleto, Recado } from '../ui/basicos';
import { Botao } from '../ui/botao';
import { Calendario } from '../ui/calendario';

/** Horários livres de um dia. `recarregar` busca de novo, por exemplo depois de um 409. */
export function useHorarios(medicoId: string, data: string) {
  const [versao, setVersao] = useState(0);
  const [lido, setLido] = useState<{ chave: string; r: Resultado<{ dias: HorariosLivres[] }> }>();
  const chave = `${medicoId}|${data}|${versao}`;
  useEffect(() => {
    let vale = true;
    horariosLivres(medicoId, [data]).catch(() => SEM_CONEXAO).then((r) => { if (vale) setLido({ chave, r }); });
    return () => { vale = false; };
  }, [chave, medicoId, data]);
  const r = lido?.chave === chave ? lido.r : undefined;
  const dia = r?.ok ? r.dias[0] : undefined;
  return {
    carregando: !r,
    horarios: dia?.horarios ?? [],
    motivo: dia?.motivo,
    erro: r && !r.ok ? r.erro : undefined,
    recarregar: useCallback(() => setVersao((v) => v + 1), []),
  };
}

/** A primeira data em que o médico atende, a partir da pedida. */
export function primeiraData(medico: Medico, clinica: Clinica, agora: number, pedida?: string) {
  const l = limitesParaMarcar(clinica, agora);
  if (pedida && podeMarcarEm(medico, pedida, l)) return pedida;
  const inicio = pedida && pedida > l.de && pedida <= l.ate ? pedida : l.de;
  const d = new Date(`${inicio}T00:00:00Z`);
  for (let i = 0; i < 14; i++, d.setUTCDate(d.getUTCDate() + 1)) {
    const data = d.toISOString().slice(0, 10);
    if (podeMarcarEm(medico, data, l)) return data;
  }
  return l.de;
}

type Props = {
  clinica: Clinica;
  medico: Medico;
  agora: number;
  data: string;
  aoMudarData: (d: string) => void;
  livres: ReturnType<typeof useHorarios>;
  escolhido?: string;
  aoEscolher: (inicio: string) => void;
};

export function EscolherHorario({ clinica, medico, agora, data, aoMudarData, livres, escolhido, aoEscolher }: Props) {
  const limites = limitesParaMarcar(clinica, agora);
  return (
    <div className="grid gap-4">
      <Calendario valor={data} hoje={naClinica(agora, clinica.fuso).data} aoEscolher={aoMudarData} permitida={(d) => podeMarcarEm(medico, d, limites)} />
      <fieldset aria-busy={livres.carregando}>
        <legend className="mb-2 font-medium">Horários livres, {diaPorExtenso(data)}</legend>
        {livres.carregando ? (
          <div role="status" aria-label="Buscando horários" className="grid grid-cols-4 gap-2">{Array.from({ length: 8 }, (_, i) => <Esqueleto key={i} className="h-9 max-md:h-11" />)}</div>
        ) : livres.erro ? (
          <div className="grid justify-items-start gap-3"><Recado>{livres.erro}</Recado><Botao onClick={livres.recarregar}>Tentar de novo</Botao></div>
        ) : livres.horarios.length ? (
          <div className="grid grid-cols-4 gap-2">
            {livres.horarios.map((h) => (
              <button
                key={h.inicio}
                type="button"
                aria-pressed={h.inicio === escolhido}
                onClick={() => aoEscolher(h.inicio)}
                className={cn('h-9 rounded-p border font-medium transition-colors max-md:h-11', h.inicio === escolhido ? 'border-acao bg-acao text-acao-sobre' : 'border-linha bg-superficie hover:border-acao hover:text-acao')}
              >
                {horaDe(h.inicio)}
              </button>
            ))}
          </div>
        ) : (
          <p className="rounded-m bg-rebaixo px-3.5 py-3 text-suave">{livres.motivo ?? 'Sem horários livres nesse dia.'} Tente outra data.</p>
        )}
      </fieldset>
    </div>
  );
}
