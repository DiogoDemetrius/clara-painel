import type { Metadata } from 'next';
import { Pedidos } from '@/componentes/pedidos/pedidos';
import { TentarDeNovo } from '@/componentes/tentar';
import { Cabecalho, EstadoVazio } from '@/componentes/ui/basicos';
import { naClinica } from '@/dominio/agenda';
import { Unplug } from 'lucide-react';
import { agora, clinica, dados, referencias, usuarios } from '@/servidor/contexto';
import { ErroDaApi } from '@/servidor/dados/erros';
import { exigirSessao } from '@/servidor/sessao';

export const metadata: Metadata = { title: 'Pedidos LGPD' };

export default async function PaginaDosPedidos({ searchParams }: { searchParams: Promise<{ ver?: string | string[] }> }) {
  const u = await exigirSessao();
  const [p, c] = await Promise.all([searchParams, clinica(u)]);
  const atendidos = p.ver === 'atendidos';
  const lido = await dados(u).pedidos(atendidos).then((r) => ({ itens: r.itens, falha: '' }), (e) => { if (e instanceof ErroDaApi) return { itens: undefined, falha: e.message }; throw e; });
  if (!lido.itens)
    return <div className="px-4 pb-10 md:px-6"><Cabecalho titulo="Pedidos LGPD" /><EstadoVazio icone={Unplug} titulo="Não deu para abrir os pedidos" acao={<TentarDeNovo />}>{lido.falha}</EstadoVazio></div>;

  const itens = atendidos
    ? lido.itens.filter((x) => x.atendido_em).toSorted((a, b) => Date.parse(b.atendido_em!) - Date.parse(a.atendido_em!))
    : lido.itens.toSorted((a, b) => a.prazo.localeCompare(b.prazo));
  const equipe = new Map((await usuarios()).listar().map((x) => [x.email, x.nome]));
  return (
    <Pedidos
      atendidos={atendidos}
      hoje={naClinica(agora(), c.fuso).data}
      itens={itens.map((x) => ({ ...x, ref: referencias().fechar(x.telefone), atendido_por: x.atendido_por && (equipe.get(x.atendido_por) ?? x.atendido_por) }))}
    />
  );
}
