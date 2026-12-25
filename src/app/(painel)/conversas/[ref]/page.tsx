import { MessageCircleDashed, Unplug } from 'lucide-react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Conversa } from '@/componentes/conversas/conversa';
import { TentarDeNovo } from '@/componentes/tentar';
import { EstadoVazio } from '@/componentes/ui/basicos';
import { Botao } from '@/componentes/ui/botao';
import { ambiente } from '@/servidor/ambiente';
import { agora, clinica, dados, referencias } from '@/servidor/contexto';
import { conversaNaTela } from '@/servidor/conversas';
import { ErroDaApi } from '@/servidor/dados/erros';
import { exigirSessao } from '@/servidor/sessao';

export default async function PaginaDaConversa({ params }: { params: Promise<{ ref: string }> }) {
  const u = await exigirSessao();
  const telefone = referencias().abrir((await params).ref);
  if (!telefone) redirect('/conversas');
  const [c, lida] = await Promise.all([
    clinica(u),
    dados(u).conversa(telefone.replace(/\D/g, '')).then(
      async (c) => ({ conversa: await conversaNaTela(c), falha: undefined }),
      (e) => { if (e instanceof ErroDaApi) return { conversa: undefined, falha: e }; throw e; },
    ),
  ]);
  if (lida.conversa) return <Conversa conversa={lida.conversa} clinica={c} agora={agora()} relogioParado={ambiente().MODO_DEMONSTRACAO} />;
  const nada = lida.falha.codigo === 'conversa_nao_encontrada';
  return (
    <div className="my-auto">
      <EstadoVazio
        icone={nada ? MessageCircleDashed : Unplug}
        titulo={nada ? 'Nenhuma conversa por aqui' : 'Não deu para abrir a conversa'}
        acao={<div className="flex gap-2"><Botao asChild tipo="discreto"><Link href="/conversas">Ver todas</Link></Botao>{!nada && <TentarDeNovo />}</div>}
      >
        {nada ? 'Este telefone ainda não tem conversa nem cadastro na clínica.' : lida.falha.message}
      </EstadoVazio>
    </div>
  );
}
