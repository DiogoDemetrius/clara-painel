'use client';

import { FileText, FileUp, Image as Foto, Mic, Paperclip, Play, SendHorizontal, X } from 'lucide-react';
import { type KeyboardEvent, useEffect, useEffectEvent, useRef, useState } from 'react';
import { toast } from 'sonner';
import { familia, MAX_ARQUIVOS, mostrarTamanho, recusaDoArquivo, type RegrasDeAnexo } from '@/dominio/anexos';
import { MAX_TEXTO } from '@/dominio/conversas';
import { Botao } from '../ui/botao';
import { Menu, MenuConteudo, MenuGatilho, MenuItem } from '../ui/menu';
import { abrirCaixa, enviar, escolher, escrever, esvaziar, tirar, urlDo, useCaixa } from './envios';
import { comecarGravacao, type EmCurso, Gravador } from './gravador';

const ehMidia = (t: string) => ['image', 'video'].includes(familia(t));

function Escolhido({ f, aoTirar }: { f: File; aoTirar: () => void }) {
  const tipo = familia(f.type);
  return (
    <li className="relative flex h-16 max-w-60 shrink-0 items-center gap-2.5 rounded-m border border-linha bg-fundo pr-9">
      {tipo === 'image'
        // eslint-disable-next-line @next/next/no-img-element -- prévia de um arquivo que ainda está no aparelho
        ? <img src={urlDo(f)} alt="" className="h-full w-16 rounded-l-m object-cover" />
        : <span className="grid h-full w-12 place-items-center rounded-l-m bg-rebaixo text-suave">{tipo === 'video' ? <Play aria-hidden className="size-5" /> : <FileText aria-hidden className="size-5" />}</span>}
      <span className="min-w-0 text-legenda"><span className="block truncate font-medium">{f.name}</span><span className="text-suave">{mostrarTamanho(f.size)}</span></span>
      <button type="button" aria-label={`Tirar ${f.name}`} onClick={aoTirar} className="absolute top-1 right-1 grid size-7 place-items-center rounded-full text-suave hover:bg-rebaixo hover:text-tinta"><X aria-hidden className="size-4" /></button>
    </li>
  );
}

type Props = { telefone: string; nome: string; pausada: boolean; anexos?: RegrasDeAnexo; aoEnviar: () => void };

