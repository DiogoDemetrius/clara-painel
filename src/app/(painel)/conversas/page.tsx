import { MessagesSquare } from 'lucide-react';
import { EstadoVazio } from '@/componentes/ui/basicos';
import { exigirSessao } from '@/servidor/sessao';

export default async function PaginaDasConversas() {
  await exigirSessao();
  return <div className="my-auto"><EstadoVazio icone={MessagesSquare} titulo="Escolha uma conversa">Aqui você lê o que a Clara conversou e pode assumir o atendimento.</EstadoVazio></div>;
}
