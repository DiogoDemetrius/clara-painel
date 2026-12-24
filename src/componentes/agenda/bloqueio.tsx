'use client';

import { type FormEvent, useId, useState } from 'react';
import { toast } from 'sonner';
import { criarBloqueio, removerBloqueio } from '@/app/(painel)/agenda/acoes';
import { type BloqueioAgrupado, periodoDoBloqueio } from '@/dominio/agenda';
import { type Clinica, nomeDoMedico } from '@/dominio/clinica';
import { Recado } from '../ui/basicos';
import { Botao } from '../ui/botao';
import { Campo, Selecao } from '../ui/campo';
import { Painel } from '../ui/painel';
import { useAcao } from '../usar-acao';

export function NovoBloqueio({ clinica, data, aoFechar }: { clinica: Clinica; data: string; aoFechar: () => void }) {
  const form = useId();
  const [diaInteiro, setDiaInteiro] = useState(false);
  const [de, setDe] = useState(data);
  const [ate, setAte] = useState(data);
  const [erro, setErro] = useState<string>();
  const [avisar, setAvisar] = useState<number>();
  const { ocupado, executar } = useAcao();

  function salvar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const texto = (n: string) => String(f.get(n) ?? '');
    setErro(undefined);
    executar(
      () => criarBloqueio({ titulo: texto('titulo'), medicoId: texto('medico') || null, diaInteiro, de, ate, horaDe: texto('horaDe') || '00:00', horaAte: texto('horaAte') || '00:00' }),
      (r) => {
        toast.success('Horário bloqueado');
        if (r.consultas) setAvisar(r.consultas);
        else aoFechar();
      },
      (x) => setErro(x.erro),
    );
  }

  if (avisar)
    return (
      <Painel aberto aoFechar={aoFechar} titulo="Há consultas nesse período" rodape={<Botao tipo="principal" tamanho="grande" className="w-full" onClick={aoFechar}>Ver na agenda</Botao>}>
        <Recado tom="alerta">
          {avisar === 1 ? 'Uma consulta continua marcada' : `${avisar} consultas continuam marcadas`} dentro do bloqueio. Abra cada uma na agenda para remarcar ou cancelar, e avise o paciente.
        </Recado>
      </Painel>
    );
  return (
    <Painel
      aberto
      aoFechar={aoFechar}
      titulo="Bloquear horário"
      subtitulo="Ninguém marca nesse período, nem a Clara."
      rodape={
        <div className="grid gap-3">
          {erro && <Recado>{erro}</Recado>}
          <Botao type="submit" form={form} tipo="principal" tamanho="grande" ocupado={ocupado}>Bloquear</Botao>
        </div>
      }
    >
      <form id={form} onSubmit={salvar} className="grid gap-5 pt-1">
        <Campo rotulo="Motivo" name="titulo" maxLength={120} placeholder="Reunião, folga, congresso" autoComplete="off" required />
        <Selecao rotulo="Agenda" name="medico" defaultValue="">
          <option value="">Clínica toda</option>
          {clinica.medicos.map((m) => <option key={m.id} value={m.id}>{nomeDoMedico(m)}</option>)}
        </Selecao>
        <label className="flex min-h-11 items-center gap-3 rounded-m border border-linha px-3.5">
          <input type="checkbox" checked={diaInteiro} onChange={(e) => setDiaInteiro(e.target.checked)} className="size-4.5 accent-acao" />
          O dia inteiro
        </label>
        <div className="grid grid-cols-2 gap-3">
          <Campo rotulo="De" type="date" required value={de} onChange={(e) => { setDe(e.target.value); if (e.target.value > ate) setAte(e.target.value); }} className={diaInteiro ? '' : 'col-span-1'} />
          {!diaInteiro && <Campo rotulo="Começa às" name="horaDe" type="time" defaultValue="08:00" required />}
          <Campo rotulo="Até" type="date" required min={de} value={ate} onChange={(e) => setAte(e.target.value)} />
          {!diaInteiro && <Campo rotulo="Termina às" name="horaAte" type="time" defaultValue="12:00" required />}
        </div>
      </form>
    </Painel>
  );
}

export function DetalheDoBloqueio({ bloqueio: b, clinica, aoFechar }: { bloqueio: BloqueioAgrupado; clinica: Clinica; aoFechar: () => void }) {
  const { ocupado, executar } = useAcao();
  const quem = b.da_clinica ? 'Clínica toda' : clinica.medicos.filter((m) => b.medicos.includes(m.id)).map(nomeDoMedico).join(', ');
  return (
    <Painel
      aberto
      aoFechar={aoFechar}
      titulo={b.titulo || 'Bloqueado'}
      subtitulo={quem}
      rodape={b.removivel && (
        <Botao tamanho="grande" className="w-full" ocupado={ocupado} onClick={() => executar(() => removerBloqueio(b.id, b.medico_id), () => { toast.success('Bloqueio removido', { description: 'Os horários voltaram a ficar livres.' }); aoFechar(); })}>
          Remover bloqueio
        </Botao>
      )}
    >
      <p>{periodoDoBloqueio(b)}</p>
      {!b.removivel && <p className="mt-4 rounded-m bg-rebaixo px-3.5 py-3 text-suave">Este compromisso foi criado no Google Agenda. Para mudar ou remover, use o próprio Google Agenda.</p>}
    </Painel>
  );
}
