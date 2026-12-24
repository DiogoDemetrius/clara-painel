import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Marca } from '@/componentes/marca';
import { marca } from '@/servidor/contexto';
import { sessaoAtual } from '@/servidor/sessao';
import { FormularioDeSenha } from './formulario';

export const metadata: Metadata = { title: 'Trocar senha' };

export default async function PaginaDeSenha() {
  const u = await sessaoAtual();
  if (!u) redirect('/entrar');
  const m = await marca();
  return (
    <main className="flex min-h-dvh flex-col px-6 py-8 sm:px-12">
      <Marca nome={m.nome} temLogo={m.temLogo} />
      <div className="m-auto w-full max-w-sm py-12">
        <h1 className="text-titulo font-semibold">{u.trocarSenha ? 'Crie a sua senha' : 'Trocar senha'}</h1>
        <p className="mt-1.5 mb-7 text-pretty text-suave">
          {u.trocarSenha ? 'É o seu primeiro acesso. Troque a senha provisória por uma só sua.' : 'Os outros aparelhos em que você entrou serão desconectados.'}
        </p>
        <FormularioDeSenha email={u.email} primeira={u.trocarSenha} />
      </div>
    </main>
  );
}
