'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { type AvisoNaTela, useAvisos } from './ao-vivo';

const RELER = 120_000;

/** Hora do servidor, para não depender do relógio do computador da recepção. */
export function useAgora(doServidor: number, parado: boolean) {
  const [lido, setLido] = useState({ base: doServidor, passou: 0 });
  useEffect(() => {
    if (parado) return;
    const inicio = Date.now();
    const t = setInterval(() => setLido({ base: doServidor, passou: Date.now() - inicio }), 20_000);
    return () => clearInterval(t);
  }, [doServidor, parado]);
  return doServidor + (lido.base === doServidor ? lido.passou : 0);
}

/** Reserva dos avisos ao vivo: relê de tempos em tempos e ao voltar para a aba. */
export function useReler(parada = false) {
  const rota = useRouter();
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
}

/** Para páginas do servidor que só precisam se manter atuais. */
export function Reler({ avisos = [] }: { avisos?: AvisoNaTela['tipo'][] }) {
  useReler();
  useAvisos((a) => avisos.includes(a.tipo));
  return null;
}
