import { CircleCheck, Unplug } from 'lucide-react';
import type { Metadata } from 'next';
import { TentarDeNovo } from '@/componentes/tentar';
import { Reler } from '@/componentes/tempo';
import { Cabecalho, EstadoVazio } from '@/componentes/ui/basicos';
import { horaDe, naClinica, nomeDoDia } from '@/dominio/agenda';
import { explicarAlerta, juntarSeguidos, mascararNumeros, porDia } from '@/dominio/registros';
import { agora, clinica, dados } from '@/servidor/contexto';
import { ErroDaApi } from '@/servidor/dados/erros';
import { exigirAdmin } from '@/servidor/sessao';

export const metadata: Metadata = { title: 'Alertas' };

export default async function PaginaDosAlertas() {
  const u = await exigirAdmin();
  const [c, lido] = await Promise.all([
    clinica(u),
    dados(u).alertas(200).then((r) => ({ itens: r.itens, falha: '' }), (e) => { if (e instanceof ErroDaApi) return { itens: undefined, falha: e.message }; throw e; }),
  ]);
  const hoje = naClinica(agora(), c.fuso).data;
  const itens = juntarSeguidos(lido.itens ?? [], (a) => `${a.tipo}|${a.paciente}|${a.detalhe}`);
  return (
    <div className="px-4 pb-10 md:px-6">
      <Reler />
      <Cabecalho titulo="Alertas" />
      <p className="-mt-2 mb-5 max-w-prose text-pretty text-suave">Falhas técnicas da Clara. O telefone do paciente aparece só com os 4 últimos números.</p>
      {!lido.itens ? <EstadoVazio icone={Unplug} titulo="Não deu para abrir os alertas" acao={<TentarDeNovo />}>{lido.falha}</EstadoVazio> : !itens.length ? (
        <div className="rounded-g border border-linha bg-superficie"><EstadoVazio icone={CircleCheck} titulo="Tudo funcionando">Se a Clara tiver algum problema, ele aparece aqui.</EstadoVazio></div>
      ) : porDia(itens).map((d) => (
        <section key={d.data} aria-label={nomeDoDia(d.data, hoje)} className="mb-6">
          <h2 className="mb-2 text-secao font-semibold">{nomeDoDia(d.data, hoje)}</h2>
          <ul className="rounded-g border border-linha bg-superficie">
            {d.itens.map((a) => {
              const { titulo, dica } = explicarAlerta(a.tipo);
              const paciente = a.paciente?.replace(/\D/g, '').slice(-4);
              return (
                <li key={a.id} className="flex gap-4 border-linha px-4 py-3.5 not-first:border-t md:px-5">
                  <time dateTime={a.criado_em} className="w-11 shrink-0 text-suave">{horaDe(a.criado_em)}</time>
                  <div className="min-w-0 flex-1">
                    <h3 className="font-medium">{titulo}{a.vezes > 1 && <span className="font-normal text-suave"> ({a.vezes} vezes)</span>}</h3>
                    <p className="text-pretty text-suave">{paciente && `Paciente com telefone final ${paciente}. `}{dica}</p>
                    {a.detalhe.trim() && (
                      <details className="mt-1 text-legenda text-suave">
                        <summary className="w-fit cursor-pointer rounded-p py-1 hover:text-tinta">Detalhe técnico</summary>
                        <p className="mt-1 rounded-p bg-rebaixo px-3 py-2 wrap-anywhere whitespace-pre-wrap text-tinta">{mascararNumeros(a.detalhe)}</p>
                      </details>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
