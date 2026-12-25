import type { Metadata } from 'next';
import { nomeDoMedico } from '@/dominio/clinica';
import { clinica, usuarios } from '@/servidor/contexto';
import { ErroDaApi } from '@/servidor/dados/erros';
import { exigirAdmin } from '@/servidor/sessao';
import { Equipe } from './equipe';

export const metadata: Metadata = { title: 'Equipe' };

export default async function PaginaDaEquipe() {
  const eu = await exigirAdmin();
  // Sem a automação, a equipe continua acessível. Só não dá para escolher o médico.
  const medicos = await clinica(eu).then((c) => c.medicos.map((m) => ({ id: m.id, nome: nomeDoMedico(m) })), (e) => { if (e instanceof ErroDaApi) return []; throw e; });
  return <Equipe medicos={medicos} pessoas={(await usuarios()).listar()} meuId={eu.id} />;
}
