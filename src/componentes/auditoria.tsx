'use client';

import { History } from 'lucide-react';
import { useMemo, useState } from 'react';
import { horaDe, nomeDoDia } from '@/dominio/agenda';
import { type Acesso, type Descricao, juntarSeguidos, porDia } from '@/dominio/registros';
import { cn } from './cn';
import { Cabecalho, EstadoVazio, Etiqueta } from './ui/basicos';
import { Selecao } from './ui/campo';

export type AcessoNaTela = Pick<Acesso, 'id' | 'status' | 'criado_em'> & Descricao & { pessoa: string };

/** Quem viu e mudou o quê. Chega aqui já sem telefone completo nem termo de busca. */
export function Auditoria({ itens, hoje, cheia }: { itens: AcessoNaTela[]; hoje: string; cheia: boolean }) {
  const [soMudancas, setSoMudancas] = useState(false);
  const [pessoa, setPessoa] = useState('');
  const pessoas = useMemo(() => [...new Set(itens.map((x) => x.pessoa))].sort((a, b) => a.localeCompare(b, 'pt-BR')), [itens]);
  const visiveis = juntarSeguidos(itens.filter((x) => (!soMudancas || x.muda) && (!pessoa || x.pessoa === pessoa)), (x) => [x.pessoa, x.acao, x.alvo, x.status].join('|'));
  return (
    <div className="px-4 pb-10 md:px-6">
      <Cabecalho titulo="Auditoria" />
      <p className="-mt-2 mb-5 max-w-prose text-pretty text-suave">Quem viu e quem mudou dados de pacientes. Telefones e buscas aparecem mascarados.</p>
      <div className="mb-6 flex flex-wrap items-end gap-3">
        <div role="group" aria-label="Mostrar" className="grid grid-cols-2 rounded-m bg-rebaixo p-0.75 max-md:w-full">
          {[false, true].map((v) => (
            <button key={String(v)} type="button" aria-pressed={soMudancas === v} onClick={() => setSoMudancas(v)} className={cn('h-9.5 rounded-p px-4 transition-colors', soMudancas === v ? 'bg-superficie font-medium shadow-baixa' : 'text-suave hover:text-tinta')}>
              {v ? 'Só mudanças' : 'Tudo'}
            </button>
          ))}
        </div>
        <Selecao rotulo="Pessoa" value={pessoa} onChange={(e) => setPessoa(e.target.value)} className="max-md:w-full md:w-60 md:[&>label]:sr-only">
          <option value="">Todas as pessoas</option>
          {pessoas.map((p) => <option key={p}>{p}</option>)}
        </Selecao>
      </div>
      {!visiveis.length && <div className="rounded-g border border-linha bg-superficie"><EstadoVazio icone={History} titulo="Nada por aqui">Nenhum registro com esse filtro.</EstadoVazio></div>}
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
      {cheia && <p className="text-center text-legenda text-suave">Mostrando os 500 registros mais recentes.</p>}
    </div>
  );
}
