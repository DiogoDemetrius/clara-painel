'use client';

import { type PointerEvent as EventoDePonteiro, type RefObject, useRef, useState } from 'react';
import { toast } from 'sonner';
import { horariosLivres } from '@/app/(painel)/agenda/acoes';
import { type Consulta, horarioMaisProximo } from '@/dominio/agenda';
import { SEM_CONEXAO } from '@/dominio/resultado';

type Livre = { inicio: string };
export type ColunaDaGrade = { chave: string; medicoId: string; data: string };
export type Arraste = { consulta: Consulta; x: number; y: number; largura: number; altura: number; livres?: Record<string, Livre[]>; alvo?: { coluna: string; inicio: string } };

const INICIO = 6; // px antes de virar arraste: abaixo disso é clique
const BORDA = 56;

type Opcoes = {
  rolagem: RefObject<HTMLElement | null>;
  colunas: ColunaDaGrade[];
  faixaDe: number;
  px: number;
  duracao: (medicoId: string) => number;
  dataPermitida: (medicoId: string, data: string) => boolean;
  aoSoltar: (c: Consulta, inicio: string) => void;
};

/** Arrastar para remarcar, com mouse ou caneta. Só encaixa em horário livre do mesmo médico; Esc desiste. */
export function useArraste(o: Opcoes) {
  const [arraste, setArraste] = useState<Arraste>();
  const arrastou = useRef(false);

  function pegar(e: EventoDePonteiro<HTMLElement>, consulta: Consulta) {
    arrastou.current = false;
    if (e.button !== 0 || e.pointerType === 'touch') return;
    const caixa = e.currentTarget.getBoundingClientRect();
    const origem = { x: e.clientX, y: e.clientY };
    const pega = { x: e.clientX - caixa.left, y: e.clientY - caixa.top };
    const minhas = o.colunas.filter((c) => c.medicoId === consulta.medico_id && o.dataPermitida(c.medicoId, c.data));
    let atual: Arraste | undefined;
    let quadro = 0;
    let ponteiro = origem;

    const alvoEm = (): Arraste['alvo'] => {
      if (!atual?.livres) return undefined;
      const topo = ponteiro.y - pega.y;
      for (const c of minhas) {
        const el = o.rolagem.current?.querySelector(`[data-coluna="${c.chave}"]`);
        const r = el?.getBoundingClientRect();
        if (!r || ponteiro.x < r.left || ponteiro.x >= r.right) continue;
        const h = horarioMaisProximo(atual.livres[c.data] ?? [], o.faixaDe + (topo - r.top) / o.px, o.duracao(c.medicoId));
        return h && { coluna: c.chave, inicio: h.inicio };
      }
      return undefined;
    };
    const desenhar = () => {
      if (!atual) return;
      atual = { ...atual, x: ponteiro.x - pega.x, y: ponteiro.y - pega.y, alvo: alvoEm() };
      setArraste(atual);
    };
    /** Rola sozinha quando o ponteiro chega perto da borda da grade. */
    const rolar = () => {
      const el = o.rolagem.current;
      if (!el || !atual) return;
      const r = el.getBoundingClientRect();
      const passo = (v: number, de: number, ate: number) => (v < de + BORDA ? -10 : v > ate - BORDA ? 10 : 0);
      const antes = [el.scrollTop, el.scrollLeft];
      el.scrollBy(passo(ponteiro.x, r.left + BORDA, r.right), passo(ponteiro.y, r.top + BORDA, r.bottom));
      if (el.scrollTop !== antes[0] || el.scrollLeft !== antes[1]) desenhar();
      quadro = requestAnimationFrame(rolar);
    };
    const comecar = () => {
      arrastou.current = true;
      atual = { consulta, x: 0, y: 0, largura: caixa.width, altura: caixa.height };
      quadro = requestAnimationFrame(rolar);
      document.body.style.cursor = 'grabbing';
      horariosLivres(consulta.medico_id, minhas.map((c) => c.data)).catch(() => SEM_CONEXAO).then((r) => {
        if (!atual) return;
        if (!r.ok) { terminar(); toast.error(r.erro); return; }
        atual = { ...atual, livres: Object.fromEntries(r.dias.map((d) => [d.data, d.horarios])) };
        desenhar();
      });
    };
    const mover = (ev: PointerEvent) => {
      ponteiro = { x: ev.clientX, y: ev.clientY };
      if (!atual && Math.hypot(ponteiro.x - origem.x, ponteiro.y - origem.y) > INICIO) comecar();
      desenhar();
    };
    const terminar = () => {
      cancelAnimationFrame(quadro);
      controle.abort();
      document.body.style.cursor = '';
      atual = undefined;
      setArraste(undefined);
    };
    const soltar = () => {
      const fim = atual;
      terminar();
      if (!fim) return;
      if (fim.alvo) o.aoSoltar(consulta, fim.alvo.inicio);
      else toast.info(fim.livres ? 'Solte sobre um horário livre, destacado na agenda.' : 'Os horários ainda estavam carregando. Tente de novo.');
    };
    const controle = new AbortController();
    const { signal } = controle;
    window.addEventListener('pointermove', mover, { signal });
    window.addEventListener('pointerup', soltar, { signal });
    window.addEventListener('pointercancel', terminar, { signal });
    window.addEventListener('blur', terminar, { signal });
    window.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') terminar(); }, { signal });
  }

  /** O navegador ainda dispara um clique depois de soltar: esse não abre a consulta. */
  const foiArraste = () => arrastou.current;
  return { arraste, pegar, foiArraste };
}
