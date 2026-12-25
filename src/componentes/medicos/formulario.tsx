'use client';

import { Copy } from 'lucide-react';
import { type FormEvent, useId, useState } from 'react';
import { toast } from 'sonner';
import { criarMedico, editarMedico } from '@/app/(painel)/medicos/acoes';
import { nomeDoMedico, resumoDosHorarios } from '@/dominio/clinica';
import { type CadastroDeMedicos, conflitos, type DadosDoMedico, LIMITES, type MedicoCadastrado, mudancas, problemaDosHorarios, type Semana } from '@/dominio/medicos';
import { Recado } from '../ui/basicos';
import { Botao } from '../ui/botao';
import { Campo, Opcoes, TextoLongo } from '../ui/campo';
import { Painel } from '../ui/painel';
import { useAcao } from '../usar-acao';
import { HorariosDaSemana } from './horarios';

type Props = { medico?: MedicoCadastrado; cadastro: CadastroDeMedicos; aoFechar: () => void };
const VAZIO: DadosDoMedico = { nome: '', especialidade: '', atende: '', calendar_id: '', duracao_minutos: null, intervalo_minutos: null, valores: null, horarios: null };

export function FormularioDoMedico({ medico, cadastro, aoFechar }: Props) {
  const { padrao } = cadastro;
  const form = useId();
  const inicial = medico ?? VAZIO;
  const [especialidade, setEspecialidade] = useState(inicial.especialidade);
  const [atende, setAtende] = useState(inicial.atende);
  const [horarios, setHorarios] = useState<Semana | null>(inicial.horarios);
  const [propria, setPropria] = useState(!!inicial.calendar_id);
  const [erro, setErro] = useState<string>();
  const { ocupado, executar } = useAcao();
  const conflito = conflitos(cadastro.nao_atende, { especialidade, atende });
  const marcadas = medico?.consultas_futuras ?? 0;

  function salvar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const texto = (n: string) => String(f.get(n) ?? '').trim();
    const numero = (n: string) => (texto(n) ? Number(texto(n)) : null);
    const problema = horarios && problemaDosHorarios(horarios);
    if (problema) return setErro(problema);
    const dados: DadosDoMedico = {
      nome: texto('nome'), especialidade: texto('especialidade'), atende: texto('atende'), valores: texto('valores') || null,
      duracao_minutos: numero('duracao'), intervalo_minutos: numero('intervalo'), horarios,
      // Com consultas marcadas, ou sem ligação com o Google, o campo não aparece e a agenda fica como está.
      calendar_id: marcadas || (propria && !cadastro.email_da_agenda) ? inicial.calendar_id : propria ? texto('agenda') : '',
    };
    const nome = nomeDoMedico(dados);
    const mudou = medico ? mudancas(inicial, dados) : dados;
    if (!Object.keys(mudou).length) return aoFechar();
    setErro(undefined);
    executar(
      () => (medico ? editarMedico(medico.id, mudou) : criarMedico(dados)),
      () => { toast.success(medico ? `${nome}: alterações salvas` : `${nome} já pode atender`, { description: medico?.ativo === false ? undefined : 'A Clara já está usando.' }); aoFechar(); },
      (x) => setErro(x.erro),
    );
  }

  return (
    <Painel
      aberto
      manterAberto
      aoFechar={aoFechar}
      titulo={medico ? nomeDoMedico(medico) : 'Novo médico'}
      subtitulo={medico ? 'Vale para as próximas marcações. As consultas já marcadas não mudam.' : 'Só a especialidade é obrigatória.'}
      rodape={
        <div className="grid gap-3">
          {erro && <Recado>{erro}</Recado>}
          <Botao type="submit" form={form} tipo="principal" tamanho="grande" ocupado={ocupado}>{medico ? 'Salvar' : 'Cadastrar'}</Botao>
        </div>
      }
    >
      <form id={form} onSubmit={salvar} className="grid grid-cols-1 gap-5 pt-1">
        <Campo rotulo="Nome" name="nome" defaultValue={inicial.nome} maxLength={LIMITES.nome} placeholder="Dra. Lúcia Ramos" ajuda="Como a Clara fala com o paciente. Sem nome, ela usa a especialidade." autoComplete="off" />
        <Campo rotulo="Especialidade" name="especialidade" value={especialidade} onChange={(e) => setEspecialidade(e.target.value)} maxLength={LIMITES.especialidade} autoComplete="off" required pattern=".*\S.*" />
        <TextoLongo rotulo="O que atende" name="atende" value={atende} onChange={(e) => setAtende(e.target.value)} maxLength={LIMITES.atende} rows={4} placeholder="Consultas de rotina, vacinação" ajuda="A Clara lê isto para escolher o médico certo para cada paciente." />
        {conflito.length > 0 && <Recado tom="alerta">A clínica diz que não atende: {conflito.join(', ').toLowerCase()}. Confira, para a Clara não receber orientações opostas.</Recado>}

        <fieldset className="grid min-w-0 grid-cols-1 gap-3 border-t border-linha pt-5">
          <legend className="sr-only">Dias e horários</legend>
          <p aria-hidden className="text-secao font-semibold">Dias e horários</p>
          <label className="flex min-h-11 items-center gap-3 rounded-m border border-linha px-3.5 py-2.5">
            <input type="checkbox" checked={!horarios} onChange={(e) => { setErro(undefined); setHorarios(e.target.checked ? null : (inicial.horarios ?? structuredClone(padrao.horarios))); }} className="size-4.5 shrink-0 accent-acao" />
            <span>Usar o horário da clínica<span className="block text-legenda text-suave first-letter:uppercase">{resumoDosHorarios(padrao.horarios).join('; ')}</span></span>
          </label>
          {horarios && <HorariosDaSemana valor={horarios} padrao={padrao.horarios} aoMudar={(h) => { setErro(undefined); setHorarios(h); }} />}
        </fieldset>

        <div className="grid grid-cols-2 gap-3">
          <Campo rotulo="Duração (min)" name="duracao" type="number" inputMode="numeric" min={LIMITES.duracao.min} max={LIMITES.duracao.max} defaultValue={inicial.duracao_minutos ?? ''} placeholder={String(padrao.duracao_minutos)} ajuda={`Vazio: ${padrao.duracao_minutos}, como a clínica`} />
          <Campo rotulo="Intervalo (min)" name="intervalo" type="number" inputMode="numeric" min={LIMITES.intervalo.min} max={LIMITES.intervalo.max} defaultValue={inicial.intervalo_minutos ?? ''} placeholder={String(padrao.intervalo_minutos)} ajuda={`Vazio: ${padrao.intervalo_minutos}, como a clínica`} />
        </div>
        <TextoLongo rotulo="Valores" name="valores" defaultValue={inicial.valores ?? ''} maxLength={LIMITES.valores} placeholder={padrao.valores} ajuda="O que a Clara responde sobre preço. Vazio, usa o texto da clínica." />

        <div className="grid gap-3 border-t border-linha pt-5">
          {marcadas > 0 ? (
            <>
              <p className="text-secao font-semibold">Agenda do Google</p>
              <p className="rounded-m bg-rebaixo px-3.5 py-3 text-suave">{inicial.calendar_id ? 'Usa uma agenda própria.' : 'Usa a agenda da clínica.'} Para trocar, antes remarque ou cancele {marcadas === 1 ? 'a consulta marcada' : `as ${marcadas} consultas marcadas`}.</p>
            </>
          ) : (
            <div onChange={(e) => { const alvo = e.target as HTMLInputElement; if (alvo.name === 'onde') setPropria(alvo.value === 'propria'); }}>
              <Opcoes
                rotulo="Agenda do Google"
                name="onde"
                inicial={propria ? 'propria' : 'clinica'}
                opcoes={[
                  { valor: 'clinica', texto: 'Na agenda da clínica', nota: 'Nada a configurar. As consultas ficam separadas por médico.' },
                  { valor: 'propria', texto: 'Em uma agenda própria', nota: 'O médico vê as consultas no Google Agenda dele.' },
                ]}
              />
            </div>
          )}
          {propria && !marcadas && <AgendaPropria email={cadastro.email_da_agenda} inicial={inicial.calendar_id} />}
        </div>
      </form>
    </Painel>
  );
}

