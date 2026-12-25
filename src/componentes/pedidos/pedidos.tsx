'use client';

import { Check, MessagesSquare, ShieldCheck } from 'lucide-react';
import Link from 'next/link';
import { type FormEvent, useState } from 'react';
import { toast } from 'sonner';
import { atenderPedido } from '@/app/(painel)/pedidos/acoes';
import { diaPorExtenso, quandoCurto } from '@/dominio/agenda';
import { MAX_NOTA, ORIENTACAO, type Pedido, TEXTO_DO_PEDIDO, textoDoPrazo } from '@/dominio/conversas';
import { mostrarTelefone } from '@/dominio/telefone';
import { cn } from '../cn';
import { CopiarTelefone } from '../telefone';
import { useAvisos } from '../ao-vivo';
import { useReler } from '../tempo';
import { Cabecalho, EstadoVazio, Recado } from '../ui/basicos';
import { Botao } from '../ui/botao';
import { TextoLongo } from '../ui/campo';
import { Dialogo } from '../ui/dialogo';
import { useAcao } from '../usar-acao';
import { CorrigirNome } from './corrigir';
import { ExcluirDados } from './excluir';

export type PedidoNaTela = Pedido & { ref: string };

export function Pedidos({ itens, atendidos, hoje }: { itens: PedidoNaTela[]; atendidos: boolean; hoje: string }) {
  const [atendendo, setAtendendo] = useState<PedidoNaTela>();
  useReler(!!atendendo);
  useAvisos((a) => a.tipo === 'pedido', !!atendendo);
  return (
    <div className="px-4 pb-10 md:px-6">
      <Cabecalho titulo="Pedidos LGPD">
        <nav aria-label="Mostrar" className="grid grid-cols-2 rounded-m bg-rebaixo p-0.75 max-md:w-full">
          {[false, true].map((v) => (
            <Link key={String(v)} href={v ? '/pedidos?ver=atendidos' : '/pedidos'} aria-current={atendidos === v ? 'page' : undefined} className={cn('grid h-7.5 place-items-center rounded-p px-3.5 transition-colors max-md:h-10', atendidos === v ? 'bg-superficie font-medium shadow-baixa' : 'text-suave hover:text-tinta')}>
              {v ? 'Atendidos' : 'Abertos'}
            </Link>
          ))}
        </nav>
      </Cabecalho>
      {!atendidos && itens.length > 0 && <p className="-mt-2 mb-5 max-w-prose text-pretty text-suave">Pacientes que pediram algo sobre os próprios dados. A lei dá 15 dias para responder.</p>}
      {!itens.length ? (
        <div className="rounded-g border border-linha bg-superficie">
          <EstadoVazio icone={ShieldCheck} titulo={atendidos ? 'Nada por aqui ainda' : 'Tudo respondido'}>
            {atendidos ? 'Os pedidos atendidos ficam guardados aqui, com a nota de quem respondeu.' : 'Quando um paciente pedir algo sobre os próprios dados, o pedido aparece aqui com o prazo.'}
          </EstadoVazio>
        </div>
      ) : (
        <ul className="grid gap-3">
          {itens.map((p) => (atendidos ? <Atendido key={p.id} pedido={p} hoje={hoje} /> : <Aberto key={p.id} pedido={p} hoje={hoje} aoAtender={() => setAtendendo(p)} />))}
        </ul>
      )}
      {atendendo && <Atender pedido={atendendo} aoFechar={() => setAtendendo(undefined)} />}
    </div>
  );
}

