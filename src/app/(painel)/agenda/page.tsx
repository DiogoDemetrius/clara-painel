import type { Metadata } from 'next';
import { Agenda } from '@/componentes/agenda/agenda';
import { EstadoVazio } from '@/componentes/ui/basicos';
import { dataValida, naClinica, semanaDe, type Visao } from '@/dominio/agenda';
import { Stethoscope } from 'lucide-react';
import { ambiente } from '@/servidor/ambiente';
import { agora, clinica, dados } from '@/servidor/contexto';
import { ErroDaApi } from '@/servidor/dados/erros';
import { exigirSessao } from '@/servidor/sessao';

export const metadata: Metadata = { title: 'Agenda' };

export default async function PaginaDaAgenda({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const u = await exigirSessao();
  const [p, c] = await Promise.all([searchParams, clinica(u)]);
  if (!c.medicos.length) return <EstadoVazio icone={Stethoscope} titulo="Nenhum médico por aqui">A agenda aparece quando houver um médico ativo. Quem administra o painel cadastra em Médicos.</EstadoVazio>;
  const instante = agora();
  const data = dataValida(p.data) ? p.data : naClinica(instante, c.fuso).data;
  const visao: Visao = p.visao === 'semana' ? 'semana' : 'dia';
  const medicoId = c.medicos.find((m) => m.id === p.medico)?.id ?? c.medicos[0]!.id;
  const semana = semanaDe(data);
  const lido = await (visao === 'semana' ? dados(u).agenda(semana[0]!, semana[6]!, medicoId) : dados(u).agenda(data, data)).then(
    (agenda) => ({ agenda }),
    (e) => { if (e instanceof ErroDaApi) return { falha: e.message }; throw e; },
  );
  return <Agenda clinica={c} periodo={{ data, visao, medicoId }} agora={instante} relogioParado={ambiente().MODO_DEMONSTRACAO} {...lido} />;
}
