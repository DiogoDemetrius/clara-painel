import { Unplug } from 'lucide-react';
import type { Metadata } from 'next';
import { Medicos } from '@/componentes/medicos/medicos';
import { TentarDeNovo } from '@/componentes/tentar';
import { Cabecalho, EstadoVazio } from '@/componentes/ui/basicos';
import { dados } from '@/servidor/contexto';
import { ErroDaApi } from '@/servidor/dados/erros';
import { exigirAdmin } from '@/servidor/sessao';

export const metadata: Metadata = { title: 'Médicos' };

export default async function PaginaDosMedicos() {
  const u = await exigirAdmin();
  const lido = await dados(u).medicos().then((cadastro) => ({ cadastro, falha: '' }), (e) => { if (e instanceof ErroDaApi) return { cadastro: undefined, falha: e.message }; throw e; });
  if (lido.cadastro) return <Medicos cadastro={lido.cadastro} />;
  return (
    <div className="px-4 pb-10 md:px-6">
      <Cabecalho titulo="Médicos" />
      <EstadoVazio icone={Unplug} titulo="Não deu para abrir os médicos" acao={<TentarDeNovo />}>{lido.falha}</EstadoVazio>
    </div>
  );
}
