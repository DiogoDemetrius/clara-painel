import { CalendarHeart } from 'lucide-react';
import { Preparo } from '@/componentes/medico/preparo';
import { EstadoVazio } from '@/componentes/ui/basicos';
import { naClinica } from '@/dominio/agenda';
import { dividirODia } from '@/dominio/medico';
import { agora } from '@/servidor/contexto';
import { ErroDaApi } from '@/servidor/dados/erros';
import { euMedico, minhaAgenda } from '@/servidor/medico';
import { exigirMedico } from '@/servidor/sessao';

/** No computador, o preparo do próximo paciente já vem aberto. No celular, fica só a lista do dia. */
export default async function PaginaDoMeuDia() {
  await exigirMedico();
  const { clinica } = await euMedico();
  const hoje = naClinica(agora(), clinica.fuso).data;
  // A lista ao lado já mostra a falha.
  const consultas = await minhaAgenda(hoje, hoje).then((a) => a.consultas, (e) => { if (e instanceof ErroDaApi) return []; throw e; });
  const { proxima } = dividirODia(consultas, agora());
  if (proxima) return <Preparo consulta={proxima} />;
  return <div className="my-auto"><EstadoVazio icone={CalendarHeart} titulo="Ninguém esperando por você">Escolha um paciente ao lado para rever as anotações.</EstadoVazio></div>;
}
