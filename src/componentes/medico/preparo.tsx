import { ArrowLeft, Sparkles, Unplug } from 'lucide-react';
import Link from 'next/link';
import { type Consulta, dataDe, estadoDaConsulta, horaDe, minutosDe, naClinica, nomeDoDia, nomeDoPaciente, somarDias } from '@/dominio/agenda';
import { dataCurta, outrasConsultas, resumoEDesta, ultimaComigo } from '@/dominio/medico';
import { ambiente } from '@/servidor/ambiente';
import { agora as relogio } from '@/servidor/contexto';
import { ErroDaApi } from '@/servidor/dados/erros';
import { euMedico, fichaDoPaciente } from '@/servidor/medico';
import { EstadoDaConsulta } from '../agenda/estado';
import { TentarDeNovo } from '../tentar';
import { EstadoVazio } from '../ui/basicos';
import { Botao } from '../ui/botao';
import { Arquivos } from './arquivos';
import { BotoesDePresenca } from './presenca';

/** O que ajuda antes de atender. A conversa com a recepção não aparece aqui. */
export async function Preparo({ consulta: c, sozinha }: { consulta: Consulta; /** Na própria página, o nome é o título dela. */ sozinha?: boolean }) {
  const { clinica } = await euMedico();
  const agora = relogio();
  const { data: hoje } = naClinica(agora, clinica.fuso);
  const dia = dataDe(c.inicio);
  const nome = nomeDoPaciente(c.paciente);
  const lida = await fichaDoPaciente(c).then((ficha) => ({ ficha, falha: '' }), (e) => { if (e instanceof ErroDaApi) return { ficha: undefined, falha: e.message }; throw e; });
  const { ficha } = lida;
  const outras = ficha ? outrasConsultas(c, ficha.consultas) : [];
  const ultima = ficha && ultimaComigo(c, ficha.consultas);
  const certo = !!ficha && resumoEDesta(c, ficha.consultas, agora);
  const Titulo = sozinha ? 'h1' : 'h2';
  const quando = dia === somarDias(hoje, 1) ? 'Amanhã' : nomeDoDia(dia, hoje);
  return (
    <article aria-label={`Consulta de ${nome}`} className="flex min-h-0 flex-1 flex-col">
      <header className="flex items-start gap-1 border-linha px-2 pt-3 pb-4 max-md:border-b md:px-8 md:pt-6">
        <Botao asChild tipo="discreto" tamanho="icone" className="md:hidden"><Link href="/meu-dia" aria-label="Voltar para o meu dia"><ArrowLeft aria-hidden /></Link></Botao>
        <div className="min-w-0 pt-1.5 max-md:pr-2 md:pt-0">
          <Titulo className="text-titulo font-semibold text-pretty">{nome}</Titulo>
          <p className="mt-0.5 text-suave">{quando} às {horaDe(c.inicio)}, {minutosDe(c.fim) - minutosDe(c.inicio)} min.{ficha && (ultima ? ` Última vez com você em ${dataCurta(ultima.inicio)}.` : ' Primeira consulta com você.')}</p>
          <EstadoDaConsulta estado={estadoDaConsulta(c, agora)} className="mt-1.5" />
        </div>
      </header>
      {/* A área rola sozinha no computador: precisa receber o foco para o teclado rolar. */}
      <div tabIndex={0} role="region" aria-label="Preparo da consulta" className="min-h-0 flex-1 -outline-offset-2 px-4 pt-5 pb-8 md:overflow-y-auto md:px-8 md:pt-2">
        {!ficha ? <EstadoVazio icone={Unplug} titulo="Não deu para ler as anotações" acao={<TentarDeNovo />}>{lida.falha}</EstadoVazio> : (
          <div className="grid grid-cols-1 gap-7">
            <section aria-label="Por que vem">
              <h3 className="mb-2.5 text-secao font-semibold">{certo || !ficha.resumo ? 'Por que vem' : 'Última anotação da Clara'}</h3>
              {ficha.resumo ? (
                <div className="rounded-g bg-acao-suave px-4 py-3.5">
                  <p className="text-base text-pretty whitespace-pre-wrap">{ficha.resumo}</p>
                  <p className="mt-2 flex items-center gap-1.5 text-acao"><Sparkles className="size-4 shrink-0" aria-hidden />{certo ? 'Anotado pela Clara na triagem' : 'Pode ser sobre a consulta com outro médico'}</p>
                </div>
              ) : <p className="text-pretty text-suave">A Clara não anotou o motivo. A consulta pode ter sido marcada direto pela recepção.</p>}
            </section>
            <section aria-label="Enviado pelo WhatsApp">
              <h3 className="mb-2.5 text-secao font-semibold">Enviado pelo WhatsApp</h3>
              {ficha.arquivos.length ? <Arquivos arquivos={ficha.arquivos} hoje={hoje} /> : <p className="text-suave">Nenhuma foto nem exame.</p>}
            </section>
            {outras.length > 0 && (
              <section aria-label="Outras consultas na clínica">
                <h3 className="mb-2 text-secao font-semibold">Outras consultas na clínica</h3>
                <ul>
                  {outras.map((x) => (
                    <li key={x.google_event_id} className="flex items-center gap-4 border-t border-linha py-3 last:border-b">
                      <span className="w-20 shrink-0 font-medium">{dataCurta(x.inicio)}</span>
                      <span className="min-w-0 flex-1 truncate">{x.medico_id === c.medico_id ? 'Com você' : x.medico_nome}</span>
                      <EstadoDaConsulta curto estado={estadoDaConsulta(x, agora)} className="text-legenda" />
                    </li>
                  ))}
                </ul>
              </section>
            )}
            <p className="text-legenda text-pretty text-suave">A conversa completa fica com a recepção. Aqui aparece só o que ajuda no atendimento.</p>
          </div>
        )}
      </div>
      <footer className="border-t border-linha bg-superficie px-4 py-3 max-md:sticky max-md:bottom-[calc(3.75rem+env(safe-area-inset-bottom))] md:px-8 md:py-4">
        <BotoesDePresenca key={c.google_event_id} id={c.google_event_id} dia={dia} nome={nome} inicio={c.inicio} presenca={c.presenca} agora={agora} relogioParado={ambiente().MODO_DEMONSTRACAO} />
      </footer>
    </article>
  );
}
