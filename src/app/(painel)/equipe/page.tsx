import type { Metadata } from 'next';
import { usuarios } from '@/servidor/contexto';
import { exigirAdmin } from '@/servidor/sessao';
import { Equipe } from './equipe';

export const metadata: Metadata = { title: 'Equipe' };

export default async function PaginaDaEquipe() {
  const eu = await exigirAdmin();
  return <Equipe pessoas={(await usuarios()).listar()} meuId={eu.id} />;
}
