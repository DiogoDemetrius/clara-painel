'use client';

import { CircleCheck, CirclePause, MessageCircleReply, MessagesSquare, Search, SearchX, UserRound, X } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { listarConversas } from '@/app/(painel)/conversas/acoes';
import { naClinica } from '@/dominio/agenda';
import { pausadaAgora, previaDaMensagem, quandoNaLista } from '@/dominio/conversas';
import { SEM_CONEXAO } from '@/dominio/resultado';
import { mostrarTelefone } from '@/dominio/telefone';
import type { ConversaDaLista } from '@/servidor/conversas';
import { cn } from '../cn';
import { useAvisos } from '../ao-vivo';
import { useAgora, useReler } from '../tempo';
import { Avatar, EstadoVazio, Recado } from '../ui/basicos';
import { Botao } from '../ui/botao';
import { EsqueletoDosItens } from './esqueleto';

const PAGINA = 50;
const MAXIMO = 200;
type Lido = { itens?: ConversaDaLista[]; falha?: string };
type Mostrar = 'todas' | 'aguardando' | 'pausadas';
const MOSTRAR: [Mostrar, string][] = [['todas', 'Todas'], ['aguardando', 'Aguardando'], ['pausadas', 'Pausadas']];
type Props = { inicial: Lido; fuso: string; agora: number; relogioParado: boolean };

export function Lista({ inicial, fuso, agora: doServidor, relogioParado }: Props) {
  const agora = useAgora(doServidor, relogioParado);
  const hoje = naClinica(agora, fuso).data;
  const rota = useRouter();
  useReler();
  useAvisos((a) => a.tipo === 'conversa');
  const [busca, setBusca] = useState('');
  const [mostrar, setMostrar] = useState<Mostrar>('todas');
  const [limite, setLimite] = useState(PAGINA);
  const [lido, setLido] = useState<Lido & { chave: string }>();

  const termo = busca.trim();
  const chave = JSON.stringify([termo, mostrar, limite]);
  const padrao = !termo && mostrar === 'todas' && limite === PAGINA;
  // `inicial` muda quando a página é relida: a lista filtrada acompanha.
  useEffect(() => {
    if (padrao) return;
    let valendo = true;
    const t = setTimeout(async () => {
      const r = await listarConversas({ busca: termo, pausadas: mostrar === 'pausadas', aguardando: mostrar === 'aguardando', limite }).catch(() => SEM_CONEXAO);
      if (valendo) setLido({ chave, ...(r.ok ? { itens: r.itens } : { falha: r.erro }) });
    }, 300);
    return () => { valendo = false; clearTimeout(t); };
  }, [chave, inicial, limite, mostrar, padrao, termo]);

  const atual: Lido | undefined = padrao ? inicial : lido;
  const carregando = !padrao && lido?.chave !== chave;
  const itens = atual?.itens?.filter((c) => mostrar === 'todas' || carregando || pausadaAgora(c, agora));
  const limpar = () => { setBusca(''); setMostrar('todas'); setLimite(PAGINA); };

  return (
    <>
      <header className="grid gap-3 px-4 pt-4 pb-3 md:pt-5">
        <h1 className="text-titulo font-semibold">Conversas</h1>
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-suave" aria-hidden />
          <input
            type="search"
            aria-label="Buscar por nome ou telefone"
            placeholder="Nome ou telefone"
            autoComplete="off"
            maxLength={80}
            value={busca}
            onChange={(e) => { setBusca(e.target.value); setLimite(PAGINA); }}
            className="h-9 w-full rounded-p border border-linha-forte bg-superficie pr-10 pl-9 text-corpo placeholder:text-suave max-md:h-11 max-md:text-base [&::-webkit-search-cancel-button]:hidden"
          />
          {busca && <button type="button" aria-label="Limpar busca" onClick={() => setBusca('')} className="absolute inset-y-0 right-0 grid w-10 place-items-center rounded-p text-suave hover:text-tinta"><X className="size-4" aria-hidden /></button>}
        </div>
        <div role="group" aria-label="Mostrar" className="grid grid-cols-[1fr_1.35fr_1.15fr] rounded-m bg-rebaixo p-0.75">
          {MOSTRAR.map(([v, texto]) => (
            <button key={v} type="button" aria-pressed={mostrar === v} onClick={() => { setMostrar(v); setLimite(PAGINA); }} className={cn('h-7.5 rounded-p transition-colors max-md:h-10', mostrar === v ? 'bg-superficie font-medium shadow-baixa' : 'text-suave hover:text-tinta')}>
              {texto}
            </button>
          ))}
        </div>
      </header>
      <div className="relative min-h-0 flex-1 overflow-y-auto border-t border-linha" aria-busy={carregando}>
        <p role="status" className="sr-only">{!carregando && !padrao && itens ? `${itens.length} ${itens.length === 1 ? 'conversa' : 'conversas'}` : ''}</p>
        {!atual ? <EsqueletoDosItens /> : atual.falha ? (
          <div className="grid justify-items-start gap-3 p-4"><Recado>{atual.falha}</Recado><Botao onClick={() => rota.refresh()}>Tentar de novo</Botao></div>
        ) : itens?.length ? (
          <>
            <ul className={cn('transition-opacity', carregando && 'opacity-55')}>
              {itens.map((c) => <Item key={c.ref} conversa={c} hoje={hoje} agora={agora} />)}
            </ul>
            {atual.itens!.length >= limite && (
              <div className="p-4 text-center">
                {limite < MAXIMO ? <Botao ocupado={carregando} onClick={() => setLimite(Math.min(limite * 2, MAXIMO))}>Mostrar mais</Botao> : <p className="text-legenda text-suave">Para achar conversas mais antigas, use a busca.</p>}
              </div>
            )}
          </>
        ) : carregando ? <EsqueletoDosItens /> : termo ? (
          <EstadoVazio icone={SearchX} titulo="Não achei ninguém" acao={<Botao onClick={limpar}>Limpar busca</Botao>}>Tente só o primeiro nome ou os últimos números do telefone.</EstadoVazio>
        ) : mostrar === 'aguardando' ? (
          <EstadoVazio icone={CircleCheck} titulo="Ninguém esperando">Quando um paciente escrever em uma conversa pausada, ele aparece aqui.</EstadoVazio>
        ) : mostrar === 'pausadas' ? (
          <EstadoVazio icone={CirclePause} titulo="Nenhuma pausada">A Clara está atendendo todas as conversas.</EstadoVazio>
        ) : (
          <EstadoVazio icone={MessagesSquare} titulo="Nenhuma conversa ainda">Quando alguém escrever para a clínica, a conversa aparece aqui.</EstadoVazio>
        )}
      </div>
    </>
  );
}

