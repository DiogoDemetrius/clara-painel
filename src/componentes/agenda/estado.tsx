import { Ban, Check, CircleDashed, type LucideIcon, RefreshCw, UserCheck, UserX } from 'lucide-react';
import type { CSSProperties } from 'react';
import { type Estado, TEXTO_DO_ESTADO } from '@/dominio/agenda';
import { type Medico } from '@/dominio/clinica';
import { corDoMedico } from '@/dominio/cores';
import { cn } from '../cn';

export const ICONES: Record<Estado, LucideIcon> = { confirmada: Check, aguardando: CircleDashed, remarcada: RefreshCw, compareceu: UserCheck, faltou: UserX, cancelada: Ban };

export function EstadoDaConsulta({ estado, curto, className }: { estado: Estado; curto?: boolean; className?: string }) {
  const Icone = ICONES[estado];
  const cor = estado === 'confirmada' || estado === 'compareceu' ? 'text-acao' : estado === 'faltou' ? 'text-perigo' : 'text-suave';
  const texto = curto && estado === 'aguardando' ? 'Aguardando' : curto && estado === 'remarcada' ? 'Remarcada' : TEXTO_DO_ESTADO[estado];
  return <span className={cn('inline-flex items-center gap-1.5 whitespace-nowrap', cor, className)}><Icone className="size-4 shrink-0" strokeWidth={2} aria-hidden />{texto}</span>;
}

/** Cores do médico como variáveis, para usar em classes como bg-(--m-fundo). */
export function coresDe(medicos: Pick<Medico, 'id'>[], id: string) {
  const posicao = medicos.findIndex((m) => m.id === id);
  // Médico desativado: some da lista e fica sem cor própria.
  if (posicao < 0) return { '--m-fundo': 'var(--rebaixo)', '--m-texto': 'var(--suave)', '--m-borda': 'var(--linha-forte)', '--m-ponto': 'var(--linha-forte)' } as CSSProperties;
  const n = corDoMedico(posicao);
  return { '--m-fundo': `var(--medico-${n}-fundo)`, '--m-texto': `var(--medico-${n}-texto)`, '--m-borda': `var(--medico-${n}-borda)`, '--m-ponto': `var(--medico-${n}-ponto)` } as CSSProperties;
}
export const Ponto = ({ className }: { className?: string }) => <span aria-hidden className={cn('size-2.5 shrink-0 rounded-full bg-(--m-ponto)', className)} />;
