'use client';

import { CalendarOff, ChevronDown, ChevronLeft, ChevronRight, Plus, Unplug } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { Popover } from 'radix-ui';
import { useEffect, useOptimistic, useState, useTransition } from 'react';
import { toast } from 'sonner';
import { remarcarConsulta } from '@/app/(painel)/agenda/acoes';
import {
  type Agenda as DadosDaAgenda, agruparBloqueios, type Consulta, dataDe, diaPorExtenso, horaDe, naClinica, nomeDoPaciente, somarDias, TEXTO_DO_ESTADO, tituloDoPeriodo, type Visao,
} from '@/dominio/agenda';
import { type Clinica, nomeDoMedico } from '@/dominio/clinica';
import { cn } from '../cn';
import { EstadoVazio } from '../ui/basicos';
import { Botao } from '../ui/botao';
import { Calendario } from '../ui/calendario';
import { Dialogo } from '../ui/dialogo';
import { useAcao } from '../usar-acao';
import { DetalheDoBloqueio, NovoBloqueio } from './bloqueio';
import { avisarRemarcada, DetalheDaConsulta } from './detalhe';
import { EsqueletoDaGrade } from './esqueleto';
import { coresDe, ICONES, Ponto } from './estado';
import { Grade, LEGENDA } from './grade';
import { FaixaDeDias, Lista } from './lista';
import { NovaConsulta } from './nova-consulta';

type Periodo = { data: string; visao: Visao; medicoId: string };
type Janela =
  | { tipo: 'consulta' | 'bloqueio'; id: string }
  | { tipo: 'nova'; medicoId: string; data: string; minutos?: number }
  | { tipo: 'bloquear' }
  | { tipo: 'soltar'; consulta: Consulta; inicio: string };
type Props = { clinica: Clinica; periodo: Periodo; agenda?: DadosDaAgenda; falha?: string; agora: number; relogioParado: boolean };

const RELER = 120_000;

/** Hora do servidor, para não depender do relógio do computador da recepção. */
function useAgora(doServidor: number, parado: boolean) {
  const [lido, setLido] = useState({ base: doServidor, passou: 0 });
  useEffect(() => {
    if (parado) return;
    const inicio = Date.now();
    const t = setInterval(() => setLido({ base: doServidor, passou: Date.now() - inicio }), 20_000);
    return () => clearInterval(t);
  }, [doServidor, parado]);
  return doServidor + (lido.base === doServidor ? lido.passou : 0);
}

