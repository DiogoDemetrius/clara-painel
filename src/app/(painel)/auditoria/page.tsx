import { Unplug } from 'lucide-react';
import type { Metadata } from 'next';
import { Auditoria } from '@/componentes/auditoria';
import { TentarDeNovo } from '@/componentes/tentar';
import { Cabecalho, EstadoVazio } from '@/componentes/ui/basicos';
import { naClinica } from '@/dominio/agenda';
import { descreverAcesso, lerFiltroDaAuditoria } from '@/dominio/registros';
import { agora, clinica, dados, usuarios } from '@/servidor/contexto';
import { ErroDaApi } from '@/servidor/dados/erros';
import { exigirAdmin } from '@/servidor/sessao';

export const metadata: Metadata = { title: 'Auditoria' };
const LIMITE = 500;
const SEM_LOGIN = 'Painel, sem login';

export default async function PaginaDaAuditoria({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const u = await exigirAdmin();
  const [c, equipe, p] = await Promise.all([clinica(u), usuarios().then((x) => x.listar()), searchParams]);
  // No endereço vai o número da pessoa, e não o e-mail.
  const pessoas = [...equipe.map((x) => ({ valor: String(x.id), nome: x.nome, usuario: x.email })), { valor: 'painel', nome: SEM_LOGIN, usuario: 'painel' }];
  const pedido = lerFiltroDaAuditoria(p);
  const escolhida = pessoas.find((x) => x.valor === pedido.pessoa);
  const filtro = { ...pedido, pessoa: escolhida?.valor ?? '' };
  const lido = await dados(u)
    .auditoria({ limite: LIMITE, deslocamento: (filtro.pagina - 1) * LIMITE || undefined, ate_id: filtro.ateId, usuario: escolhida?.usuario, de: filtro.de || undefined, ate: filtro.ate || undefined })
    .then((r) => ({ itens: r.itens, falha: '' }), (e) => { if (e instanceof ErroDaApi) return { itens: undefined, falha: e.message }; throw e; });
  if (!lido.itens)
    return <div className="px-4 pb-10 md:px-6"><Cabecalho titulo="Auditoria" /><EstadoVazio icone={Unplug} titulo="Não deu para abrir a auditoria" acao={<TentarDeNovo />}>{lido.falha}</EstadoVazio></div>;
  const nomes = new Map(pessoas.map((x) => [x.usuario, x.nome]));
  const medicos = new Set(equipe.filter((x) => x.perfil === 'medico').map((x) => x.email));
  return (
    <Auditoria
      hoje={naClinica(agora(), c.fuso).data}
      filtro={{ ...filtro, ateId: filtro.ateId ?? lido.itens[0]?.id }}
      temMais={lido.itens.length >= LIMITE}
      pessoas={pessoas.map(({ valor, nome }) => ({ valor, nome }))}
      // A rota tem telefone completo e termo de busca: só a descrição mascarada vai para o navegador.
      itens={lido.itens.map(({ rota, metodo, usuario, id, status, criado_em }) => ({ id, status, criado_em, pessoa: nomes.get(usuario) ?? usuario, ...descreverAcesso({ rota, metodo }, medicos.has(usuario)) }))}
    />
  );
}