function Aberto({ pedido: p, hoje, aoAtender }: { pedido: PedidoNaTela; hoje: string; aoAtender: () => void }) {
  const prazo = textoDoPrazo(p.prazo, hoje);
  const corrige = p.tipo === 'correcao' && !!p.nome;
  const tom = prazo.dias < 0 ? 'bg-perigo-suave text-perigo' : prazo.dias <= 3 ? 'bg-alerta-suave text-alerta' : 'bg-rebaixo text-tinta';
  return (
    <li aria-label={`${TEXTO_DO_PEDIDO[p.tipo]}, ${p.nome ?? mostrarTelefone(p.telefone)}`} className="grid overflow-hidden rounded-g border border-linha bg-superficie md:grid-cols-[14rem_1fr]">
      <div className={cn('flex justify-center px-5 py-3 max-md:items-baseline max-md:justify-between md:flex-col', tom)}>
        <p className="text-secao font-semibold whitespace-nowrap md:text-titulo">{prazo.texto}</p>
        <p className="text-legenda whitespace-nowrap md:mt-0.5">até {diaPorExtenso(p.prazo)}</p>
      </div>
      <div className="px-5 py-4">
        <h2 className="text-secao font-semibold">{TEXTO_DO_PEDIDO[p.tipo]}</h2>
        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-suave">{p.nome && <span className="font-medium text-tinta">{p.nome}</span>}<CopiarTelefone telefone={p.telefone} /><span>pediu {quandoCurto(p.criado_em, hoje)}</span></div>
        {p.detalhe && <p className="mt-3 wrap-anywhere whitespace-pre-wrap">{p.detalhe}</p>}
        <p className="mt-1 text-pretty text-suave">{ORIENTACAO[p.tipo]}</p>
        <div className="mt-4 flex flex-wrap gap-2 max-md:grid">
          {p.tipo === 'exclusao' && <ExcluirDados telefone={p.telefone} hoje={hoje} rotulo="Excluir dados" />}
          {corrige && <CorrigirNome telefone={p.telefone} nome={p.nome!} />}
          <Botao tipo={p.tipo === 'exclusao' || corrige ? 'neutro' : 'principal'} onClick={aoAtender}><Check aria-hidden />Marcar como atendido</Botao>
          <Botao asChild tipo="discreto"><Link href={`/conversas/${p.ref}`} scroll={false} prefetch={false}><MessagesSquare aria-hidden />Ver conversa</Link></Botao>
        </div>
      </div>
    </li>
  );
}

function Atendido({ pedido: p, hoje }: { pedido: PedidoNaTela; hoje: string }) {
  return (
    <li className="rounded-g border border-linha bg-superficie px-5 py-4">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
        <h2 className="text-secao font-semibold">{TEXTO_DO_PEDIDO[p.tipo]}</h2>
        <p className="flex items-center gap-1.5 text-legenda text-acao"><Check className="size-4" aria-hidden />Atendido {quandoCurto(p.atendido_em!, hoje)}</p>
      </div>
      <p className="mt-0.5 text-suave">{p.nome && <span className="font-medium text-tinta">{p.nome}, </span>}{mostrarTelefone(p.telefone)}, pediu {quandoCurto(p.criado_em, hoje)}</p>
      {p.detalhe && <p className="mt-3 wrap-anywhere whitespace-pre-wrap">{p.detalhe}</p>}
      <p className="mt-3 border-t border-linha pt-3 wrap-anywhere whitespace-pre-wrap"><span className="font-medium">{p.atendido_por ?? 'Equipe'}:</span> {p.nota ?? <span className="text-suave">sem nota</span>}</p>
    </li>
  );
}

function Atender({ pedido: p, aoFechar }: { pedido: PedidoNaTela; aoFechar: () => void }) {
  const [erro, setErro] = useState<string>();
  const { ocupado, executar } = useAcao();
  function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const nota = String(new FormData(e.currentTarget).get('nota'));
    if (!nota.trim()) return setErro('Conte em poucas palavras o que foi feito.');
    setErro(undefined);
    executar(() => atenderPedido(p.id, nota), () => { toast.success('Pedido atendido'); aoFechar(); }, (f) => setErro(f.erro));
  }
  return (
    <Dialogo aberto aoMudar={(a) => !a && aoFechar()} titulo="Marcar como atendido" descricao={`${TEXTO_DO_PEDIDO[p.tipo]}, ${p.nome ?? mostrarTelefone(p.telefone)}. O painel não avisa o paciente: responda pelo celular da clínica.`}>
      <form onSubmit={enviar} className="grid gap-4">
        <TextoLongo rotulo="O que foi feito" name="nota" maxLength={MAX_NOTA} placeholder="Dados enviados pelo WhatsApp" ajuda="Fica guardado com o seu nome. Não escreva dados de saúde." />
        {p.tipo === 'exclusao' && <Recado tom="alerta">Isto só fecha o pedido. Para apagar os dados, use Excluir dados.</Recado>}
        {erro && <Recado>{erro}</Recado>}
        <div className="flex justify-end gap-2 max-md:grid max-md:grid-cols-2">
          <Botao onClick={aoFechar}>Voltar</Botao>
          <Botao type="submit" tipo="principal" ocupado={ocupado}>Atendido</Botao>
        </div>
      </form>
    </Dialogo>
  );
}
