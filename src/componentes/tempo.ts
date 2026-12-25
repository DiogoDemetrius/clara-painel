'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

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

/** A Clara trabalha enquanto a tela está aberta: relê de tempos em tempos e ao voltar para a aba. */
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

const NOVIDADES = 5_000;
const PARADA = { depois: 10 * 60_000, intervalo: 30_000 };

/**
 * Conversas quase na hora: pergunta se algo mudou e só então recarrega a tela.
 * Só com a aba à vista, e mais devagar quando ninguém mexe nem chega mensagem. Cada pergunta entra na auditoria da API.
 */
export function useNovidades(versao: string | undefined) {
  const rota = useRouter();
  const naTela = useRef(versao);
  const movimento = useRef(0);
  useEffect(() => { naTela.current = versao; movimento.current = Date.now(); }, [versao]);
  useEffect(() => {
    const fim = new AbortController();
    let t: ReturnType<typeof setTimeout>;
    let ocupado = false;
    const perguntar = async () => {
      clearTimeout(t);
      if (ocupado || document.visibilityState !== 'visible') return;
      ocupado = true;
      try {
        const r = await fetch('/api/novidades', { cache: 'no-store', signal: AbortSignal.any([fim.signal, AbortSignal.timeout(25_000)]) });
        // Redirecionado: a sessão acabou, e recarregar leva ao login. Sem versão: a API está fora, e a tela fica como está.
        const nova = r.redirected ? '' : r.ok ? ((await r.json()) as { versao: string | null }).versao : null;
        if (nova !== null && nova !== naTela.current) rota.refresh();
      } catch { /* sem rede: tenta na próxima */ }
      ocupado = false;
      if (!fim.signal.aborted) t = setTimeout(perguntar, Date.now() - movimento.current > PARADA.depois ? PARADA.intervalo : NOVIDADES);
    };
    const mexeu = () => { movimento.current = Date.now(); };
    t = setTimeout(perguntar, NOVIDADES);
    document.addEventListener('visibilitychange', perguntar, { signal: fim.signal });
    for (const e of ['pointermove', 'keydown']) document.addEventListener(e, mexeu, { signal: fim.signal, passive: true });
    return () => { fim.abort(); clearTimeout(t); };
  }, [rota]);
}

/** Para páginas do servidor que só precisam se manter atuais. */
export function Reler() {
  useReler();
  return null;
}
