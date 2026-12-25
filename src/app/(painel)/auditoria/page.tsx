import { Unplug } from 'lucide-react';
import type { Metadata } from 'next';
import { Auditoria } from '@/componentes/auditoria';
import { TentarDeNovo } from '@/componentes/tentar';
import { Cabecalho, EstadoVazio } from '@/componentes/ui/basicos';
import { naClinica } from '@/dominio/agenda';
import { descreverAcesso } from '@/dominio/registros';
import { agora, clinica, dados, usuarios } from '@/servidor/contexto';
import { ErroDaApi } from '@/servidor/dados/erros';
import { exigirAdmin } from '@/servidor/sessao';

export const metadata: Metadata = { title: 'Auditoria' };
const LIMITE = 500;

export default async function PaginaDaAuditoria() {
  const u = await exigirAdmin();
  const [c, equipe, lido] = await Promise.all([
    clinica(u),
    usuarios().then((x) => new Map(x.listar().map((p) => [p.email, p.nome]))),
    dados(u).auditoria(LIMITE).then((r) => ({ itens: r.itens, falha: '' }), (e) => { if (e instanceof ErroDaApi) return { itens: undefined, falha: e.message }; throw e; }),
  ]);
  if (!lido.itens)
    return <div className="px-4 pb-10 md:px-6"><Cabecalho titulo="Auditoria" /><EstadoVazio icone={Unplug} titulo="Não deu para abrir a auditoria" acao={<TentarDeNovo />}>{lido.falha}</EstadoVazio></div>;
  return (
    <Auditoria
      hoje={naClinica(agora(), c.fuso).data}
      cheia={lido.itens.length >= LIMITE}
      // A rota tem telefone completo e termo de busca: só a descrição mascarada vai para o navegador.
      itens={lido.itens.map(({ rota, metodo, usuario, id, status, criado_em }) => ({ id, status, criado_em, pessoa: usuario === 'painel' ? 'Painel, sem login' : (equipe.get(usuario) ?? usuario), ...descreverAcesso({ rota, metodo }) }))}
    />
  );
}
