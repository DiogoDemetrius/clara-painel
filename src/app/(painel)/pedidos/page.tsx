import type { Metadata } from 'next';
import { Pedidos } from '@/componentes/pedidos/pedidos';
import { TentarDeNovo } from '@/componentes/tentar';
import { Cabecalho, EstadoVazio } from '@/componentes/ui/basicos';
import { naClinica } from '@/dominio/agenda';
import { mesmoTelefone } from '@/dominio/telefone';
import { Unplug } from 'lucide-react';
import { agora, clinica, dados, referencias, usuarios } from '@/servidor/contexto';
import { ErroDaApi } from '@/servidor/dados/erros';
import { exigirSessao } from '@/servidor/sessao';

export const metadata: Metadata = { title: 'Pedidos LGPD' };

/** A API manda só o telefone. O nome ajuda a recepção, mas a lista abre sem ele. */
const MAX_NOMES = 12;

export default async function PaginaDosPedidos({ searchParams }: { searchParams: Promise<{ ver?: string | string[] }> }) {
  const u = await exigirSessao();
  const [p, c] = await Promise.all([searchParams, clinica(u)]);
  const atendidos = p.ver === 'atendidos';
  const d = dados(u);
  const lido = await d.pedidos(atendidos).then((r) => ({ itens: r.itens, falha: '' }), (e) => { if (e instanceof ErroDaApi) return { itens: undefined, falha: e.message }; throw e; });
  if (!lido.itens)
    return <div className="px-4 pb-10 md:px-6"><Cabecalho titulo="Pedidos LGPD" /><EstadoVazio icone={Unplug} titulo="Não deu para abrir os pedidos" acao={<TentarDeNovo />}>{lido.falha}</EstadoVazio></div>;

  const itens = atendidos
    ? lido.itens.filter((x) => x.atendido_em).toSorted((a, b) => Date.parse(b.atendido_em!) - Date.parse(a.atendido_em!))
    : lido.itens.toSorted((a, b) => a.prazo.localeCompare(b.prazo));
  const equipe = new Map((await usuarios()).listar().map((x) => [x.email, x.nome]));
  const nomes = await Promise.all(itens.map(async ({ telefone }, i) => {
    if (atendidos || i >= MAX_NOMES) return null;
    const r = await d.conversas({ busca: telefone.replace(/\D/g, '').slice(-8), limite: 5 }).catch((e) => { if (e instanceof ErroDaApi) return null; throw e; });
    return r?.itens.find((x) => mesmoTelefone(x.telefone, telefone))?.nome ?? null;
  }));
  return (
    <Pedidos
      atendidos={atendidos}
      hoje={naClinica(agora(), c.fuso).data}
      itens={itens.map((x, i) => ({ ...x, nome: nomes[i] ?? null, ref: referencias().fechar(x.telefone), atendido_por: x.atendido_por && (equipe.get(x.atendido_por) ?? x.atendido_por) }))}
    />
  );
}
