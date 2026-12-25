import { ArrowRight } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { dataDe, estadoDaConsulta, jaComecou, quandoCurto } from '@/dominio/agenda';
import { type Clinica, nomeDoMedico } from '@/dominio/clinica';
import type { ConsultaDaConversa, ConversaCompleta } from '@/dominio/conversas';
import { CorrigirNome } from '../pedidos/corrigir';
import { ExcluirDados } from '../pedidos/excluir';
import { coresDe, EstadoDaConsulta, Ponto } from '../agenda/estado';

const TRIAGEM = { aprovada: 'A clínica atende o caso', reprovada: 'Fora do que a clínica atende', pendente: 'Ainda não feita' };
const Bloco = ({ titulo, children }: { titulo: string; children: ReactNode }) => <div><dt className="text-legenda text-suave">{titulo}</dt><dd className="mt-0.5 text-pretty">{children}</dd></div>;

export function DadosDaPessoa({ conversa, clinica, agora, hoje }: { conversa: ConversaCompleta; clinica: Clinica; agora: number; hoje: string }) {
  const p = conversa.paciente;
  const futuras = conversa.consultas.filter((c) => !jaComecou(c, agora)).toSorted((a, b) => Date.parse(a.inicio) - Date.parse(b.inicio));
  const passadas = conversa.consultas.filter((c) => jaComecou(c, agora));
  return (
    <div className="grid gap-6">
      {p ? (
        <dl className="grid gap-4">
          <Bloco titulo="Triagem">{TRIAGEM[p.triagem_status]}{p.triagem_resumo && <span className="mt-1 block whitespace-pre-wrap text-suave">{p.triagem_resumo}</span>}</Bloco>
          <Bloco titulo="Guardar resumo do atendimento">{p.consentimento_lgpd_em ? `Autorizou ${quandoCurto(p.consentimento_lgpd_em, hoje)}` : 'Não autorizou'}</Bloco>
          <Bloco titulo="No cadastro desde">{quandoCurto(p.cadastrado_em, hoje)}</Bloco>
        </dl>
      ) : <p className="text-suave">Esta pessoa ainda não disse o nome, então não tem cadastro.</p>}
      <Consultas titulo="Próximas consultas" vazio="Nenhuma marcada" lista={futuras} {...{ clinica, agora, hoje }} />
      {passadas.length > 0 && <Consultas titulo="Anteriores" lista={passadas} {...{ clinica, agora, hoje }} />}
      <div className="grid">
        {p?.nome && <CorrigirNome telefone={conversa.telefone} nome={p.nome} discreto />}
        <ExcluirDados telefone={conversa.telefone} hoje={hoje} rotulo="Excluir dados" discreto />
      </div>
    </div>
  );
}

function Consultas({ titulo, vazio, lista, clinica, agora, hoje }: { titulo: string; vazio?: string; lista: ConsultaDaConversa[]; clinica: Clinica; agora: number; hoje: string }) {
  return (
    <section aria-label={titulo}>
      <h3 className="text-legenda text-suave">{titulo}</h3>
      {!lista.length && <p className="mt-0.5">{vazio}</p>}
      <ul>
        {lista.map((c) => {
          const m = clinica.medicos.find((x) => x.id === c.medico_id);
          return (
            <li key={c.google_event_id} style={coresDe(clinica.medicos, c.medico_id)} className="border-linha not-first:border-t">
              <Link href={`/agenda?data=${dataDe(c.inicio)}`} className="group -mx-2 flex items-center gap-3 rounded-p px-2 py-2.5 hover:bg-rebaixo">
                <Ponto />
                <span className="min-w-0 flex-1">
                  <span className="block font-medium first-letter:uppercase">{quandoCurto(c.inicio, hoje)}</span>
                  <span className="block truncate text-legenda text-suave">{m ? nomeDoMedico(m) : 'Médico fora da configuração'}</span>
                  <EstadoDaConsulta curto estado={estadoDaConsulta(c, agora)} className="mt-0.5 text-legenda" />
                </span>
                <ArrowRight className="size-4 text-suave" aria-hidden /><span className="sr-only">Ver na agenda</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
