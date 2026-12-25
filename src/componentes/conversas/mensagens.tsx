'use client';

import { ArrowDown, Check, CheckCheck, Clock, Paperclip, TriangleAlert } from 'lucide-react';
import { Fragment, type RefObject, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { mensagensAnteriores, reenviarMensagem } from '@/app/(painel)/conversas/acoes';
import { horaDe, nomeDoDia } from '@/dominio/agenda';
import { comNegrito, falasPorDia, juntarMensagens, type MensagemNaTela, PAGINA_DE_MENSAGENS, partesDaMensagem } from '@/dominio/conversas';
import { cn } from '../cn';
import { Botao } from '../ui/botao';
import { useAcao } from '../usar-acao';
import { Arquivo } from './arquivo';
import { descartar, enviar, type Pendente, urlDo, useCaixa } from './envios';

const balao = 'w-fit max-w-[85%] rounded-g px-3.5 py-2.5 wrap-anywhere whitespace-pre-wrap md:max-w-[34rem]';
const daClinica = 'justify-self-end rounded-br-[4px]';
const daEquipe = cn(daClinica, 'bg-acao text-acao-sobre');

const SITUACAO = {
  enviando: { texto: 'Enviando', icone: Clock, cor: '' },
  enviada: { texto: 'Enviada', icone: Check, cor: '' },
  entregue: { texto: 'Entregue', icone: CheckCheck, cor: '' },
  lida: { texto: 'Lida', icone: CheckCheck, cor: 'text-acao' },
} as const;

function quem(m: MensagemNaTela) {
  if (m.autor === 'paciente') return 'Paciente';
  if (m.autor === 'clara') return 'Clara';
  if (m.autor === 'sistema') return 'Lembrete automático';
  return m.origem === 'celular' ? 'Equipe, pelo celular' : (m.quem ?? 'Equipe');
}

function Texto({ children }: { children: string }) {
  return comNegrito(children).map((x, n) => (n % 2 ? <strong key={n} className="font-semibold">{x}</strong> : <Fragment key={n}>{x}</Fragment>));
}
function Conteudo({ m, arquivos }: { m: MensagemNaTela; arquivos: string }) {
  if (m.arquivo) {
    const legenda = m.arquivo.legenda?.trim();
    // No áudio do paciente, o texto é a transcrição.
    const audio = m.tipo === 'audio' && !legenda;
    const escrito = audio ? m.texto.trim() : legenda;
    return (
      <>
        <Arquivo a={m.arquivo} src={`${arquivos}/${m.id}`} />
        {escrito && <span className={cn('mt-1.5 block', audio && 'text-legenda')}>{audio && <span className="sr-only">Transcrição: </span>}<Texto>{escrito}</Texto></span>}
      </>
    );
  }
  return partesDaMensagem(m).map((p, n) => p.tipo === 'anexo'
    ? <span key={n} className={cn('flex items-center gap-1.5', m.autor === 'paciente' && 'text-suave')}><Paperclip className="size-3.5 shrink-0" aria-hidden />{p.texto}</span>
    : <span key={n} className="block"><Texto>{p.texto}</Texto></span>);
}

function Falhou({ motivo, ocupado, aoTentar, aoDescartar }: { motivo: string; ocupado?: boolean; aoTentar: () => void; aoDescartar?: () => void }) {
  return (
    <div role="alert" className="flex max-w-[85%] flex-wrap items-center justify-end gap-x-1 justify-self-end text-legenda text-perigo md:max-w-[34rem]">
      <span className="flex items-start gap-1.5"><TriangleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden />Não enviada. {motivo}</span>
      <Botao tipo="discreto" className="-mr-2 h-8 px-2 text-legenda max-md:h-11" ocupado={ocupado} onClick={aoTentar}>Tentar de novo</Botao>
      {aoDescartar && <Botao tipo="discreto" className="-mr-2 h-8 px-2 text-legenda max-md:h-11" onClick={aoDescartar}>Descartar</Botao>}
    </div>
  );
}

function Fala({ mensagens, telefone, arquivos }: { mensagens: MensagemNaTela[]; telefone: string; arquivos: string }) {
  const { ocupado, executar } = useAcao();
  const m = mensagens[0]!;
  const ultima = mensagens.at(-1)!;
  const paciente = m.autor === 'paciente';
  const s = ultima.situacao && ultima.situacao !== 'falhou' ? SITUACAO[ultima.situacao] : undefined;
  return (
    <li className="grid grid-cols-1 gap-1">
      <span className={cn('text-legenda text-suave', paciente ? 'sr-only' : 'justify-self-end')}>{quem(m)}<span className="sr-only">: </span></span>
      {mensagens.map((x) => (
        <Fragment key={x.id}>
          <div className={cn(balao, paciente ? 'rounded-bl-[4px] border border-linha bg-superficie' : m.autor === 'equipe' ? daEquipe : cn(daClinica, 'bg-acao-suave'))}><Conteudo m={x} arquivos={arquivos} /></div>
          {x.situacao === 'falhou' && <Falhou motivo={x.motivo ?? ''} ocupado={ocupado} aoTentar={() => executar(() => reenviarMensagem(telefone, x.id), () => {})} />}
        </Fragment>
      ))}
      <span className={cn('flex items-center gap-1 text-legenda text-suave', !paciente && 'justify-self-end')}>
        <time dateTime={ultima.em}>{horaDe(ultima.em)}</time>
        {s && <s.icone role="img" aria-label={s.texto} className={cn('size-4', s.cor)} />}
      </span>
    </li>
  );
}

function Enviando({ p, telefone }: { p: Pendente; telefone: string }) {
  return (
    <li className="grid grid-cols-1 gap-1">
      <div className={cn(balao, daEquipe)}><span className="sr-only">Você: </span>{p.arquivo && <Arquivo a={{ nome: p.arquivo.name, mime: p.arquivo.type, tamanho: p.arquivo.size, duracao: p.voz ?? null, legenda: null }} src={urlDo(p.arquivo)} />}{p.texto && <span className={cn('block', p.arquivo && 'mt-1.5')}><Texto>{p.texto}</Texto></span>}</div>
      {p.erro
        ? <Falhou motivo={p.erro} aoTentar={() => void enviar(telefone, p, p.idCliente)} aoDescartar={() => descartar(telefone, p)} />
        : <span className="flex items-center justify-self-end text-legenda text-suave"><Clock role="img" aria-label="Enviando" className="size-4" /></span>}
    </li>
  );
}

export type Rolagem = { irAoFim: () => void };
type Props = { telefone: string; /** Endereço dos arquivos desta conversa. */ arquivos: string; mensagens: MensagemNaTela[]; respondendo: boolean; hoje: string; rolagem: RefObject<Rolagem | null> };

/** Paciente à esquerda, clínica à direita, como no WhatsApp. A equipe tem a cor forte; a Clara, a suave. */
export function Mensagens({ telefone, arquivos, mensagens, respondendo, hoje, rolagem }: Props) {
  const area = useRef<HTMLDivElement>(null);
  const fim = useRef<HTMLDivElement>(null);
  const noFim = useRef(true);
  const altura = useRef<{ topo: number; total: number }>(undefined);
  const [abaixo, setAbaixo] = useState(false);
  const { ocupado, executar } = useAcao();
  const pendentes = useCaixa(telefone).pendentes;

  // As mais antigas, já carregadas, continuam na tela quando chega mensagem nova.
  const [lido, setLido] = useState({ de: mensagens, vistas: mensagens, temMais: mensagens.length >= PAGINA_DE_MENSAGENS });
  if (lido.de !== mensagens) setLido({ ...lido, de: mensagens, vistas: juntarMensagens(lido.vistas, mensagens) });
  const { vistas, temMais } = lido;
  const naFila = pendentes.filter((p) => !p.id || !vistas.some((m) => m.id === p.id));

  const caixa = () => (getComputedStyle(area.current!).overflowY === 'auto' ? area.current! : document.documentElement);
  const irAoFim = () => { noFim.current = true; setAbaixo(false); fim.current?.scrollIntoView({ block: 'end' }); };
  useImperativeHandle(rolagem, () => ({ irAoFim }));

  function carregarAnteriores() {
    executar(() => mensagensAnteriores(telefone, vistas[0]!.id), (r) => {
      const c = caixa();
      altura.current = { topo: c.scrollTop, total: c.scrollHeight };
      setLido((l) => ({ ...l, vistas: [...r.mensagens.filter((m) => m.id < l.vistas[0]!.id), ...l.vistas], temMais: r.mensagens.length >= PAGINA_DE_MENSAGENS }));
      if (!r.mensagens.length) toast('Não há mensagens mais antigas.');
    });
  }
  // Ao pôr mensagens em cima, o que a pessoa lia fica no lugar.
  const primeira = vistas[0]?.id;
  useLayoutEffect(() => {
    if (!altura.current) return;
    const c = caixa();
    c.scrollTop = altura.current.topo + c.scrollHeight - altura.current.total;
    altura.current = undefined;
  }, [primeira]);

  // Abre na última mensagem e acompanha as novas, a não ser que a pessoa esteja lendo mais acima.
  const ultima = vistas.at(-1)?.id;
  const naTela = useRef(ultima);
  useLayoutEffect(() => {
    if (noFim.current) fim.current?.scrollIntoView({ block: 'end' });
    else if (naTela.current !== ultima) setAbaixo(true);
    naTela.current = ultima;
  }, [ultima, naFila.length, respondendo]);
  useEffect(() => {
    const o = new IntersectionObserver(([e]) => { noFim.current = e!.isIntersecting; if (e!.isIntersecting) setAbaixo(false); }, { rootMargin: '0px 0px 120px' });
    o.observe(fim.current!);
    // O campo de resposta cresceu: a última mensagem continua à vista.
    const r = new ResizeObserver(() => { if (noFim.current) fim.current?.scrollIntoView({ block: 'end' }); });
    r.observe(area.current!);
    return () => { o.disconnect(); r.disconnect(); };
  }, []);

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <div ref={area} role="region" aria-label="Mensagens" tabIndex={0} className="relative min-h-0 flex-1 px-4 -outline-offset-2! md:overflow-y-auto md:px-6">
        {temMais && <div className="pt-5 text-center"><Botao ocupado={ocupado} onClick={carregarAnteriores}>Ver mensagens anteriores</Botao></div>}
        {falasPorDia(vistas).map((d) => (
          <section key={d.data} aria-label={nomeDoDia(d.data, hoje)}>
            <h2 className="pt-6 pb-3 text-center text-legenda font-medium text-suave first-letter:uppercase">{nomeDoDia(d.data, hoje)}</h2>
            <ol className="grid grid-cols-1 gap-4">{d.falas.map((f) => <Fala key={f.mensagens[0]!.id} mensagens={f.mensagens} telefone={telefone} arquivos={arquivos} />)}</ol>
          </section>
        ))}
        {naFila.length > 0 && <ol aria-label="Enviando" className="grid grid-cols-1 gap-3 pt-4">{naFila.map((p) => <Enviando key={p.idCliente} p={p} telefone={telefone} />)}</ol>}
        <p role="status" className={cn(respondendo && 'flex items-center justify-end gap-2 pt-4 text-legenda text-suave')}>
          {respondendo && <><span aria-hidden className="flex gap-1">{[0, 1, 2].map((i) => <span key={i} className="size-1.5 animate-pulsar rounded-full bg-acao" style={{ animationDelay: `${i * 200}ms` }} />)}</span>A Clara está respondendo</>}
        </p>
        <div ref={fim} className="h-6 scroll-mb-48 md:scroll-mb-0" />
      </div>
      {abaixo && <Botao onClick={irAoFim} className="bottom-3 left-1/2 -translate-x-1/2 shadow-alta max-md:fixed max-md:bottom-40 md:absolute"><ArrowDown aria-hidden />Mensagem nova</Botao>}
    </div>
  );
}
