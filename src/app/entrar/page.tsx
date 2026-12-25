import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Marca } from '@/componentes/marca';
import { Botao } from '@/componentes/ui/botao';
import { ambiente } from '@/servidor/ambiente';
import { marca } from '@/servidor/contexto';
import { sessaoAtual } from '@/servidor/sessao';
import { entrarNaDemonstracao } from './acoes';
import { FormularioDeEntrada } from './formulario';
import { Vitrine } from './vitrine';

export const metadata: Metadata = { title: 'Entrar' };

export default async function PaginaDeEntrada() {
  if (await sessaoAtual()) redirect('/');
  const m = await marca();
  const demo = ambiente().MODO_DEMONSTRACAO;
  return (
    <main className="grid min-h-dvh lg:grid-cols-[minmax(26rem,2fr)_3fr]">
      <div className="flex flex-col px-6 py-8 sm:px-12">
        <Marca nome={m.nome} temLogo={m.temLogo} />
        <div className="m-auto w-full max-w-sm py-12">
          <h1 className="text-destaque font-semibold">{demo ? 'Conheça o painel' : 'Que bom ver você'}</h1>
          <p className="mt-2 mb-8 text-secao text-pretty text-suave">
            {demo ? 'Uma clínica inventada, com agenda e conversas de exemplo. Pode mexer à vontade.' : 'Entre para cuidar da agenda e das conversas da clínica.'}
          </p>
          {demo ? (
            <div className="grid gap-3">
              <form action={entrarNaDemonstracao.bind(null, 'recepcao')}>
                <Botao type="submit" tipo="principal" tamanho="grande" className="w-full">Entrar como recepção</Botao>
              </form>
              <form action={entrarNaDemonstracao.bind(null, 'admin')}>
                <Botao type="submit" tamanho="grande" className="w-full">Entrar como administrador</Botao>
              </form>
              <form action={entrarNaDemonstracao.bind(null, 'medico')}>
                <Botao type="submit" tamanho="grande" className="w-full">Entrar como médico</Botao>
              </form>
            </div>
          ) : (
            <FormularioDeEntrada />
          )}
        </div>
        <p className="text-legenda text-suave">{demo ? 'Nenhum dado de paciente real.' : 'Esqueceu a senha? Peça uma nova a quem administra o painel.'}</p>
      </div>
      <Vitrine />
    </main>
  );
}
