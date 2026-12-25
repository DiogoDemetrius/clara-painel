'use client';

import { SendHorizontal, Square, Trash2 } from 'lucide-react';
import { useEffect, useEffectEvent, useState } from 'react';
import { MAX_GRAVACAO, mimeSimples, mostrarDuracao } from '@/dominio/anexos';
import { Botao } from '../ui/botao';
import { Tocador } from './arquivo';
import { urlDo } from './envios';

const FORMATOS = ['audio/ogg;codecs=opus', 'audio/webm;codecs=opus', 'audio/mp4'];
const EXTENSAO: Record<string, string> = { 'audio/ogg': 'ogg', 'audio/webm': 'webm', 'audio/mp4': 'm4a' };
const BARRAS = 48;
export type Gravacao = { arquivo: File; duracao: number };

/** Uma gravação acontecendo. */
export type EmCurso = { segundos: () => number; nivel: () => number; parar: () => Promise<Gravacao>; descartar: () => void };

/**
 * Pede o microfone e já começa a gravar. Fica fora do componente: quem começa e termina a gravação é a pessoa,
 * não a montagem da tela. O texto do erro já é para mostrar.
 */
export async function comecarGravacao(): Promise<EmCurso | string> {
  if (!navigator.mediaDevices || typeof MediaRecorder === 'undefined') return 'Para gravar, abra o painel por um endereço seguro (https).';
  let som: MediaStream;
  try {
    som = await navigator.mediaDevices.getUserMedia({ audio: true });
  } catch (e) {
    return (e as DOMException).name === 'NotFoundError' ? 'Não achei um microfone neste aparelho.' : 'O navegador não deixou usar o microfone. Libere o acesso no cadeado ao lado do endereço.';
  }
  const contexto = new AudioContext();
  const soltar = () => { for (const t of som.getTracks()) t.stop(); if (contexto.state !== 'closed') void contexto.close(); };
  try {
    const formato = FORMATOS.find((f) => MediaRecorder.isTypeSupported(f));
    const r = new MediaRecorder(som, formato ? { mimeType: formato, audioBitsPerSecond: 32_000 } : undefined);
    const pedacos: Blob[] = [];
    r.ondataavailable = (e) => { if (e.data.size) pedacos.push(e.data); };
    const medidor = contexto.createAnalyser();
    medidor.fftSize = 4096; // perto de 100 ms de som, o intervalo entre as leituras
    contexto.createMediaStreamSource(som).connect(medidor);
    const onda = new Uint8Array(medidor.fftSize);
    r.start();
    const inicio = performance.now();
    const segundos = () => (performance.now() - inicio) / 1000;
    let resultado: Promise<Gravacao> | undefined;
    return {
      segundos,
      nivel: () => { medidor.getByteTimeDomainData(onda); return Math.max(...onda.map((v) => Math.abs(v - 128))) / 128; },
      parar: () => (resultado ??= new Promise((certo) => {
        const duracao = segundos();
        const pronto = () => { const mime = mimeSimples(r.mimeType); certo({ arquivo: new File(pedacos, `audio.${EXTENSAO[mime] ?? 'webm'}`, { type: mime }), duracao }); };
        // O microfone pode ter sido desconectado no meio: vale o que já foi gravado.
        if (r.state === 'inactive') pronto();
        else { r.onstop = pronto; r.stop(); }
        soltar();
      })),
      descartar: () => { if (r.state !== 'inactive') r.stop(); soltar(); },
    };
  } catch {
    soltar();
    return 'Não consegui começar a gravação. Confira o microfone e tente de novo.';
  }
}
/** Ocupa o lugar do campo enquanto grava. Dá para enviar direto ou parar e ouvir antes. */
export function Gravador({ emCurso, aoEnviar, aoDescartar }: { emCurso: EmCurso; aoEnviar: (g: Gravacao) => void; aoDescartar: () => void }) {
  const [segundos, setSegundos] = useState(0);
  const [niveis, setNiveis] = useState<number[]>([]);
  const [pronta, setPronta] = useState<Gravacao>();

  async function parar() {
    const g = await emCurso.parar();
    setPronta(g);
    return g;
  }
  const noLimite = useEffectEvent(() => void parar());
  useEffect(() => {
    if (pronta) return;
    const relogio = setInterval(() => {
      const [s, n] = [emCurso.segundos(), emCurso.nivel()];
      setNiveis((v) => [...v.slice(1 - BARRAS), n]);
      setSegundos(s);
      if (s >= MAX_GRAVACAO) noLimite();
    }, 100);
    return () => clearInterval(relogio);
  }, [emCurso, pronta]);

  return (
    <div role="group" aria-label="Gravação de áudio" className="flex min-w-0 flex-1 items-center gap-1.5" onKeyDown={(e) => { if (e.key === 'Escape') aoDescartar(); }}>
      <Botao tipo="discreto" tamanho="icone" aria-label="Descartar áudio" onClick={aoDescartar} className="rounded-full"><Trash2 aria-hidden /></Botao>
      {pronta ? <Tocador src={urlDo(pronta.arquivo)} duracao={pronta.duracao} className="flex-1 pl-2" /> : (
        <>
          <span role="status" className="flex items-center gap-2 pl-1"><span aria-hidden className="size-2.5 animate-pulsar rounded-full bg-perigo" /><span className="sr-only">Gravando</span></span>
          <span className="w-10 font-medium">{mostrarDuracao(segundos)}</span>
          <span aria-hidden className="flex h-8 min-w-0 flex-1 items-center justify-end gap-0.75 overflow-hidden">
            {niveis.map((n, i) => <span key={i} className="w-0.75 shrink-0 rounded-full bg-acao transition-[height]" style={{ height: `${Math.max(3, Math.min(1, n * 2.2) * 28)}px` }} />)}
          </span>
          <Botao tipo="discreto" tamanho="icone" aria-label="Parar e ouvir" onClick={() => void parar()} className="rounded-full"><Square aria-hidden className="fill-current" /></Botao>
        </>
      )}
      <Botao tipo="principal" tamanho="icone" autoFocus aria-label="Enviar áudio" onClick={async () => aoEnviar(pronta ?? (await emCurso.parar()))} className="rounded-full"><SendHorizontal aria-hidden /></Botao>
    </div>
  );
}
