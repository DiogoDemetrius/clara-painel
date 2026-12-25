import { ArrowRight, CalendarHeart, Coffee, FileText, Image as Foto, Unplug } from 'lucide-react';
import type { ReactNode } from 'react';
import { type Consulta, estadoDaConsulta, horaDe, naClinica, nomeDoPaciente } from '@/dominio/agenda';
import { dataPorExtenso, nomeDoMedico, saudacao } from '@/dominio/clinica';
import { dividirODia, resumoEDesta, tratamento, ultimaComigo } from '@/dominio/medico';
import { ambiente } from '@/servidor/ambiente';
import { agora as relogio } from '@/servidor/contexto';
import { ErroDaApi } from '@/servidor/dados/erros';
import { euMedico, fichaDoPaciente, minhaAgenda, motivoDaConsulta } from '@/servidor/medico';
import { EstadoDaConsulta } from '../agenda/estado';
import { TentarDeNovo } from '../tentar';
import { Reler } from '../tempo';
import { Cabecalho, EstadoVazio } from '../ui/basicos';
import { LinkDaConsulta } from './link';
import { BotoesDePresenca, QuantoFalta } from './presenca';

const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

/** A coluna do dia: o próximo em destaque, os seguintes e os que já passaram. */
export async function Dia() {
  const { u, clinica, medico } = await euMedico();
  const agora = relogio();
  const { data: hoje } = naClinica(agora, clinica.fuso);
  const lida = await minhaAgenda(hoje, hoje).then(({ consultas }) => ({ consultas, falha: '' }), (e) => { if (e instanceof ErroDaApi) return { consultas: [], falha: e.message }; throw e; });
  const total = lida.consultas.length;
  const { proxima, depois, semRegistro, registradas } = dividirODia(lida.consultas, agora);
  const faltam = depois.length + (proxima ? 1 : 0);
  const conta = lida.falha ? '' : !total ? ' Nenhuma consulta.' : faltam ? ` ${faltam === 1 ? 'Falta' : 'Faltam'} ${faltam} de ${plural(total, 'consulta', 'consultas')}.` : ` ${plural(total, 'consulta', 'consultas')} hoje.`;
  return (
    <div className="px-4 pb-10 md:px-6 xl:px-8">
      <Reler avisos={['agenda']} />
      <Cabecalho titulo={`${saudacao(new Date(agora), clinica.fuso)}, ${tratamento(medico ? nomeDoMedico(medico) : u.nome)}`}>
        <p className="-mt-2 w-full text-suave">{dataPorExtenso(new Date(agora), clinica.fuso)}.{conta}</p>
      </Cabecalho>
      {lida.falha ? <EstadoVazio icone={Unplug} titulo="Não deu para abrir a sua agenda" acao={<TentarDeNovo />}>{lida.falha}</EstadoVazio> : (
        <div className="grid grid-cols-1 gap-8">
          {proxima ? <Proxima consulta={proxima} agora={agora} hoje={hoje} /> : (
            <div className="rounded-g border border-linha bg-superficie">
              <EstadoVazio icone={total ? Coffee : CalendarHeart} titulo={total ? 'Por hoje é só' : 'Dia livre'}>{total ? 'Todas as consultas de hoje já passaram.' : 'Nada marcado para você hoje. Se alguém marcar, aparece aqui na hora.'}</EstadoVazio>
            </div>
          )}
          {semRegistro.length > 0 && (
            <Lista titulo="Compareceu ou faltou?">
              {semRegistro.map((c) => <Linha key={c.google_event_id} consulta={c} hoje={hoje}><BotoesDePresenca curto id={c.google_event_id} dia={hoje} inicio={c.inicio} presenca={null} nome={nomeDoPaciente(c.paciente)} agora={agora} relogioParado={ambiente().MODO_DEMONSTRACAO} /></Linha>)}
            </Lista>
          )}
          {depois.length > 0 && <Lista titulo="Depois">{depois.map((c) => <Linha key={c.google_event_id} consulta={c} hoje={hoje}><EstadoDaConsulta curto estado={estadoDaConsulta(c, agora)} className="text-legenda" /></Linha>)}</Lista>}
          {registradas.length > 0 && <Lista titulo="Já passaram">{registradas.map((c) => <Linha key={c.google_event_id} consulta={c} hoje={hoje}><EstadoDaConsulta curto estado={estadoDaConsulta(c, agora)} className="text-legenda" /></Linha>)}</Lista>}
        </div>
      )}
    </div>
  );
}

