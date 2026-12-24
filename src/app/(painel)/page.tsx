import { Stethoscope } from 'lucide-react';
import { Cabecalho, EstadoVazio } from '@/componentes/ui/basicos';
import { corDoMedico } from '@/dominio/cores';
import { dataPorExtenso, nomeDoMedico, resumoDosHorarios, saudacao } from '@/dominio/clinica';
import { clinica } from '@/servidor/contexto';
import { exigirSessao } from '@/servidor/sessao';

/** Provisória: na etapa 2 vira o resumo do dia. */
export default async function Inicio() {
  const u = await exigirSessao();
  const c = await clinica(u);
  const agora = new Date();
  return (
    <div className="px-4 pb-10 md:px-6">
      <Cabecalho titulo={`${saudacao(agora, c.fuso)}, ${u.nome.split(' ')[0]}`}>
        <span className="text-suave">{dataPorExtenso(agora, c.fuso)}</span>
      </Cabecalho>
      <h2 className="mb-3 text-secao font-semibold">Quem atende na clínica</h2>
      {c.medicos.length ? (
        <ul className="overflow-hidden rounded-g border border-linha bg-superficie">
          {c.medicos.map((m, i) => (
            <li key={m.id} className="grid gap-x-6 gap-y-1 border-linha px-5 py-4 not-first:border-t md:grid-cols-[minmax(0,2fr)_minmax(0,2fr)_auto] md:items-center">
              <div className="flex items-start gap-3">
                <span aria-hidden className="mt-1.5 size-2.5 shrink-0 rounded-full" style={{ background: `var(--medico-${corDoMedico(i)}-ponto)` }} />
                <div>
                  <p className="font-medium">{nomeDoMedico(m)}</p>
                  {m.nome.trim() && <p className="text-legenda text-suave">{m.especialidade}</p>}
                </div>
              </div>
              <p className="text-suave max-md:pl-5.5">{resumoDosHorarios(m.horarios).map((h) => <span key={h} className="block">{h}</span>)}</p>
              <p className="text-suave max-md:pl-5.5">Consultas de {m.duracao_minutos} min</p>
            </li>
          ))}
        </ul>
      ) : (
        <EstadoVazio icone={Stethoscope} titulo="Nenhum médico por aqui">Os médicos aparecem quando forem cadastrados na configuração da clínica.</EstadoVazio>
      )}
    </div>
  );
}
