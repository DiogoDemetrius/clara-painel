'use client';

import { CirclePause, CirclePlay } from 'lucide-react';
import { toast } from 'sonner';
import { liberarConversa, pausarConversa } from '@/app/(painel)/conversas/acoes';
import { Botao } from '../ui/botao';
import { useAcao } from '../usar-acao';

const liberada = (nome: string) => () => toast.success(`A Clara voltou a atender ${nome}`);

export function BotaoDeLiberar({ telefone, nome }: { telefone: string; nome: string }) {
  const { ocupado, executar } = useAcao();
  return <Botao ocupado={ocupado} aria-label={`Liberar ${nome}`} onClick={() => executar(() => liberarConversa(telefone), liberada(nome))}>Liberar</Botao>;
}

/** Tira a Clara da conversa ou devolve. É um botão só, para o foco do teclado não se perder na troca. */
export function BotaoDeAtendimento({ telefone, nome, pausada }: { telefone: string; nome: string; pausada: boolean }) {
  const { ocupado, executar } = useAcao();
  const trocar = () =>
    pausada
      ? executar(() => liberarConversa(telefone), liberada(nome))
      : executar(() => pausarConversa(telefone), (r) => toast.success('Clara pausada nesta conversa', { description: `Ela volta sozinha após ${r.minutos} minutos sem resposta da equipe.` }));
  return (
    <Botao tipo={pausada ? 'principal' : 'neutro'} ocupado={ocupado} onClick={trocar}>
      {!ocupado && (pausada ? <CirclePlay aria-hidden /> : <CirclePause aria-hidden />)}
      <span>{pausada ? 'Liberar' : 'Pausar'}<span className="max-md:sr-only"> Clara</span></span>
    </Botao>
  );
}