/** Escreve ao paciente pelo WhatsApp da clínica. No celular, Enter pula a linha, como no WhatsApp. */
export function Compositor({ telefone, nome, pausada, anexos, aoEnviar }: Props) {
  const { rascunho, arquivos } = useCaixa(telefone);
  const campo = useRef<HTMLTextAreaElement>(null);
  const seletor = useRef<HTMLInputElement>(null);
  const [gravacao, setGravacao] = useState<EmCurso>();
  const montado = useRef(false);
  const [soltando, setSoltando] = useState(false);
  useEffect(() => abrirCaixa(telefone), [telefone]);
  // Veio com um texto pronto, da agenda: o cursor já fica no fim.
  useEffect(() => { const c = campo.current; if (c?.value) { c.focus({ preventScroll: true }); c.setSelectionRange(c.value.length, c.value.length); } }, [telefone]);

  const texto = rascunho.trim();
  const temAlgo = !!texto || arquivos.length > 0;
  function mandar() {
    if (!temAlgo) return;
    // O texto vai como legenda do primeiro arquivo.
    if (arquivos.length) arquivos.forEach((arquivo, i) => void enviar(telefone, { texto: i ? '' : texto, arquivo }));
    else void enviar(telefone, { texto });
    esvaziar(telefone);
    campo.current?.focus();
    aoEnviar();
  }
  function tecla(e: KeyboardEvent) {
    if (e.key !== 'Enter' || e.shiftKey || e.nativeEvent.isComposing || matchMedia('(pointer: coarse)').matches) return;
    e.preventDefault();
    mandar();
  }

  function juntar(lista: Iterable<File>) {
    const bons: File[] = [];
    for (const f of lista) {
      const recusa = arquivos.length + bons.length >= MAX_ARQUIVOS ? `Envie até ${MAX_ARQUIVOS} arquivos de cada vez.` : recusaDoArquivo(f, anexos!);
      if (recusa) { toast.error(recusa); continue; }
      bons.push(f);
    }
    if (bons.length) escolher(telefone, bons);
    campo.current?.focus();
  }
  function abrirSeletor(midia: boolean) {
    const s = seletor.current!;
    s.accept = anexos!.tipos.filter((t) => ehMidia(t) === midia && (midia || familia(t) !== 'audio')).join();
    s.click();
  }

  // Arrastar um arquivo para qualquer lugar da conversa.
  const arrastou = useEffectEvent((e: DragEvent) => {
    if (!anexos || gravacao || !e.dataTransfer?.types.includes('Files')) return;
    e.preventDefault(); // solto fora daqui, o navegador trocaria a página pelo arquivo
    if (e.type === 'drop') { setSoltando(false); juntar(e.dataTransfer.files); }
    else setSoltando(e.type === 'dragover' || !!e.relatedTarget);
  });
  useEffect(() => {
    const f = (e: DragEvent) => arrastou(e);
    const nomes = ['dragover', 'dragleave', 'drop'] as const;
    for (const n of nomes) window.addEventListener(n, f);
    return () => { for (const n of nomes) window.removeEventListener(n, f); };
  }, []);

  async function gravar() {
    const g = await comecarGravacao();
    if (typeof g === 'string') toast.error(g);
    else if (montado.current) setGravacao(g);
    else g.descartar(); // saiu da conversa antes de o navegador liberar o microfone
  }
  useEffect(() => { montado.current = true; return () => { montado.current = false; }; }, []);
  // Enviou, descartou ou trocou de conversa: o microfone desliga.
  useEffect(() => () => gravacao?.descartar(), [gravacao]);
  const voltar = () => { setGravacao(undefined); requestAnimationFrame(() => campo.current?.focus()); };

  const resta = MAX_TEXTO - rascunho.length;
  return (
    <form onSubmit={(e) => { e.preventDefault(); mandar(); }} className="z-20 bg-fundo px-3 pt-1 pb-3 max-md:sticky max-md:bottom-[calc(3.75rem+env(safe-area-inset-bottom))] md:px-6 md:pb-4">
      <div className="rounded-caixa border border-linha-forte bg-superficie shadow-baixa transition-colors has-[textarea:focus]:border-acao has-[textarea:focus]:ring-1 has-[textarea:focus]:ring-acao">
        {arquivos.length > 0 && !gravacao && (
          <ul aria-label="Arquivos para enviar" className="relative flex gap-2 overflow-x-auto px-3 pt-3 pb-1">{arquivos.map((f) => <Escolhido key={urlDo(f)} f={f} aoTirar={() => tirar(telefone, f)} />)}</ul>
        )}
        <div className="flex items-end gap-1 p-1">
          {gravacao ? <Gravador emCurso={gravacao} aoDescartar={voltar} aoEnviar={(g) => { void enviar(telefone, { texto: '', arquivo: g.arquivo, voz: g.duracao }); voltar(); aoEnviar(); }} /> : (
            <>
              {anexos && (
                <Menu>
                  <MenuGatilho asChild><Botao tipo="discreto" tamanho="icone" aria-label="Anexar" className="rounded-full"><Paperclip aria-hidden /></Botao></MenuGatilho>
                  <MenuConteudo side="top" align="start">
                    <MenuItem onSelect={() => abrirSeletor(true)}><Foto aria-hidden />Fotos e vídeos</MenuItem>
                    <MenuItem onSelect={() => abrirSeletor(false)}><FileText aria-hidden />Documento</MenuItem>
                  </MenuConteudo>
                </Menu>
              )}
              <textarea
                ref={campo}
                aria-label={`Mensagem para ${nome}`}
                aria-describedby="dica-do-envio"
                placeholder={arquivos.length ? 'Escreva uma legenda' : 'Escreva uma mensagem'}
                rows={1}
                maxLength={MAX_TEXTO}
                value={rascunho}
                onChange={(e) => escrever(telefone, e.target.value)}
                onKeyDown={tecla}
                onPaste={(e) => { if (anexos && e.clipboardData.files.length) { e.preventDefault(); juntar(e.clipboardData.files); } }}
                className="field-sizing-content max-h-40 min-w-0 flex-1 resize-none bg-transparent px-2 py-2.5 text-base text-tinta outline-none first:pl-3.5 placeholder:text-suave md:py-1.75 md:text-corpo md:leading-[1.375rem]"
              />
              {anexos && !temAlgo
                ? <Botao tipo="discreto" tamanho="icone" aria-label="Gravar áudio" onClick={() => void gravar()} className="rounded-full"><Mic aria-hidden /></Botao>
                : <Botao type="submit" tipo="principal" tamanho="icone" aria-label="Enviar" aria-disabled={!temAlgo || undefined} className="rounded-full"><SendHorizontal aria-hidden /></Botao>}
            </>
          )}
        </div>
      </div>
      {anexos && <input ref={seletor} type="file" multiple hidden onChange={(e) => { juntar([...e.target.files!]); e.target.value = ''; }} />}
      <p id="dica-do-envio" className="flex justify-between gap-3 px-3.5 text-legenda text-suave">
        {!pausada && <span className="pt-1.5">Se você responder, a Clara para nesta conversa.</span>}
        <span className="sr-only">Enter envia. Shift + Enter pula a linha.</span>
        {resta < 300 && <span className="ml-auto shrink-0 pt-1.5">Restam {resta}</span>}
      </p>
      {soltando && (
        <div className="pointer-events-none absolute inset-3 z-30 grid animate-surgir place-items-center rounded-gg border-2 border-dashed border-acao bg-acao-suave text-secao font-semibold text-acao">
          <span className="flex items-center gap-2.5"><FileUp aria-hidden className="size-5" />Solte aqui para anexar</span>
        </div>
      )}
    </form>
  );
}