const Lista = ({ titulo, children }: { titulo: string; children: ReactNode }) => (
  <section aria-label={titulo}>
    <h2 className="mb-2 text-secao font-semibold">{titulo}</h2>
    <ul>{children}</ul>
  </section>
);

async function Linha({ consulta: c, hoje, children }: { consulta: Consulta; hoje: string; children: ReactNode }) {
  const motivo = await motivoDaConsulta(c);
  return (
    <li className="relative flex min-h-16 flex-wrap items-center gap-x-3.5 gap-y-1 border-t border-linha py-2.5 last:border-b">
      <span className="w-11 shrink-0 font-semibold">{horaDe(c.inicio)}</span>
      <div className="min-w-0 flex-1">
        <LinkDaConsulta id={c.google_event_id} dia={hoje} className="block truncate font-medium">{nomeDoPaciente(c.paciente)}</LinkDaConsulta>
        {motivo && <p className="truncate text-legenda text-suave">{motivo}</p>}
      </div>
      <div className="relative">{children}</div>
    </li>
  );
}

async function Proxima({ consulta: c, agora, hoje }: { consulta: Consulta; agora: number; hoje: string }) {
  const ficha = await fichaDoPaciente(c).catch((e) => { if (e instanceof ErroDaApi) return undefined; throw e; });
  const fotos = ficha?.arquivos.filter((a) => /^(image|video)\//.test(a.mime)).length ?? 0;
  const documentos = (ficha?.arquivos.length ?? 0) - fotos;
  const comecou = Date.parse(c.inicio) <= agora;
  const situacao = comecou ? '' : { confirmada: ', confirmada', aguardando: ', ainda não confirmou', remarcada: ', remarcada, ainda não confirmou', compareceu: '', faltou: '', cancelada: '' }[estadoDaConsulta(c, agora)];
  return (
    <section aria-label={comecou ? 'Em atendimento' : 'Próximo paciente'} className="relative rounded-gg bg-acao p-5 text-acao-sobre has-[a:focus-visible]:outline-2 has-[a:focus-visible]:outline-offset-2 has-[a:focus-visible]:outline-acao">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <p className="font-medium whitespace-nowrap">{comecou ? 'Em atendimento' : 'Próximo paciente'}</p>
        <QuantoFalta inicio={c.inicio} agora={agora} relogioParado={ambiente().MODO_DEMONSTRACAO} />
      </div>
      <h2 className="text-destaque font-semibold text-pretty">
        <LinkDaConsulta id={c.google_event_id} dia={hoje} destaque className="outline-none">{nomeDoPaciente(c.paciente)}</LinkDaConsulta>
      </h2>
      <p className="mt-1">{horaDe(c.inicio)}{situacao}.{ficha && (ultimaComigo(c, ficha.consultas) ? ' Já consultou com você.' : ' Primeira consulta com você.')}</p>
      {ficha?.resumo && resumoEDesta(c, ficha.consultas, agora) && <p className="mt-3 line-clamp-3 text-base font-medium text-pretty">{ficha.resumo}</p>}
      {fotos + documentos > 0 && (
        <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1">
          {fotos > 0 && <span className="flex items-center gap-1.5"><Foto className="size-4" aria-hidden />{plural(fotos, 'foto', 'fotos')}</span>}
          {documentos > 0 && <span className="flex items-center gap-1.5"><FileText className="size-4" aria-hidden />{plural(documentos, 'documento', 'documentos')}</span>}
        </p>
      )}
      <span aria-hidden className="mt-4 flex h-12 items-center justify-center gap-2 rounded-m bg-superficie text-secao font-semibold text-acao md:hidden">{comecou ? 'Abrir a consulta' : 'Ver antes de atender'}<ArrowRight className="size-4" /></span>
    </section>
  );
}
