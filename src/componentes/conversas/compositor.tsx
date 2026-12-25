'use client';

import { SendHorizontal } from 'lucide-react';
import { type KeyboardEvent, useEffect, useRef } from 'react';
import { MAX_TEXTO } from '@/dominio/conversas';
import { cn } from '../cn';
import { Botao } from '../ui/botao';
import { abrirCaixa, enviar, escrever, useCaixa } from './envios';

/** Escreve ao paciente pelo WhatsApp da clínica. No celular, Enter pula a linha, como no WhatsApp. */
export function Compositor({ telefone, nome, pausada, aoEnviar }: { telefone: string; nome: string; pausada: boolean; aoEnviar: () => void }) {
  const { rascunho } = useCaixa(telefone);
  const campo = useRef<HTMLTextAreaElement>(null);
  useEffect(() => abrirCaixa(telefone), [telefone]);
  // Veio com um texto pronto, da agenda: o cursor já fica no fim.
  useEffect(() => { const c = campo.current; if (c?.value) { c.focus({ preventScroll: true }); c.setSelectionRange(c.value.length, c.value.length); } }, [telefone]);

  const texto = rascunho.trim();
  function mandar() {
    if (!texto) return;
    void enviar(telefone, texto);
    escrever(telefone, '');
    campo.current?.focus();
    aoEnviar();
  }
  function tecla(e: KeyboardEvent) {
    if (e.key !== 'Enter' || e.shiftKey || e.nativeEvent.isComposing || matchMedia('(pointer: coarse)').matches) return;
    e.preventDefault();
    mandar();
  }
  const resta = MAX_TEXTO - rascunho.length;
  return (
    <form onSubmit={(e) => { e.preventDefault(); mandar(); }} className="z-20 border-t border-linha bg-fundo px-4 py-3 max-md:sticky max-md:bottom-[calc(3.75rem+env(safe-area-inset-bottom))] md:px-6">
      <div className="flex items-end gap-2">
        <textarea
          ref={campo}
          aria-label={`Mensagem para ${nome}`}
          aria-describedby="dica-do-envio"
          placeholder="Escreva uma mensagem"
          rows={1}
          maxLength={MAX_TEXTO}
          value={rascunho}
          onChange={(e) => escrever(telefone, e.target.value)}
          onKeyDown={tecla}
          className="field-sizing-content max-h-40 min-h-11 min-w-0 flex-1 resize-none rounded-g border border-linha-forte bg-superficie px-3.5 py-2.5 text-base text-tinta placeholder:text-suave md:text-corpo md:leading-[1.375rem]"
        />
        <Botao type="submit" tipo="principal" aria-label="Enviar" aria-disabled={!texto || undefined} className="size-11 p-0"><SendHorizontal aria-hidden /></Botao>
      </div>
      <p id="dica-do-envio" className="mt-1.5 flex justify-between gap-3 text-legenda text-suave">
        <span className={cn(pausada && 'max-md:hidden')}>{pausada ? 'Enter envia. Shift + Enter pula a linha.' : 'A Clara está atendendo. Se você responder, ela para nesta conversa.'}</span>
        {resta < 300 && <span className="shrink-0">Restam {resta}</span>}
      </p>
    </form>
  );
}