function AgendaPropria({ email, inicial }: { email: string | null; inicial: string }) {
  if (!email) return <Recado tom="alerta">A automação ainda não está ligada ao Google Agenda. Peça ao suporte para concluir essa ligação.</Recado>;
  return (
    <div className="grid gap-4">
      <ol className="grid list-decimal gap-2.5 pl-5 marker:text-suave">
        <li>No computador, abra o Google Agenda do médico e entre em <strong className="font-medium">Configurações e compartilhamento</strong> da agenda dele.</li>
        <li>
          Compartilhe com este e-mail, com permissão para <strong className="font-medium">fazer alterações nos eventos</strong>:
          <span className="mt-1.5 flex items-center gap-1 rounded-m bg-rebaixo py-1 pr-1 pl-3">
            <span className="min-w-0 flex-1 text-legenda break-all select-all">{email}</span>
            <Botao tipo="discreto" tamanho="icone" aria-label="Copiar e-mail" onClick={() => navigator.clipboard.writeText(email).then(() => toast.success('E-mail copiado.'), () => toast.error('Não deu para copiar. Selecione o e-mail e copie.'))}><Copy aria-hidden /></Botao>
          </span>
        </li>
        <li>Na mesma página, em <strong className="font-medium">Integrar agenda</strong>, copie o ID da agenda e cole aqui.</li>
      </ol>
      <Campo rotulo="ID da agenda" name="agenda" defaultValue={inicial} maxLength={LIMITES.calendar_id} placeholder="abc123@group.calendar.google.com" ajuda="Ao salvar, o painel testa se a Clara consegue usar essa agenda." autoComplete="off" autoCapitalize="none" spellCheck={false} required />
    </div>
  );
}
