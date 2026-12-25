import { CalendarX2, Unplug } from 'lucide-react';
import Link from 'next/link';
import { Preparo } from '@/componentes/medico/preparo';
import { TentarDeNovo } from '@/componentes/tentar';
import { EstadoVazio } from '@/componentes/ui/basicos';
import { Botao } from '@/componentes/ui/botao';
import { dataValida, naClinica } from '@/dominio/agenda';
import { agora } from '@/servidor/contexto';
import { ErroDaApi } from '@/servidor/dados/erros';
import { euMedico, minhaConsulta } from '@/servidor/medico';
import { exigirMedico } from '@/servidor/sessao';

const decodificar = (t: string) => { try { return decodeURIComponent(t); } catch { return ''; } };

export default async function PaginaDaConsulta({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await exigirMedico();
  const [{ id }, { dia }, { clinica }] = await Promise.all([params, searchParams, euMedico()]);
  const data = dataValida(dia) ? dia : naClinica(agora(), clinica.fuso).data;
  const lida = await minhaConsulta(decodificar(id), data).then((consulta) => ({ consulta, falha: '' }), (e) => { if (e instanceof ErroDaApi) return { consulta: undefined, falha: e.message }; throw e; });
  if (lida.consulta) return <Preparo consulta={lida.consulta} sozinha />;
  return (
    <div className="my-auto">
      <EstadoVazio icone={lida.falha ? Unplug : CalendarX2} titulo={lida.falha ? 'Não deu para abrir a consulta' : 'Esta consulta saiu do lugar'} acao={<div className="flex gap-2"><Botao asChild tipo="discreto"><Link href="/meu-dia">Ver o meu dia</Link></Botao>{lida.falha && <TentarDeNovo />}</div>}>
        {lida.falha || 'Ela pode ter sido remarcada ou cancelada. Confira na sua semana.'}
      </EstadoVazio>
    </div>
  );
}
