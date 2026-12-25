'use client';

import { type FormEvent, type ReactNode, useState } from 'react';
import { toast } from 'sonner';
import { bloquearMinhaAgenda, removerMeuBloqueio } from '@/app/(painel)/meu-dia/acoes';
import type { Consulta } from '@/dominio/agenda';
import { type Atalho, consultasNoPeriodo, type Periodo } from '@/dominio/medico';
import { cn } from '../cn';
import { Reler } from '../tempo';
import { Cabecalho, Recado } from '../ui/basicos';
import { Botao } from '../ui/botao';
import { Campo } from '../ui/campo';
import { useAcao } from '../usar-acao';

type Meu = { id: string; titulo: string; quando: string; dia: string };
type Props = { hoje: string; /** Último dia que a tela conhece. */ ate: string; atalhos: Atalho[]; consultas: Pick<Consulta, 'inicio' | 'fim'>[]; meus: Meu[] };
const POUCOS = 4;
const SEM_MOTIVO = 'Indisponível';
const chaveDe = (p: Periodo) => [p.de, p.horaDe, p.horaAte].join();

function Opcao({ marcada, aoMarcar, className, children }: { marcada: boolean; aoMarcar: () => void; className?: string; children: ReactNode }) {
  return (
    <label className={cn('cursor-pointer rounded-g border border-linha bg-superficie px-4 py-3.5 transition-colors hover:bg-rebaixo has-checked:border-acao has-checked:bg-acao-suave has-checked:ring-1 has-checked:ring-acao has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-acao', className)}>
      <input type="radio" name="quando" checked={marcada} onChange={aoMarcar} className="sr-only" />
      {children}
    </label>
  );
}

