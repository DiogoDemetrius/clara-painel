'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useEffectEvent, useRef } from 'react';
import { esquecerEnvios } from './conversas/envios';

/** O que chega de /api/avisos: só o que mudou, nunca de quem. */
export type AvisoNaTela = { tipo: 'conversa' | 'pedido' | 'tudo' } | { tipo: 'agenda'; de: string; ate: string };
const ouvintes = new Set<(a: AvisoNaTela) => void>();
const avisar = (a: AvisoNaTela) => { for (const f of [...ouvintes]) f(a); };

const ESCONDIDA = 10_000;
const DE_NOVO = 15_000;

/** Uma ligação por aba, só enquanto ela está à vista: o navegador aceita poucas ao mesmo tempo. */
export function AoVivo() {
  useEffect(() => {
    let fonte: EventSource | undefined;
    let t: ReturnType<typeof setTimeout>;
    let caiu = false;
    const fechar = () => { fonte?.close(); fonte = undefined; caiu = true; };
    const abrir = () => {
      if (fonte) return;
      const f = (fonte = new EventSource('/api/avisos'));
      // O que mudou enquanto a ligação esteve fora não chega depois: relê tudo.
      f.onopen = () => { if (caiu) avisar({ tipo: 'tudo' }); caiu = false; };
      f.onmessage = (e) => avisar(JSON.parse(e.data as string) as AvisoNaTela);
      f.onerror = () => {
        caiu = true;
        if (f.readyState !== EventSource.CLOSED) return; // o navegador tenta sozinho
        fechar();
        avisar({ tipo: 'tudo' }); // se a sessão acabou, reler leva ao login
        clearTimeout(t);
        t = setTimeout(abrir, DE_NOVO);
      };
    };
    const mudou = () => {
      clearTimeout(t);
      if (document.visibilityState === 'visible') abrir();
      else t = setTimeout(fechar, ESCONDIDA);
    };
    mudou();
    document.addEventListener('visibilitychange', mudou);
    return () => { clearTimeout(t); fonte?.close(); document.removeEventListener('visibilitychange', mudou); esquecerEnvios(); };
  }, []);
  return null;
}

/** Relê a tela quando chega um aviso que interessa. Parada, guarda para depois. */
export function useAvisos(interessa: (a: AvisoNaTela) => boolean, parada = false) {
  const rota = useRouter();
  const devendo = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const chegou = useEffectEvent((a: AvisoNaTela) => {
    if (a.tipo !== 'tudo' && !interessa(a)) return;
    if (parada) { devendo.current = true; return; }
    // Vários avisos juntos viram uma leitura só.
    timer.current ??= setTimeout(() => { timer.current = undefined; rota.refresh(); }, 200);
  });
  useEffect(() => {
    const f = (a: AvisoNaTela) => chegou(a);
    ouvintes.add(f);
    return () => { ouvintes.delete(f); clearTimeout(timer.current); timer.current = undefined; };
  }, []);
  useEffect(() => { if (!parada && devendo.current) { devendo.current = false; rota.refresh(); } }, [parada, rota]);
}
