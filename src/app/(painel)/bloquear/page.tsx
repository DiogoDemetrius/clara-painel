import { Unplug } from 'lucide-react';
import type { Metadata } from 'next';
import { Bloquear } from '@/componentes/medico/bloquear';
import { SemCadastro } from '@/componentes/medico/sem-cadastro';
import { TentarDeNovo } from '@/componentes/tentar';
import { Cabecalho, EstadoVazio } from '@/componentes/ui/basicos';
import { dataDe, naClinica, periodoDoBloqueio, somarDias } from '@/dominio/agenda';
import { atalhosDeBloqueio, possoRemover } from '@/dominio/medico';
import { agora } from '@/servidor/contexto';
import { ErroDaApi } from '@/servidor/dados/erros';
import { DIAS_A_FRENTE, euMedico, proximosDias } from '@/servidor/medico';
import { exigirMedico } from '@/servidor/sessao';

export const metadata: Metadata = { title: 'Bloquear agenda' };

export default async function PaginaDeBloqueio() {
  await exigirMedico();
  const { u, clinica, medico } = await euMedico();
  if (!medico) return <SemCadastro />;
  const { data: hoje } = naClinica(agora(), clinica.fuso);
  const lida = await proximosDias(hoje).then((agenda) => ({ agenda, falha: '' }), (e) => { if (e instanceof ErroDaApi) return { agenda: undefined, falha: e.message }; throw e; });
  if (!lida.agenda) return <div className="px-4 pb-10 md:px-6"><Cabecalho titulo="Bloquear a agenda" /><EstadoVazio icone={Unplug} titulo="Não deu para ler a sua agenda" acao={<TentarDeNovo />}>{lida.falha}</EstadoVazio></div>;
  const { consultas, bloqueios } = lida.agenda;
  return (
    <Bloquear
      hoje={hoje}
      ate={somarDias(hoje, DIAS_A_FRENTE)}
      atalhos={atalhosDeBloqueio(medico, agora(), clinica.fuso)}
      // Só os horários: a tela conta as consultas e não precisa saber de quem são.
      consultas={consultas.map(({ inicio, fim }) => ({ inicio, fim }))}
      meus={bloqueios.filter((b) => possoRemover(b, u.medicoId) && Date.parse(b.fim) > agora()).toSorted((a, b) => Date.parse(a.inicio) - Date.parse(b.inicio)).map((b) => ({ id: b.id, titulo: b.titulo, quando: periodoDoBloqueio(b), dia: dataDe(b.inicio) < hoje ? hoje : dataDe(b.inicio) }))}
    />
  );
}