export function Bloquear({ hoje, ate, atalhos, consultas, meus }: Props) {
  // Pela chave, e não pela posição: a lista muda sozinha com o passar do dia.
  const [escolha, setEscolha] = useState(atalhos[0] ? chaveDe(atalhos[0]) : 'outro');
  const [outro, setOutro] = useState<Periodo>({ diaInteiro: false, de: atalhos.at(-1)?.de ?? hoje, ate: atalhos.at(-1)?.ate ?? hoje, horaDe: '08:00', horaAte: '12:00' });
  const [motivo, setMotivo] = useState('');
  const [erro, setErro] = useState<string>();
  const [todos, setTodos] = useState(false);
  const { ocupado, executar } = useAcao();
  const atalho = escolha === 'outro' ? undefined : atalhos.find((a) => chaveDe(a) === escolha) ?? atalhos[0];
  const periodo: Periodo = atalho ?? outro;
  const marcadas = periodo.de && periodo.ate ? consultasNoPeriodo(consultas, periodo) : 0;
  const mudar = (p: Partial<Periodo>) => setOutro((x) => ({ ...x, ...p }));

  function salvar(e: FormEvent) {
    e.preventDefault();
    setErro(undefined);
    const { diaInteiro, de, ate: fim, horaDe, horaAte } = periodo;
    executar(
      () => bloquearMinhaAgenda({ titulo: motivo.trim() || SEM_MOTIVO, diaInteiro, de, ate: fim, horaDe: diaInteiro ? '00:00' : horaDe, horaAte: diaInteiro ? '00:00' : horaAte }),
      (r) => {
        setMotivo('');
        toast.success('Agenda bloqueada', { description: r.consultas ? `${r.consultas === 1 ? '1 consulta continua marcada' : `${r.consultas} consultas continuam marcadas`}. Avise a recepção para remarcar.` : 'A Clara não oferece mais esses horários.' });
      },
      (f) => setErro(f.erro),
    );
  }

  return (
    <div className="w-full max-w-2xl px-4 pb-10 md:px-6 xl:px-8">
      <Reler avisos={['agenda']} />
      <Cabecalho titulo="Bloquear a agenda"><p className="-mt-2 w-full text-suave">A Clara para de oferecer esses horários na hora.</p></Cabecalho>
      <form onSubmit={salvar} className="grid gap-5">
        <fieldset className="grid grid-cols-2 gap-2.5">
          <legend className="sr-only">Quando</legend>
          {atalhos.map((a) => (
            <Opcao key={chaveDe(a)} marcada={a === atalho} aoMarcar={() => setEscolha(chaveDe(a))}>
              <span className="block text-secao font-semibold">{a.nome}</span>
              <span className="text-suave">{a.detalhe}</span>
            </Opcao>
          ))}
          <Opcao marcada={!atalho} aoMarcar={() => setEscolha('outro')} className="col-span-2"><span className="text-secao font-semibold">Escolher outro dia e horário</span></Opcao>
        </fieldset>
        {!atalho && (
          <div className="grid gap-4">
            <label className="flex min-h-11 items-center gap-3 rounded-m border border-linha bg-superficie px-3.5">
              <input type="checkbox" checked={outro.diaInteiro} onChange={(e) => mudar({ diaInteiro: e.target.checked })} className="size-4.5 accent-acao" />
              O dia inteiro
            </label>
            <div className="grid grid-cols-2 gap-3">
              <Campo rotulo="De" type="date" required min={hoje} max={ate} value={outro.de} onChange={(e) => mudar({ de: e.target.value, ...(e.target.value > outro.ate && { ate: e.target.value }) })} className="min-w-0" />
              {!outro.diaInteiro && <Campo rotulo="Começa às" type="time" required value={outro.horaDe} onChange={(e) => mudar({ horaDe: e.target.value })} className="min-w-0" />}
              <Campo rotulo="Até" type="date" required min={outro.de || hoje} max={ate} value={outro.ate} onChange={(e) => mudar({ ate: e.target.value })} className="min-w-0" />
              {!outro.diaInteiro && <Campo rotulo="Termina às" type="time" required value={outro.horaAte} onChange={(e) => mudar({ horaAte: e.target.value })} className="min-w-0" />}
            </div>
          </div>
        )}
        <Campo rotulo="Motivo, se quiser" value={motivo} onChange={(e) => setMotivo(e.target.value)} maxLength={120} placeholder="Congresso, compromisso" autoComplete="off" ajuda="A recepção vê o motivo na agenda." />
        {marcadas > 0 && (
          <div role="status" className="rounded-g bg-alerta-suave px-4 py-3.5 text-alerta">
            <p className="font-semibold">{marcadas === 1 ? '1 consulta marcada nesse horário' : `${marcadas} consultas marcadas nesse horário`}</p>
            <p className="text-pretty">{marcadas === 1 ? 'Ela continua valendo' : 'Elas continuam valendo'} até a recepção remarcar.</p>
          </div>
        )}
        {erro && <Recado>{erro}</Recado>}
        <Botao type="submit" tipo="principal" tamanho="grande" className="h-12" ocupado={ocupado}>Bloquear {atalho?.frase ?? 'esse período'}</Botao>
      </form>
      {meus.length > 0 && (
        <section aria-label="Meus bloqueios" className="mt-10">
          <h2 className="mb-2 text-secao font-semibold">Meus bloqueios</h2>
          <ul>
            {(todos ? meus : meus.slice(0, POUCOS)).map((b) => <Linha key={b.id} b={b} />)}
          </ul>
          {!todos && meus.length > POUCOS && <Botao tipo="discreto" className="mt-2" onClick={() => setTodos(true)}>Ver mais {meus.length - POUCOS}</Botao>}
        </section>
      )}
    </div>
  );
}

function Linha({ b }: { b: Meu }) {
  const { ocupado, executar } = useAcao();
  return (
    <li className="flex items-center gap-3 border-t border-linha py-3 last:border-b">
      <div className="min-w-0 flex-1"><p className="truncate font-medium">{b.titulo || 'Bloqueado'}</p><p className="text-legenda text-pretty text-suave">{b.quando}</p></div>
      <Botao ocupado={ocupado} aria-label={`Remover ${b.titulo || 'bloqueio'}, ${b.quando}`} onClick={() => executar(() => removerMeuBloqueio(b.id, b.dia), () => toast.success('Bloqueio removido', { description: 'Os horários voltaram a ficar livres.' }))}>Remover</Botao>
    </li>
  );
}
