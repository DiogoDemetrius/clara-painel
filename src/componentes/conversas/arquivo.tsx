'use client';

import { Download, FileText, Pause, Play, X } from 'lucide-react';
import { Dialog as D } from 'radix-ui';
import { type CSSProperties, type ReactNode, useRef, useState } from 'react';
import { type Arquivo as Dados, familia, mostrarDuracao, mostrarTamanho } from '@/dominio/anexos';
import { cn } from '../cn';

const redondo = 'grid size-9 shrink-0 place-items-center rounded-full max-md:size-11 [&_svg]:size-4';

/** O áudio só é baixado quando a pessoa toca. Usa a cor do balão onde está. */
export function Tocador({ src, duracao, className }: { src: string; duracao: number | null; className?: string }) {
  const audio = useRef<HTMLAudioElement>(null);
  const [tocando, setTocando] = useState(false);
  const [em, setEm] = useState(0);
  const [lida, setLida] = useState<number>();
  const [falhou, setFalhou] = useState(false);
  // O áudio gravado no navegador não informa a própria duração.
  const total = duracao || lida || 0;
  return (
    <span className={cn('flex min-w-0 items-center gap-2.5', className)}>
      <button type="button" aria-label={tocando ? 'Parar o áudio' : 'Ouvir o áudio'} onClick={() => { setFalhou(false); if (tocando) audio.current!.pause(); else audio.current!.play().catch(() => setFalhou(true)); }} className={cn(redondo, '-ml-1 bg-current/12 hover:bg-current/20')}>
        {tocando ? <Pause aria-hidden className="fill-current" /> : <Play aria-hidden className="translate-x-px fill-current" />}
      </button>
      {falhou ? <span role="alert">Não consegui abrir o áudio.</span> : (
        <>
          <input type="range" aria-label="Posição do áudio" min={0} max={total || 1} step={0.1} value={Math.min(em, total || 1)} aria-valuetext={mostrarDuracao(em)} onChange={(e) => { audio.current!.currentTime = Number(e.target.value); setEm(Number(e.target.value)); }} style={{ '--lido': `${(Math.min(em, total) / (total || 1)) * 100}%` } as CSSProperties} className="barra-de-audio h-6 min-w-0 flex-1 cursor-pointer outline-offset-2 focus-visible:outline-current" />
          <span className="w-9 shrink-0 text-right text-legenda">{mostrarDuracao(tocando || em ? em : total)}</span>
        </>
      )}
      <audio ref={audio} src={src} preload="none" onPlay={() => setTocando(true)} onPause={() => setTocando(false)} onEnded={() => setEm(0)} onTimeUpdate={(e) => setEm(e.currentTarget.currentTime)} onDurationChange={(e) => { if (Number.isFinite(e.currentTarget.duration)) setLida(e.currentTarget.duration); }} />
    </span>
  );
}

function Imagem({ src, nome }: { src: string; nome: string }) {
  const [falhou, setFalhou] = useState(false);
  if (falhou) return <Documento src={src} nome={nome} detalhe="Não consegui mostrar a imagem" />;
  return (
    // Altura fixa: a conversa não pula quando a imagem termina de carregar.
    <Ampliar src={src} nome={nome} className="-mx-2 -mt-1 block h-52 w-64 max-w-[calc(100%+1rem)] overflow-hidden rounded-m bg-rebaixo">
      {/* eslint-disable-next-line @next/next/no-img-element -- imagem de paciente não passa pelo otimizador, que guarda cópia em disco */}
      <img src={src} alt={nome} loading="lazy" onError={() => setFalhou(true)} className="size-full object-cover" />
    </Ampliar>
  );
}

/** Botão que abre a imagem em tela cheia. */
export function Ampliar({ src, nome, className, children }: { src: string; nome: string; className?: string; children: ReactNode }) {
  return (
    <D.Root>
      <D.Trigger aria-label={`Ampliar ${nome}`} className={className}>{children}</D.Trigger>
      <D.Portal>
        <D.Overlay className="fixed inset-0 z-50 animate-surgir bg-veu" />
        <D.Content aria-describedby={undefined} className="fixed inset-0 z-50 grid animate-surgir place-items-center p-4 pt-16 md:p-16">
          <D.Title className="sr-only">{nome}</D.Title>
          <D.Close aria-label="Fechar" className="absolute inset-0 cursor-default" tabIndex={-1} />
          {/* eslint-disable-next-line @next/next/no-img-element -- idem */}
          <img src={src} alt={nome} className="relative max-h-full max-w-full rounded-m object-contain shadow-alta" />
          <span className="absolute top-3 right-3 flex gap-2">
            <a href={src} download={nome} aria-label="Baixar" className={cn(redondo, 'border border-linha bg-superficie')}><Download aria-hidden /></a>
            <D.Close aria-label="Fechar" className={cn(redondo, 'border border-linha bg-superficie')}><X aria-hidden /></D.Close>
          </span>
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}

function Documento({ src, nome, detalhe }: { src: string; nome: string; detalhe: string }) {
  return (
    <a href={src} download={nome} className="flex min-w-0 items-center gap-3 rounded-p">
      <span className={cn(redondo, 'rounded-p bg-current/12')}><FileText aria-hidden /></span>
      <span className="min-w-0 flex-1"><span className="line-clamp-2 font-medium">{nome}</span><span className="block text-legenda">{detalhe}</span></span>
      <Download className="size-4 shrink-0" role="img" aria-label="Baixar" />
    </a>
  );
}

export function Arquivo({ a, src }: { a: Dados; src: string }) {
  switch (familia(a.mime)) {
    case 'image': return <Imagem src={src} nome={a.nome} />;
    case 'audio': return <Tocador src={src} duracao={a.duracao} className="w-60 max-w-full" />;
    case 'video': return <video src={src} controls preload="none" aria-label={a.nome} className="-mx-2 -mt-1 h-52 w-72 max-w-[calc(100%+1rem)] rounded-m bg-rebaixo" />;
    default: return <Documento src={src} nome={a.nome} detalhe={mostrarTamanho(a.tamanho)} />;
  }
}
