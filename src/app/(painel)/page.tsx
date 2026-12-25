import { ArrowRight, CalendarCheck2, Coffee } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { coresDe, EstadoDaConsulta, Ponto } from '@/componentes/agenda/estado';
import { cn } from '@/componentes/cn';
import { BotaoDeLiberar } from '@/componentes/conversas/atendimento';
import { Reler } from '@/componentes/tempo';
import { Cabecalho, EstadoVazio, Recado } from '@/componentes/ui/basicos';
import { Botao } from '@/componentes/ui/botao';
import { dataDe, diaPorExtenso, estadoDaConsulta, horaDe, naClinica, nomeDoPaciente, resumoDoDia, somarDias } from '@/dominio/agenda';
import { dataPorExtenso, saudacao } from '@/dominio/clinica';
import { TEXTO_DO_PEDIDO, textoDoPrazo } from '@/dominio/conversas';
import { mostrarTelefone } from '@/dominio/telefone';
import { agora as relogio, clinica, dados, referencias } from '@/servidor/contexto';
import { ErroDaApi } from '@/servidor/dados/erros';
import { exigirSessao } from '@/servidor/sessao';

/** Uma parte fora do ar não derruba as outras. */
const ler = <T,>(p: Promise<T>) => p.then((valor) => ({ valor, erro: undefined }), (e) => { if (e instanceof ErroDaApi) return { valor: undefined, erro: e.message }; throw e; });
const plural = (n: number, um: string, varios: string) => (n === 1 ? um : varios);

function Numero({ valor, rotulo, children, className }: { valor?: number; rotulo: string; children?: ReactNode; className?: string }) {
  return (
    <div className={cn('p-5 md:px-6', className)}>
      <p><span className="block text-destaque font-semibold">{valor ?? '–'}</span>{rotulo}</p>
      <div className="mt-1 text-suave">{valor === undefined ? 'Sem resposta agora' : children}</div>
    </div>
  );
}

