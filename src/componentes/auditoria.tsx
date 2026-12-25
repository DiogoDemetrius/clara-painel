'use client';

import { ChevronLeft, ChevronRight, History } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { type ChangeEvent, useState, useTransition } from 'react';
import { horaDe, nomeDoDia } from '@/dominio/agenda';
import { type Acesso, type Descricao, enderecoDaAuditoria, type FiltroNaTela, juntarSeguidos, porDia } from '@/dominio/registros';
import { cn } from './cn';
import { Cabecalho, EstadoVazio, Etiqueta } from './ui/basicos';
import { Botao } from './ui/botao';
import { Campo, Selecao } from './ui/campo';

export type AcessoNaTela = Pick<Acesso, 'id' | 'status' | 'criado_em'> & Descricao & { pessoa: string };

type Props = { itens: AcessoNaTela[]; hoje: string; filtro: FiltroNaTela; temMais: boolean; pessoas: { valor: string; nome: string }[] };

/** Quem viu e mudou o quê. Chega aqui já sem telefone completo nem termo de busca. */
export function Auditoria({ itens, hoje, filtro, temMais, pessoas }: Props) {
  const rota = useRouter();
  const [lendo, iniciar] = useTransition();
  const [soMudancas, setSoMudancas] = useState(false);
  const visiveis = juntarSeguidos(itens.filter((x) => !soMudancas || x.muda), (x) => [x.pessoa, x.acao, x.alvo, x.status].join('|'));
  const filtrar = (f: Partial<FiltroNaTela>) => iniciar(() => rota.push(enderecoDaAuditoria({ ...filtro, pagina: 1, ...f }), { scroll: false }));
  // O campo de data avisa a cada tecla: 0002, 0020... só vale a partir de um ano de verdade.
  const mudarData = (campo: 'de' | 'ate') => (e: ChangeEvent<HTMLInputElement>) => { const v = e.target.value; if (!v || v >= '2000') filtrar({ [campo]: v }); };
  const filtrado = !!(filtro.pessoa || filtro.de || filtro.ate);
  const pagina = (n: number) => enderecoDaAuditoria({ ...filtro, pagina: n });
  return (
    <div className="px-4 pb-10 md:px-6">
      <Cabecalho titulo="Auditoria" />
      <p className="-mt-2 mb-5 max-w-prose text-pretty text-suave">Quem viu e quem mudou dados de pacientes. Telefones e buscas aparecem mascarados.</p>
      <div className="mb-6 flex flex-wrap items-end gap-3 max-md:grid max-md:grid-cols-2">
        <div role="group" aria-label="Mostrar" className="grid grid-cols-2 rounded-m bg-rebaixo p-0.75 max-md:col-span-2">
          {[false, true].map((v) => (
            <button key={String(v)} type="button" aria-pressed={soMudancas === v} onClick={() => setSoMudancas(v)} className={cn('h-9.5 rounded-p px-4 transition-colors', soMudancas === v ? 'bg-superficie font-medium shadow-baixa' : 'text-suave hover:text-tinta')}>
              {v ? 'Só mudanças' : 'Tudo'}
            </button>
          ))}
        </div>
        <Selecao rotulo="Pessoa" value={filtro.pessoa} onChange={(e) => filtrar({ pessoa: e.target.value })} className="max-md:col-span-2 md:w-56">
          <option value="">Todas as pessoas</option>
          {pessoas.map((p) => <option key={p.valor} value={p.valor}>{p.nome}</option>)}
        </Selecao>
        <Campo key={`de ${filtro.de}`} rotulo="De" type="date" defaultValue={filtro.de} max={filtro.ate || hoje} onChange={mudarData('de')} className="min-w-0 md:w-40" />
        <Campo key={`ate ${filtro.ate}`} rotulo="Até" type="date" defaultValue={filtro.ate} min={filtro.de || undefined} max={hoje} onChange={mudarData('ate')} className="min-w-0 md:w-40" />
        {filtrado && <Botao tipo="discreto" tamanho="grande" className="max-md:col-span-2" onClick={() => filtrar({ pessoa: '', de: '', ate: '' })}>Limpar filtros</Botao>}
      </div>
      <div aria-busy={lendo || undefined} className={cn('transition-opacity', lendo && 'opacity-55')}>
      {!visiveis.length && <div className="rounded-g border border-linha bg-superficie"><EstadoVazio icone={History} titulo="Nada por aqui">{soMudancas && itens.length ? 'Só leituras nesta página, nenhuma mudança.' : 'Nenhum registro com esse filtro.'}</EstadoVazio></div>}
      {porDia(visiveis).map((d) => (
        <section key={d.data} aria-label={nomeDoDia(d.data, hoje)} className="mb-6">
          <h2 className="mb-2 text-secao font-semibold">{nomeDoDia(d.data, hoje)}</h2>
          <ul className="rounded-g border border-linha bg-superficie">
            {d.itens.map((x) => (
              <li key={x.id} className="grid grid-cols-[2.75rem_1fr_auto] items-center gap-x-4 border-linha px-4 py-3 not-first:border-t md:grid-cols-[2.75rem_12rem_1fr_auto] md:px-5">
                <time dateTime={x.criado_em} className="self-start text-suave">{horaDe(x.criado_em)}</time>
                <p className="truncate text-suave max-md:order-last max-md:col-start-2">{x.pessoa}</p>
                <p className="min-w-0"><span className={cn(x.muda && 'font-medium')}>{x.acao}</span>{x.alvo && <span className="text-suave">, {x.alvo}</span>}{x.vezes > 1 && <span className="text-suave"> ({x.vezes} vezes{horaDe(x.desde) !== horaDe(x.criado_em) && ` desde ${horaDe(x.desde)}`})</span>}</p>
                {x.status >= 400 ? <Etiqueta tom="alerta">Não concluído</Etiqueta> : <span />}
              </li>
            ))}
          </ul>
        </section>
      ))}
      {(temMais || filtro.pagina > 1) && (
        <nav aria-label="Páginas" className="flex items-center justify-center gap-3">
          {filtro.pagina > 1 && <Botao asChild><Link href={pagina(filtro.pagina - 1)}><ChevronLeft aria-hidden />Mais novos</Link></Botao>}
          <span className="text-legenda text-suave">Página {filtro.pagina}</span>
          {temMais && <Botao asChild><Link href={pagina(filtro.pagina + 1)}>Mais antigos<ChevronRight aria-hidden /></Link></Botao>}
        </nav>
      )}
      </div>
    </div>
  );
}
