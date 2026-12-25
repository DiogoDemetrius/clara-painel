'use client';

import { ArrowLeft, CirclePause, MessageCircleDashed, UserRound } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { horaDe, naClinica } from '@/dominio/agenda';
import type { Clinica } from '@/dominio/clinica';
import { type ConversaCompleta, pausadaAgora } from '@/dominio/conversas';
import { mostrarTelefone } from '@/dominio/telefone';
import { CopiarTelefone } from '../telefone';
import { useAgora } from '../tempo';
import { EstadoVazio } from '../ui/basicos';
import { Botao } from '../ui/botao';
import { Painel } from '../ui/painel';
import { BotaoDeAtendimento } from './atendimento';
import { Mensagens } from './mensagens';
import { DadosDaPessoa } from './paciente';

type Props = { conversa: ConversaCompleta; clinica: Clinica; agora: number; relogioParado: boolean };

export function Conversa({ conversa: c, clinica, agora: doServidor, relogioParado }: Props) {
  const agora = useAgora(doServidor, relogioParado);
  const hoje = naClinica(agora, clinica.fuso).data;
  const [vendoDados, setVendoDados] = useState(false);
  const nome = c.paciente?.nome?.trim() || mostrarTelefone(c.telefone);
  const pausada = pausadaAgora(c, agora);
  const dados = <DadosDaPessoa conversa={c} clinica={clinica} agora={agora} hoje={hoje} />;
  return (
    <div className="flex min-h-0 flex-1">
      <section aria-label={`Conversa com ${nome}`} className="flex min-h-0 min-w-0 flex-1 flex-col">
        <div className="z-20 border-b border-linha bg-fundo max-md:sticky max-md:top-0">
          <header className="flex items-center gap-2 px-4 py-3 md:px-6">
            <Botao asChild tipo="discreto" tamanho="icone" className="-ml-3 md:hidden"><Link href="/conversas" aria-label="Voltar para as conversas"><ArrowLeft aria-hidden /></Link></Botao>
            <div className="min-w-0 flex-1">
              <h1 className="truncate text-secao font-semibold">{nome}</h1>
              <div className="text-legenda text-suave">{c.paciente?.nome ? <CopiarTelefone telefone={c.telefone} /> : 'Ainda não disse o nome'}</div>
            </div>
            <Botao tamanho="icone" aria-label="Dados do paciente" onClick={() => setVendoDados(true)} className="min-[90rem]:hidden"><UserRound aria-hidden /></Botao>
            <BotaoDeAtendimento telefone={c.telefone} nome={nome} pausada={pausada} />
          </header>
          {pausada && (
            <div className="flex gap-2.5 bg-alerta-suave px-4 py-2.5 text-alerta md:px-6">
              <CirclePause className="mt-0.5 size-4 shrink-0" aria-hidden />
              <p><span className="font-semibold">Clara pausada{c.pausada_ate && ` até ${horaDe(c.pausada_ate)}`}.</span> Responda pelo celular da clínica. Aqui aparece só o que o paciente escreve.</p>
            </div>
          )}
        </div>
        {c.turnos.length ? <Mensagens key={c.telefone} turnos={c.turnos} hoje={hoje} /> : (
          <div className="flex-1"><EstadoVazio icone={MessageCircleDashed} titulo="Nenhuma mensagem ainda">Quando {nome} escrever para a clínica, a conversa aparece aqui.</EstadoVazio></div>
        )}
        {!pausada && <p className="border-t border-linha px-4 py-3 text-center text-legenda text-balance text-suave md:px-6">A Clara está atendendo. O que a equipe responde pelo celular da clínica não aparece aqui.</p>}
      </section>
      <aside aria-label="Dados do paciente" className="relative w-72 shrink-0 overflow-y-auto border-l border-linha px-5 py-5 max-[89.99rem]:hidden">{dados}</aside>
      <Painel aberto={vendoDados} aoFechar={() => setVendoDados(false)} titulo={nome} subtitulo={<CopiarTelefone telefone={c.telefone} />}>{dados}</Painel>
    </div>
  );
}