export function Agenda({ clinica, periodo, agenda, falha, agora: doServidor, relogioParado }: Props) {
  const rota = useRouter();
  const agora = useAgora(doServidor, relogioParado);
  const hoje = naClinica(agora, clinica.fuso).data;
  const [navegando, iniciar] = useTransition();
  const [atual, setAtual] = useOptimistic(periodo);
  const [ocultos, setOcultos] = useState<string[]>([]);
  const [janela, setJanela] = useState<Janela | null>(null);
  const [calendario, setCalendario] = useState(false);
  const { ocupado, executar } = useAcao();
  const fechar = () => setJanela(null);

  function ir(p: Partial<Periodo>) {
    const novo = { ...atual, ...p };
    const busca = new URLSearchParams({ data: novo.data });
    if (novo.visao === 'semana') { busca.set('visao', 'semana'); busca.set('medico', novo.medicoId); }
    iniciar(() => { setAtual(novo); rota.push(`/agenda?${busca}`, { scroll: false }); });
  }
  const verDia = (data: string) => ir({ data });
  const passo = atual.visao === 'dia' ? 1 : 7;

  // A Clara marca consultas enquanto a tela está aberta: relê de tempos em tempos e ao voltar para a aba.
  const parada = janela !== null;
  useEffect(() => {
    if (parada) return;
    let ultima = Date.now();
    const reler = () => {
      if (document.visibilityState !== 'visible' || Date.now() - ultima < RELER / 4) return;
      ultima = Date.now();
      rota.refresh();
    };
    const t = setInterval(reler, RELER);
    document.addEventListener('visibilitychange', reler);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', reler); };
  }, [parada, rota]);

  const semana = atual.visao === 'semana';
  const visiveis = semana ? clinica.medicos.filter((m) => m.id === atual.medicoId) : clinica.medicos.filter((m) => !ocultos.includes(m.id));
  function alternarMedico(id: string) {
    if (semana) return ir({ medicoId: id });
    const novos = ocultos.includes(id) ? ocultos.filter((x) => x !== id) : [...ocultos, id];
    setOcultos(novos.length === clinica.medicos.length ? [] : novos);
  }

  const consulta = janela?.tipo === 'consulta' ? agenda?.consultas.find((c) => c.google_event_id === janela.id) : undefined;
  const bloqueio = janela?.tipo === 'bloqueio' && agenda ? agruparBloqueios(agenda.bloqueios).find((b) => b.id === janela.id) : undefined;
  const comum = {
    clinica, medicos: visiveis, data: atual.data, agora,
    aoAbrirConsulta: (id: string) => setJanela({ tipo: 'consulta', id }),
    aoAbrirBloqueio: (id: string) => setJanela({ tipo: 'bloqueio', id }),
  };

  return (
    <div className="flex flex-1 flex-col md:h-dvh md:flex-none">
      <header className="flex items-center gap-2 px-4 md:gap-3 pt-4 pb-3 md:px-6 md:pt-5">
        <Popover.Root open={calendario} onOpenChange={setCalendario}>
          <h1 className="mr-auto -ml-2 min-w-0 text-titulo font-semibold">
            <Popover.Trigger className="flex max-w-full items-center gap-1.5 rounded-p px-2 py-0.5 text-left hover:bg-rebaixo">
              <span className="truncate max-md:hidden">{tituloDoPeriodo(atual.visao, atual.data)}</span>
              {/* No celular o dia da semana já está na faixa logo abaixo. */}
              <span className="truncate md:hidden">{diaPorExtenso(atual.data).split(', ')[1]}</span>
              <ChevronDown className="size-4 shrink-0 text-suave" aria-hidden />
              <span className="sr-only">, escolher data</span>
            </Popover.Trigger>
          </h1>
          <Popover.Portal>
            <Popover.Content align="start" sideOffset={8} collisionPadding={16} aria-label="Escolher data" className="z-50 w-80 animate-surgir rounded-g border border-linha bg-superficie p-3 shadow-alta">
              <Calendario valor={atual.data} hoje={hoje} aoEscolher={(d) => { setCalendario(false); verDia(d); }} />
            </Popover.Content>
          </Popover.Portal>
        </Popover.Root>
        <div className="flex items-center gap-1 max-md:hidden">
          <Botao tipo="discreto" tamanho="icone" aria-label={semana ? 'Semana anterior' : 'Dia anterior'} onClick={() => verDia(somarDias(atual.data, -passo))}><ChevronLeft aria-hidden /></Botao>
          <Botao onClick={() => verDia(hoje)} aria-disabled={atual.data === hoje || undefined}>Hoje</Botao>
          <Botao tipo="discreto" tamanho="icone" aria-label={semana ? 'Próxima semana' : 'Próximo dia'} onClick={() => verDia(somarDias(atual.data, passo))}><ChevronRight aria-hidden /></Botao>
        </div>
        <div role="group" aria-label="Visão" className="flex rounded-m bg-rebaixo p-0.75 max-md:hidden">
          {(['dia', 'semana'] as const).map((v) => (
            <button key={v} type="button" aria-pressed={atual.visao === v} onClick={() => atual.visao !== v && ir({ visao: v, medicoId: visiveis[0]?.id ?? atual.medicoId })} className={cn('h-7.5 rounded-p px-3.5 capitalize transition-colors', atual.visao === v ? 'bg-superficie font-medium shadow-baixa' : 'text-suave hover:text-tinta')}>
              {v}
            </button>
          ))}
        </div>
        {atual.data !== hoje && <Botao className="md:hidden" onClick={() => verDia(hoje)}>Hoje</Botao>}
        <Botao onClick={() => setJanela({ tipo: 'bloquear' })} aria-label="Bloquear horário" className="max-xl:w-9 max-xl:px-0 max-md:w-11"><CalendarOff aria-hidden /><span className="max-xl:hidden">Bloquear</span></Botao>
        <Botao tipo="principal" onClick={() => setJanela({ tipo: 'nova', medicoId: visiveis[0]!.id, data: atual.data })} aria-label="Nova consulta" className="max-lg:w-9 max-lg:px-0 max-md:w-11"><Plus aria-hidden /><span className="max-lg:hidden">Nova consulta</span></Botao>
      </header>

      <div className="px-4 pb-2 md:hidden"><FaixaDeDias data={atual.data} hoje={hoje} aoIr={verDia} /></div>
      {clinica.medicos.length > 1 && (
        <div role="group" aria-label={semana ? 'Médico' : 'Médicos na tela'} className="flex shrink-0 gap-2 overflow-x-auto px-4 pt-0.5 pb-3 md:px-6">
          {clinica.medicos.map((m) => {
            const ligado = visiveis.includes(m);
            return (
              <button key={m.id} type="button" aria-pressed={ligado} onClick={() => alternarMedico(m.id)} style={coresDe(clinica.medicos, m.id)} className={cn('flex h-8 shrink-0 items-center gap-2 rounded-full border bg-superficie px-3 transition-colors max-md:h-10', ligado ? 'border-linha-forte' : 'border-linha text-suave')}>
                <Ponto className={cn(!ligado && 'bg-transparent ring-[1.5px] ring-(--m-ponto) ring-inset')} />{nomeDoMedico(m)}
              </button>
            );
          })}
        </div>
      )}

      {navegando ? <EsqueletoDaGrade /> : !agenda ? (
        <div className="flex-1 border-t border-linha bg-superficie">
          <EstadoVazio icone={Unplug} titulo="Não deu para abrir a agenda" acao={<Botao onClick={() => iniciar(() => rota.refresh())}>Tentar de novo</Botao>}>{falha}</EstadoVazio>
        </div>
      ) : (
        <>
          <div className="flex min-h-0 flex-1 flex-col max-md:hidden">
            <Grade {...comum} visao={atual.visao} agenda={agenda} aoMarcar={(medicoId, data, minutos) => setJanela({ tipo: 'nova', medicoId, data, minutos })} aoRemarcar={(c, inicio) => setJanela({ tipo: 'soltar', consulta: c, inicio })} />
            <div className="flex flex-wrap gap-x-5 gap-y-1 border-t border-linha px-6 py-2 text-legenda text-suave">
              {LEGENDA.map((e) => { const Icone = ICONES[e]; return <span key={e} className="flex items-center gap-1.5"><Icone className="size-3.5" aria-hidden />{TEXTO_DO_ESTADO[e]}</span>; })}
              <span className="ml-auto max-xl:hidden">Arraste uma consulta para remarcar</span>
            </div>
          </div>
          <div className="border-t border-linha md:hidden"><Lista {...comum} agenda={agenda} /></div>
        </>
      )}

      {janela?.tipo === 'nova' && <NovaConsulta clinica={clinica} agora={agora} medicoId={janela.medicoId} data={janela.data} minutos={janela.minutos} aoFechar={fechar} aoVer={verDia} />}
      {janela?.tipo === 'bloquear' && <NovoBloqueio clinica={clinica} data={atual.data < hoje ? hoje : atual.data} aoFechar={fechar} />}
      {consulta && <DetalheDaConsulta key={consulta.google_event_id} consulta={consulta} clinica={clinica} agora={agora} aoFechar={fechar} aoVer={verDia} />}
      {bloqueio && <DetalheDoBloqueio bloqueio={bloqueio} clinica={clinica} aoFechar={fechar} />}
      <Dialogo
        aberto={janela?.tipo === 'soltar'}
        aoMudar={(a) => !a && fechar()}
        titulo="Remarcar consulta?"
        descricao={janela?.tipo === 'soltar' && `${nomeDoPaciente(janela.consulta.paciente)} sai de ${diaPorExtenso(dataDe(janela.consulta.inicio))}, ${horaDe(janela.consulta.inicio)}, e vai para ${diaPorExtenso(dataDe(janela.inicio))}, ${horaDe(janela.inicio)}. A confirmação recomeça e o paciente precisa ser avisado por você.`}
      >
        {janela?.tipo === 'soltar' && (
          <div className="flex justify-end gap-2 max-md:grid max-md:grid-cols-2">
            <Botao onClick={fechar}>Voltar</Botao>
            <Botao
              tipo="principal"
              ocupado={ocupado}
              onClick={() => executar(
                () => remarcarConsulta(janela.consulta.google_event_id, janela.inicio),
                () => { avisarRemarcada(nomeDoPaciente(janela.consulta.paciente), janela.inicio, verDia); fechar(); },
                (f) => { fechar(); toast.error(f.codigo === 'horario_ocupado' ? 'Alguém acabou de pegar esse horário.' : f.erro); rota.refresh(); },
              )}
            >
              Remarcar
            </Botao>
          </div>
        )}
      </Dialogo>
    </div>
  );
}
