import { Unplug } from 'lucide-react';
import type { Metadata } from 'next';
import { SemCadastro } from '@/componentes/medico/sem-cadastro';
import { Semana } from '@/componentes/medico/semana';
import { TentarDeNovo } from '@/componentes/tentar';
import { Cabecalho, EstadoVazio } from '@/componentes/ui/basicos';
import { dataValida, naClinica, semanaDe } from '@/dominio/agenda';
import { agora } from '@/servidor/contexto';
import { ErroDaApi } from '@/servidor/dados/erros';
import { euMedico, minhaAgenda } from '@/servidor/medico';
import { exigirMedico } from '@/servidor/sessao';

export const metadata: Metadata = { title: 'Minha semana' };

export default async function PaginaDaMinhaSemana({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await exigirMedico();
  const [p, { clinica, medico }] = await Promise.all([searchParams, euMedico()]);
  if (!medico) return <SemCadastro />;
  const hoje = naClinica(agora(), clinica.fuso).data;
  const data = dataValida(p.data) ? p.data : hoje;
  const dias = semanaDe(data);
  const lida = await minhaAgenda(dias[0]!, dias[6]!).then((agenda) => ({ agenda, falha: '' }), (e) => { if (e instanceof ErroDaApi) return { agenda: undefined, falha: e.message }; throw e; });
  if (lida.agenda) return <Semana {...{ medico, data, hoje }} agenda={lida.agenda} agora={agora()} />;
  return <div className="px-4 pb-10 md:px-6"><Cabecalho titulo="Minha semana" /><EstadoVazio icone={Unplug} titulo="Não deu para abrir a sua semana" acao={<TentarDeNovo />}>{lida.falha}</EstadoVazio></div>;
}
