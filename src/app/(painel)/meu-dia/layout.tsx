import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { Dia } from '@/componentes/medico/dia';
import { Estrutura } from '@/componentes/medico/estrutura';
import { SemCadastro } from '@/componentes/medico/sem-cadastro';
import { euMedico } from '@/servidor/medico';
import { exigirMedico } from '@/servidor/sessao';

// O nome do paciente não vai no título: ele ficaria no histórico do navegador.
export const metadata: Metadata = { title: 'Meu dia' };

export default async function EstruturaDoDia({ children }: { children: ReactNode }) {
  await exigirMedico();
  if (!(await euMedico()).medico) return <SemCadastro />;
  return <Estrutura dia={<Dia />}>{children}</Estrutura>;
}
