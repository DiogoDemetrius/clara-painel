'use client';

import { SendHorizontal, Square, Trash2 } from 'lucide-react';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { MAX_GRAVACAO, mimeSimples, mostrarDuracao } from '@/dominio/anexos';
import { Botao } from '../ui/botao';
import { Tocador } from './arquivo';
import { urlDo } from './envios';

const FORMATOS = ['audio/ogg;codecs=opus', 'audio/webm;codecs=opus', 'audio/mp4'];
const EXTENSAO: Record<string, string> = { 'audio/ogg': 'ogg', 'audio/webm': 'webm', 'audio/mp4': 'm4a' };
const BARRAS = 48;
export type Gravacao = { arquivo: File; duracao: number };

/** Pede o microfone. O texto do erro já é para a pessoa. */
export async function pedirMicrofone(): Promise<MediaStream | string> {
  if (!navigator.mediaDevices || typeof MediaRecorder === 'undefined') return 'Para gravar, abra o painel por um endereço seguro (https).';
  try {
    return await navigator.mediaDevices.getUserMedia({ audio: true });
  } catch (e) {
    return (e as DOMException).name === 'NotFoundError' ? 'Não achei um microfone neste aparelho.' : 'O navegador não deixou usar o microfone. Libere o acesso no cadeado ao lado do endereço.';
  }
}

/** Ocupa o lugar do campo enquanto grava. Dá para enviar direto ou parar e ouvir antes. */
export function Gravador({ som, aoEnviar, aoDescartar }: { som: MediaStream; aoEnviar: (g: Gravacao) => void; aoDescartar: () => void }) {
  const gravando = useRef<{ parar: () => Promise<Gravacao> }>(undefined);
  const [segundos, setSegundos] = useState(0);
  const [niveis, setNiveis] = useState<number[]>([]);
  const [pronta, setPronta] = useState<Gravacao>();

  async function parar() {
    const g = await gravando.current?.parar();
    if (g) setPronta(g);
    return g;
  }
  const noLimite = useEffectEvent(() => void parar());

  useEffect(() => {
    const formato = FORMATOS.find((f) => MediaRecorder.isTypeSupported(f));
    const r = new MediaRecorder(som, formato ? { mimeType: formato, audioBitsPerSecond: 32_000 } : undefined);
    const pedacos: Blob[] = [];
    const inicio = performance.now();
    let duracao = 0;
    r.ondataavailable = (e) => { if (e.data.size) pedacos.push(e.data); };
    const contexto = new AudioContext();
    const medidor = contexto.createAnalyser();
    medidor.fftSize = 4096; // perto de 100 ms de som, o intervalo entre as leituras
    contexto.createMediaStreamSource(som).connect(medidor);
    const onda = new Uint8Array(medidor.fftSize);
    const relogio = setInterval(() => {
      medidor.getByteTimeDomainData(onda);
      const pico = Math.max(...onda.map((v) => Math.abs(v - 128))) / 128;
      setNiveis((n) => [...n.slice(1 - BARRAS), pico]);
      const s = (performance.now() - inicio) / 1000;
      setSegundos(s);
      if (s >= MAX_GRAVACAO) noLimite();
    }, 100);
    const soltar = () => { clearInterval(relogio); for (const t of som.getTracks()) t.stop(); if (contexto.state !== 'closed') void contexto.close(); };
    let resultado: Promise<Gravacao> | undefined;
    gravando.current = {
      parar: () => (resultado ??= new Promise((certo) => {
        duracao = (performance.now() - inicio) / 1000;
        r.onstop = () => { const mime = mimeSimples(r.mimeType); certo({ arquivo: new File(pedacos, `audio.${EXTENSAO[mime] ?? 'webm'}`, { type: mime }), duracao }); };
        r.stop();
        soltar();
      })),
    };
    r.start();
    return () => { r.onstop = null; if (r.state !== 'inactive') r.stop(); soltar(); };
  }, [som]);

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
      <Botao tipo="principal" tamanho="icone" autoFocus aria-label="Enviar áudio" onClick={async () => { const g = pronta ?? (await parar()); if (g) aoEnviar(g); }} className="rounded-full"><SendHorizontal aria-hidden /></Botao>
    </div>
  );
}