function Item({ conversa: c, hoje, agora }: { conversa: ConversaDaLista; hoje: string; agora: number }) {
  const rota = `/conversas/${c.ref}`;
  const aberta = usePathname() === rota;
  const telefone = mostrarTelefone(c.telefone);
  const pausada = pausadaAgora(c, agora);
  const aguardando = pausada && c.aguardando_equipe;
  return (
    <li className="border-b border-linha">
      <Link href={rota} scroll={false} prefetch={false} aria-current={aberta ? 'page' : undefined} className={cn('flex min-h-17 items-center gap-3 px-4 py-3 -outline-offset-2! transition-colors', aberta ? 'bg-acao-suave' : 'hover:bg-rebaixo')}>
        {c.nome ? <Avatar nome={c.nome} /> : <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-full bg-rebaixo text-suave"><UserRound className="size-4.5" /></span>}
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline gap-2">
            <span className="min-w-0 flex-1 truncate font-medium">{c.nome ?? telefone}</span>
            {c.ultima_mensagem_em && <span className={cn('text-legenda', aberta ? 'text-tinta' : 'text-suave')}>{quandoNaLista(c.ultima_mensagem_em, hoje)}</span>}
          </span>
          <span className={cn('block truncate text-legenda', aguardando ? 'font-medium text-tinta' : aberta ? 'text-tinta' : 'text-suave')}>
            {c.ultima_mensagem ? previaDaMensagem(c.ultima_mensagem) : 'Nenhuma mensagem ainda'}
          </span>
          {pausada && (
            <span className="flex items-center gap-1.5 text-legenda font-medium text-alerta">
              {aguardando ? <><MessageCircleReply className="size-3.5 shrink-0" aria-hidden /><span className="truncate">Esperando a equipe</span></>
                : <><CirclePause className="size-3.5 shrink-0" aria-hidden /><span className="truncate">Pausada{c.pausada_ate && ` até ${c.pausada_ate.slice(11, 16)}`}</span></>}
            </span>
          )}
        </span>
      </Link>
    </li>
  );
}
