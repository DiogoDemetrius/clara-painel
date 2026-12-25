'use client';

import { type MouseEvent, useEffect, useRef } from 'react';
import {
  type Agenda, agruparBloqueios, type Consulta, dataDe, diaCurto, diasDaSemanaVisiveis, estadoDaConsulta, expedienteNoDia, faixaVisivel, foraDoExpediente, horaDe,
  limitesParaMarcar, minutosDe, naClinica, nomeDoPaciente, paraHora, podeMarcarEm, recorteNoDia, TEXTO_DO_ESTADO, type Visao,
} from '@/dominio/agenda';
import { type Clinica, type Medico, nomeDoMedico } from '@/dominio/clinica';
import { cn } from '../cn';
import { coresDe, ICONES, Ponto } from './estado';
import { useArraste } from './usar-arraste';

type Props = {
  clinica: Clinica;
  medicos: Medico[];
  agenda: Agenda;
  visao: Visao;
  data: string;
  agora: number;
  aoAbrirConsulta: (id: string) => void;
  aoAbrirBloqueio: (id: string) => void;
  aoMarcar: (medicoId: string, data: string, minutos: number) => void;
  aoRemarcar: (c: Consulta, inicio: string) => void;
};

export function Grade({ clinica, medicos, agenda, visao, data, agora, aoAbrirConsulta, aoAbrirBloqueio, aoMarcar, aoRemarcar }: Props) {
  const rolagem = useRef<HTMLDivElement>(null);
  const hoje = naClinica(agora, clinica.fuso);
  const limites = limitesParaMarcar(clinica, agora);
  const medico = medicos[0]!;
  const colunas = visao === 'dia'
    ? medicos.map((m) => ({ chave: m.id, medicoId: m.id, medico: m, data }))
    : diasDaSemanaVisiveis(data, [medico], agenda).map((d) => ({ chave: d, medicoId: medico.id, medico, data: d }));
  const faixa = faixaVisivel(colunas, agenda);
  // A consulta mais curta precisa caber numa linha de texto.
  const px = Math.min(3, Math.max(1.25, 34 / Math.min(...medicos.map((m) => m.duracao_minutos))));
  const y = (min: number) => (Math.min(Math.max(min, faixa.de), faixa.ate) - faixa.de) * px;
  const altura = y(faixa.ate);
  const mostraAgora = hoje.minutos >= faixa.de && hoje.minutos <= faixa.ate && colunas.some((c) => c.data === hoje.data);

  const { arraste, pegar, foiArraste } = useArraste({
    rolagem, colunas, faixaDe: faixa.de, px,
    duracao: (id) => medicos.find((m) => m.id === id)!.duracao_minutos,
    dataPermitida: (id, d) => podeMarcarEm(medicos.find((m) => m.id === id)!, d, limites),
    aoSoltar: aoRemarcar,
  });

  // Abre já na hora atual. Só ao entrar na tela ou trocar de período, para não pular no meio do uso.
  const inicial = mostraAgora ? y(hoje.minutos) - 160 : 0;
  const periodo = `${visao}|${data}`;
  const posicionado = useRef('');
  useEffect(() => {
    if (posicionado.current === periodo) return;
    posicionado.current = periodo;
    rolagem.current?.scrollTo({ top: inicial });
  }, [periodo, inicial]);

  // Se a grade rola entre apertar e soltar, o clique numa consulta chega à coluna: só vale o que começou no vazio.
  const comecouNoVazio = useRef(false);
  function clicarNoVazio(e: MouseEvent<HTMLDivElement>, c: (typeof colunas)[number]) {
    if (e.target !== e.currentTarget || !comecouNoVazio.current || foiArraste() || !podeMarcarEm(c.medico, c.data, limites)) return;
    const min = faixa.de + (e.clientY - e.currentTarget.getBoundingClientRect().top) / px;
    if (c.data === hoje.data && min < hoje.minutos) return;
    aoMarcar(c.medico.id, c.data, min - c.medico.duracao_minutos / 2);
  }

  const modelo = { gridTemplateColumns: `3.5rem repeat(${colunas.length}, minmax(10.5rem, 1fr))` };
  const horas = Array.from({ length: (faixa.ate - faixa.de) / 60 }, (_, i) => faixa.de + i * 60);
  return (
    <div ref={rolagem} className={cn('relative min-h-0 flex-1 overflow-auto border-t border-linha bg-superficie', arraste && 'select-none')}>
      <div className="min-w-fit">
        <div className="sticky top-0 z-20 grid border-b border-linha bg-superficie" style={modelo}>
          <span className="sticky left-0 z-10 bg-superficie" />
          {colunas.map((c) => {
            const total = agenda.consultas.filter((x) => x.medico_id === c.medico.id && dataDe(x.inicio) === c.data).length;
            return (
              <div key={c.chave} style={coresDe(clinica.medicos, c.medico.id)} className="min-w-0 border-l border-linha px-3 py-2.5">
                {visao === 'dia' ? (
                  <>
                    <p className="flex items-center gap-2 font-semibold"><Ponto /><span className="truncate">{nomeDoMedico(c.medico)}</span></p>
                    <p className="truncate text-legenda text-suave">{c.medico.nome.trim() ? c.medico.especialidade : `${total} ${total === 1 ? 'consulta' : 'consultas'}`}</p>
                  </>
                ) : (
                  <>
                    <p className={cn('font-semibold', c.data === hoje.data && 'text-acao')}>{diaCurto(c.data)} {Number(c.data.slice(8))}{c.data === hoje.data && <span className="font-normal">, hoje</span>}</p>
                    <p className="text-legenda text-suave">{total ? `${total} ${total === 1 ? 'consulta' : 'consultas'}` : 'Sem consultas'}</p>
                  </>
                )}
              </div>
            );
          })}
        </div>
        <div className="relative mb-4 grid" style={{ ...modelo, height: altura }}>
          <div aria-hidden className="sticky left-0 z-10 bg-superficie">
            {horas.map((h) => <span key={h} className="absolute right-0 left-0 border-t border-linha pt-1 pl-3 text-legenda text-suave first:border-transparent" style={{ top: y(h) }}>{paraHora(h)}</span>)}
            {mostraAgora && <span className="absolute left-1.5 -translate-y-1/2 rounded-p bg-agora px-1.5 text-legenda font-semibold text-superficie" style={{ top: y(hoje.minutos) }}>{paraHora(hoje.minutos)}</span>}
          </div>
          {colunas.map((c) => {
            const doMedico = agenda.consultas.filter((x) => x.medico_id === c.medico.id && dataDe(x.inicio) === c.data);
            const bloqueios = agruparBloqueios(agenda.bloqueios.filter((b) => b.medico_id === c.medico.id));
            const livres = arraste?.consulta.medico_id === c.medico.id ? arraste.livres?.[c.data] : undefined;
            const expediente = expedienteNoDia(c.medico, c.data);
            return (
              <div
                key={c.chave}
                data-coluna={c.chave}
                onPointerDown={(e) => { comecouNoVazio.current = e.target === e.currentTarget; }}
                onClick={(e) => clicarNoVazio(e, c)}
                style={{ ...coresDe(clinica.medicos, c.medico.id), backgroundImage: `repeating-linear-gradient(to bottom, var(--linha) 0 1px, transparent 1px ${60 * px}px)` }}
                className={cn('relative min-w-0 border-l border-linha', podeMarcarEm(c.medico, c.data, limites) && 'cursor-cell')}
              >
                {foraDoExpediente(expediente, faixa).map((t) => (
                  <div key={t.de} className="pointer-events-none absolute inset-x-0 bg-fundo px-3 pt-1 text-legenda text-suave" style={{ top: y(t.de) + 1, height: y(t.ate) - y(t.de) - 1 }}>
                    {t.tipo === 'almoco' ? 'Almoço' : t.tipo === 'folga' ? 'Não atende neste dia' : ''}
                  </div>
                ))}
                {mostraAgora && c.data === hoje.data && (
                  <div aria-hidden className="pointer-events-none absolute inset-x-0 border-t-2 border-agora" style={{ top: y(hoje.minutos) - 1 }}>
                    <span className="absolute -top-1.5 -left-1.5 z-1 size-2.5 rounded-full bg-agora" />
                  </div>
                )}
                {bloqueios.map((b) => {
                  const r = recorteNoDia(b, c.data);
                  if (!r || y(r.ate) <= y(r.de)) return null;
                  return (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => aoAbrirBloqueio(b.id)}
                      aria-label={`Bloqueio: ${b.titulo || 'sem título'}, ${b.dia_inteiro ? 'o dia inteiro' : `${horaDe(b.inicio)} às ${horaDe(b.fim)}`}`}
                      className="textura absolute inset-x-0 flex items-start bg-superficie px-2 pt-1.5 text-left text-legenda text-suave transition-colors hover:text-tinta focus-visible:z-10"
                      style={{ top: y(r.de) + 1, height: Math.max(20, y(r.ate) - y(r.de) - 1) }}
                    >
                      <span className="max-w-full truncate rounded-p bg-superficie px-1.5">{b.titulo || 'Bloqueado'}</span>
                    </button>
                  );
                })}
                {doMedico.map((x) => {
                  const estado = estadoDaConsulta(x, agora);
                  const Icone = ICONES[estado];
                  const alto = (minutosDe(x.fim) - minutosDe(x.inicio)) * px - 3;
                  const linha = alto < 44;
                  const passada = Date.parse(x.fim) <= agora;
                  const nome = nomeDoPaciente(x.paciente);
                  return (
                    <button
                      key={x.google_event_id}
                      type="button"
                      onPointerDown={(e) => !passada && pegar(e, x)}
                      onClick={() => !foiArraste() && aoAbrirConsulta(x.google_event_id)}
                      aria-label={`${horaDe(x.inicio)}, ${nome}, ${TEXTO_DO_ESTADO[estado]}`}
                      style={{ top: y(minutosDe(x.inicio)) + 2, height: alto }}
                      className={cn(
                        'absolute inset-x-1 flex gap-2 overflow-hidden rounded-p border-[1.5px] px-2 text-left text-legenda transition-shadow hover:shadow-alta focus-visible:z-10',
                        linha ? 'items-center' : 'items-start py-1.5',
                        passada ? 'border-transparent bg-rebaixo text-suave' : 'text-(--m-texto)',
                        !passada && (estado === 'aguardando' ? 'border-dashed border-(--m-borda) bg-superficie' : estado === 'remarcada' ? 'border-(--m-borda) bg-(--m-fundo)' : 'border-transparent bg-(--m-fundo)'),
                        arraste?.consulta.google_event_id === x.google_event_id && 'opacity-35',
                      )}
                    >
                      <Icone aria-hidden strokeWidth={2.2} className={cn('size-3.5 shrink-0', !linha && 'mt-0.5', estado === 'faltou' && 'text-perigo')} />
                      <span className={cn('min-w-0 flex-1', linha && 'flex items-baseline justify-between gap-2')}>
                        <span className="block truncate font-semibold">{nome}</span>
                        <span className="shrink-0">{horaDe(x.inicio)}{!linha && ` – ${horaDe(x.fim)}`}</span>
                      </span>
                    </button>
                  );
                })}
                {livres?.map((h) => {
                  const alvo = arraste?.alvo?.coluna === c.chave && arraste.alvo.inicio === h.inicio;
                  return (
                    <div
                      key={h.inicio}
                      data-livre={h.inicio}
                      className={cn('pointer-events-none absolute inset-x-1 z-10 flex items-center rounded-p border-[1.5px] border-acao px-2 text-legenda font-medium', alvo ? 'bg-acao text-acao-sobre' : 'bg-acao-suave text-acao')}
                      style={{ top: y(minutosDe(h.inicio)) + 2, height: c.medico.duracao_minutos * px - 3 }}
                    >
                      {horaDe(h.inicio)}
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>
      {arraste && (
        <div
          aria-hidden
          style={{ ...coresDe(clinica.medicos, arraste.consulta.medico_id), left: arraste.x, top: arraste.y, width: arraste.largura, height: arraste.altura }}
          className="pointer-events-none fixed z-50 flex rotate-1 items-center rounded-p border-[1.5px] border-(--m-borda) bg-(--m-fundo) px-3 text-legenda font-semibold text-(--m-texto) opacity-90 shadow-alta"
        >
          <span className="truncate">{nomeDoPaciente(arraste.consulta.paciente)}</span>
        </div>
      )}
    </div>
  );
}

export const LEGENDA = ['confirmada', 'aguardando', 'remarcada', 'compareceu', 'faltou'] as const;
