'use client';

import { Clock, UserCheck, UserX } from 'lucide-react';
import { toast } from 'sonner';
import { registrarMinhaPresenca } from '@/app/(painel)/meu-dia/acoes';
import { horaDe, type Presenca } from '@/dominio/agenda';
import { quantoFalta } from '@/dominio/medico';
import { EstadoDaConsulta } from '../agenda/estado';
import { useAgora } from '../tempo';
import { Botao } from '../ui/botao';
import { useAcao } from '../usar-acao';

type Relogio = { inicio: string; agora: number; relogioParado: boolean };

export function QuantoFalta({ inicio, agora, relogioParado }: Relogio) {
  return <span className="inline-flex items-center gap-1.5 rounded-full bg-acao-viva px-3 py-1 font-medium whitespace-nowrap"><Clock className="size-4" aria-hidden />{quantoFalta(inicio, useAgora(agora, relogioParado))}</span>;
}

/** Um toque registra; dá para desfazer. A API só aceita depois que a consulta começa. */
export function BotoesDePresenca({ id, dia, nome, inicio, presenca, agora, relogioParado, curto }: Relogio & { id: string; dia: string; nome: string; presenca: Presenca | null; curto?: boolean }) {
  const { ocupado, executar } = useAcao();
  const comecou = Date.parse(inicio) <= useAgora(agora, relogioParado);
  const desfazer = () => executar(() => registrarMinhaPresenca(id, dia, null), () => toast.success('Registro desfeito'));
  const registrar = (v: Presenca) => executar(() => registrarMinhaPresenca(id, dia, v), () => toast.success(v === 'compareceu' ? `${nome} compareceu` : `${nome} faltou`, { action: { label: 'Desfazer', onClick: desfazer } }));
  if (presenca && comecou) return <div className="flex items-center justify-between gap-3"><EstadoDaConsulta estado={presenca} className="text-secao font-medium" /><Botao tipo="discreto" ocupado={ocupado} onClick={desfazer}>Desfazer</Botao></div>;
  if (curto)
    return (
      <div className="flex gap-1.5">
        <Botao tamanho="icone" ocupado={ocupado} aria-label={`${nome} faltou`} title="Faltou" onClick={() => registrar('faltou')}>{!ocupado && <UserX aria-hidden />}</Botao>
        <Botao tamanho="icone" ocupado={ocupado} aria-label={`${nome} compareceu`} title="Compareceu" className="text-acao" onClick={() => registrar('compareceu')}>{!ocupado && <UserCheck aria-hidden />}</Botao>
      </div>
    );
  return (
    <div className="grid gap-2.5">
      <div className="grid grid-cols-[1fr_2fr] gap-2.5">
        <Botao tamanho="grande" className="h-12" disabled={!comecou} ocupado={ocupado} onClick={() => registrar('faltou')}><UserX aria-hidden />Faltou</Botao>
        <Botao tipo="principal" tamanho="grande" className="h-12" disabled={!comecou} ocupado={ocupado} onClick={() => registrar('compareceu')}><UserCheck aria-hidden />Compareceu</Botao>
      </div>
      {!comecou && <p className="text-center text-legenda text-suave">Dá para registrar quando a consulta começar, às {horaDe(inicio)}.</p>}
    </div>
  );
}