export default async function Resumo() {
  const u = await exigirSessao();
  const c = await clinica(u);
  const agora = relogio();
  const hoje = naClinica(agora, c.fuso).data;
  const amanha = somarDias(hoje, 1);
  const d = dados(u);
  const [agenda, pausadas, pedidos, alertas] = await Promise.all([ler(d.agenda(hoje, amanha)), ler(d.conversas({ pausadas: true, limite: 200 })), ler(d.pedidos()), u.perfil === 'admin' ? ler(d.alertas(50)) : undefined]);
  const falhas = alertas?.valor?.itens.filter((a) => agora - Date.parse(a.criado_em) < 86_400_000).length ?? 0;

  const doDia = (dia: string) => (agenda.valor?.consultas ?? []).filter((x) => dataDe(x.inicio) === dia);
  const r = resumoDoDia(doDia(hoje));
  const ra = resumoDoDia(doDia(amanha));
  const proximas = doDia(hoje).filter((x) => Date.parse(x.fim) > agora);
  const conversas = (pausadas.valor?.itens ?? []).toSorted((a, b) => Number(b.aguardando_equipe) - Number(a.aguardando_equipe) || (a.pausada_ate ?? '').localeCompare(b.pausada_ate ?? ''));
  const esperando = conversas.filter((x) => x.aguardando_equipe).length;
  const abertos = (pedidos.valor?.itens ?? []).toSorted((a, b) => a.prazo.localeCompare(b.prazo));
  const prazo = abertos[0] && textoDoPrazo(abertos[0].prazo, hoje);

  return (
    <div className="px-4 pb-10 md:px-6">
      <Reler avisos={['conversa', 'agenda', 'pedido']} />
      <Cabecalho titulo={`${saudacao(new Date(agora), c.fuso)}, ${u.nome.split(' ')[0]}`}><span className="text-suave">{dataPorExtenso(new Date(agora), c.fuso)}</span></Cabecalho>

      <section aria-label="Números do dia" className="grid grid-cols-2 rounded-g border border-linha bg-superficie md:grid-cols-[1.7fr_1fr_1fr]">
        <Numero valor={agenda.valor && r.total} rotulo={plural(r.total, 'consulta hoje', 'consultas hoje')} className="max-md:col-span-2 max-md:border-b max-md:border-linha">
          {r.total ? (
            <>
              <div aria-hidden className="mt-3 mb-2 flex h-2.5 gap-0.75">
                {r.confirmadas > 0 && <span className="rounded-full bg-acao" style={{ flexGrow: r.confirmadas }} />}
                {r.aguardando > 0 && <span className="rounded-full bg-linha" style={{ flexGrow: r.aguardando }} />}
              </div>
              {r.confirmadas} {plural(r.confirmadas, 'confirmada', 'confirmadas')}, {r.aguardando} aguardando
            </>
          ) : 'Nada marcado para hoje'}
        </Numero>
        <Numero valor={pausadas.valor && conversas.length} rotulo={plural(conversas.length, 'conversa pausada', 'conversas pausadas')} className="border-linha md:border-l">
          {esperando ? <span className="font-medium text-alerta">{esperando} esperando a equipe</span> : conversas.length ? 'Ninguém esperando' : 'A Clara está em todas'}
        </Numero>
        <Numero valor={pedidos.valor && abertos.length} rotulo={plural(abertos.length, 'pedido LGPD aberto', 'pedidos LGPD abertos')} className="border-l border-linha">
          {prazo ? <span className={prazo.dias <= 3 ? 'font-medium text-alerta' : ''}>{prazo.texto}</span> : 'Tudo respondido'}
        </Numero>
      </section>

      <div className="mt-8 grid gap-x-8 gap-y-8 lg:grid-cols-[1.7fr_1fr]">
        <section aria-labelledby="proximas">
          <div className="mb-1 flex items-center justify-between">
            <h2 id="proximas" className="text-secao font-semibold">Próximas consultas</h2>
            <Botao asChild tipo="discreto"><Link href="/agenda">Abrir agenda<ArrowRight aria-hidden /></Link></Botao>
          </div>
          {agenda.erro ? <Recado>{agenda.erro}</Recado> : proximas.length ? (
            <ul>
              {proximas.slice(0, 8).map((x) => (
                <li key={x.google_event_id} style={coresDe(c.medicos, x.medico_id)} className="flex min-h-15 items-center gap-3.5 border-t border-linha py-2.5">
                  <span className="w-11 font-semibold">{horaDe(x.inicio)}</span>
                  <Ponto />
                  <div className="min-w-0 flex-1"><p className="truncate font-medium">{nomeDoPaciente(x.paciente)}</p><p className="truncate text-legenda text-suave">{x.medico_nome}</p></div>
                  <EstadoDaConsulta curto estado={estadoDaConsulta(x, agora)} className="text-legenda" />
                </li>
              ))}
              {proximas.length > 8 && <li className="border-t border-linha pt-3 text-suave">Mais {proximas.length - 8} até o fim do dia</li>}
            </ul>
          ) : (
            <div className="rounded-g border border-linha bg-superficie">
              <EstadoVazio icone={r.total ? Coffee : CalendarCheck2} titulo={r.total ? 'Por hoje é só' : 'Dia livre'}>{r.total ? 'Todas as consultas de hoje já passaram.' : 'Nenhuma consulta marcada para hoje.'}</EstadoVazio>
            </div>
          )}
        </section>

        <section aria-labelledby="pendencias">
          <h2 id="pendencias" className="flex min-h-9 items-center text-secao font-semibold max-md:min-h-11">Precisa de você</h2>
          <div className="mt-1 grid gap-3">
            {[pausadas.erro, pedidos.erro, alertas?.erro].filter(Boolean).slice(0, 1).map((e) => <Recado key={e}>{e}</Recado>)}
            {abertos.slice(0, 1).map((p) => {
              const t = textoDoPrazo(p.prazo, hoje);
              return (
                <Link key={p.id} href="/pedidos" className={cn('flex items-center gap-3 rounded-g px-4 py-3.5', t.dias <= 3 ? 'bg-alerta-suave text-alerta' : 'border border-linha bg-superficie transition-colors hover:bg-rebaixo')}>
                  <span className="flex-1"><span className="block font-semibold">{TEXTO_DO_PEDIDO[p.tipo]}</span>{t.texto}. Responder até {diaPorExtenso(p.prazo)}.{abertos.length > 1 && <span className="block">Mais {abertos.length - 1} {plural(abertos.length - 1, 'pedido aberto', 'pedidos abertos')}</span>}</span>
                  <ArrowRight className="size-4 shrink-0" aria-hidden />
                </Link>
              );
            })}
            {falhas > 0 && (
              <Link href="/alertas" className="flex items-center gap-3 rounded-g border border-linha bg-superficie px-4 py-3.5 transition-colors hover:bg-rebaixo">
                <span className="flex-1"><span className="block font-semibold">{falhas} {plural(falhas, 'alerta da Clara', 'alertas da Clara')}</span><span className="text-suave">Nas últimas 24 horas</span></span>
                <ArrowRight className="size-4 text-suave" aria-hidden />
              </Link>
            )}
            {ra.aguardando > 0 && (
              <Link href={`/agenda?data=${amanha}`} className="flex items-center gap-3 rounded-g border border-linha bg-superficie px-4 py-3.5 transition-colors hover:bg-rebaixo">
                <span className="flex-1"><span className="block font-semibold">{ra.aguardando} sem confirmar amanhã</span><span className="text-suave">De {ra.total} {plural(ra.total, 'consulta', 'consultas')}</span></span>
                <ArrowRight className="size-4 text-suave" aria-hidden />
              </Link>
            )}
            {conversas.length > 0 && (
              <ul className="rounded-g border border-linha bg-superficie px-4">
                {conversas.slice(0, 5).map((x) => {
                  const nome = x.nome ?? mostrarTelefone(x.telefone);
                  return (
                    <li key={x.telefone} className="flex items-center gap-3 border-linha py-3 not-first:border-t">
                      <Link href={`/conversas/${referencias().fechar(x.telefone)}`} scroll={false} className="-m-1 min-w-0 flex-1 rounded-p p-1 hover:bg-rebaixo"><span className="block truncate font-medium">{nome}</span>{x.aguardando_equipe ? <span className="block text-legenda font-medium text-alerta">Esperando resposta da equipe</span> : x.pausada_ate && <span className="block text-legenda text-suave">Conversa pausada até {horaDe(x.pausada_ate)}</span>}</Link>
                      <BotaoDeLiberar telefone={x.telefone} nome={nome} />
                    </li>
                  );
                })}
              </ul>
            )}
            {pausadas.valor && pedidos.valor && !abertos.length && !conversas.length && !ra.aguardando && !falhas && !alertas?.erro && <p className="text-suave">Nada pendente. Bom trabalho.</p>}
          </div>
        </section>
      </div>
    </div>
  );
}
