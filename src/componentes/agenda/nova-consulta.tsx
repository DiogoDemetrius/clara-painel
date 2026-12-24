'use client';

import { type FormEvent, useId, useState } from 'react';
import { toast } from 'sonner';
import { marcarConsulta } from '@/app/(painel)/agenda/acoes';
import { dataDe, diaPorExtenso, horaDe, horarioMaisProximo } from '@/dominio/agenda';
import { type Clinica, nomeDoMedico } from '@/dominio/clinica';
import { normalizarTelefone } from '@/dominio/telefone';
import { Recado } from '../ui/basicos';
import { Botao } from '../ui/botao';
import { Selecao } from '../ui/campo';
import { Painel } from '../ui/painel';
import { useAcao } from '../usar-acao';
import { EscolherHorario, primeiraData, useHorarios } from './horarios';
import { CamposDoPaciente, type DadosDoPaciente } from './paciente';

type Props = { clinica: Clinica; agora: number; medicoId: string; data?: string; minutos?: number; aoFechar: () => void; aoVer: (data: string) => void };

export function NovaConsulta({ clinica, agora, medicoId: medicoInicial, data: dataPedida, minutos, aoFechar, aoVer }: Props) {
  const form = useId();
  const [medicoId, setMedicoId] = useState(medicoInicial);
  const medico = clinica.medicos.find((m) => m.id === medicoId)!;
  const [data, setData] = useState(() => primeiraData(medico, clinica, agora, dataPedida));
  const [inicio, setInicio] = useState<string>();
  const [paciente, setPaciente] = useState<DadosDoPaciente>({ nome: '', telefone: '' });
  const [erro, setErro] = useState<string>();
  const { ocupado, executar } = useAcao();
  const livres = useHorarios(medicoId, data);
  // Veio de um clique na grade: já sugere o horário daquele ponto.
  const sugerido = minutos !== undefined && data === dataPedida ? horarioMaisProximo(livres.horarios, minutos, medico.duracao_minutos)?.inicio : undefined;
  const escolhido = livres.horarios.find((h) => h.inicio === (inicio ?? sugerido))?.inicio;

  function salvar(e: FormEvent) {
    e.preventDefault();
    if (!normalizarTelefone(paciente.telefone)) return setErro('Confira o telefone, com DDD.');
    if (!escolhido) return setErro('Escolha um dos horários livres.');
    setErro(undefined);
    // Nome igual ao do cadastro não precisa ir de novo.
    const nome = paciente.cadastro?.nome?.trim() === paciente.nome.trim() ? '' : paciente.nome;
    executar(
      () => marcarConsulta({ nome, telefone: paciente.telefone, medicoId, inicio: escolhido }),
      () => {
        const dia = dataDe(escolhido);
        toast.success('Consulta marcada', { description: `${paciente.nome}, ${diaPorExtenso(dia)} às ${horaDe(escolhido)}`, action: { label: 'Ver', onClick: () => aoVer(dia) } });
        aoFechar();
      },
      (f) => {
        if (f.codigo === 'horario_ocupado' || f.codigo === 'horario_invalido') {
          setInicio(undefined);
          livres.recarregar();
          setErro('Alguém acabou de pegar esse horário. Atualizei a lista: escolha outro.');
        } else setErro(f.erro);
      },
    );
  }

  return (
    <Painel
      aberto
      aoFechar={aoFechar}
      titulo="Nova consulta"
      rodape={
        <div className="grid gap-3">
          {erro && <Recado>{erro}</Recado>}
          <Botao type="submit" form={form} tipo="principal" tamanho="grande" ocupado={ocupado}>
            {escolhido ? `Marcar para ${horaDe(escolhido)}` : 'Marcar consulta'}
          </Botao>
        </div>
      }
    >
      <form id={form} onSubmit={salvar} className="grid gap-5 pt-1">
        <CamposDoPaciente valor={paciente} aoMudar={setPaciente} />
        <Selecao
          rotulo="Médico"
          value={medicoId}
          onChange={(e) => {
            const m = clinica.medicos.find((x) => x.id === e.target.value)!;
            setMedicoId(m.id);
            setInicio(undefined);
            setData(primeiraData(m, clinica, agora, data));
          }}
        >
          {clinica.medicos.map((m) => <option key={m.id} value={m.id}>{nomeDoMedico(m)}{m.nome.trim() && `, ${m.especialidade}`}</option>)}
        </Selecao>
        <EscolherHorario key={medicoId} clinica={clinica} medico={medico} agora={agora} data={data} aoMudarData={(d) => { setData(d); setInicio(undefined); }} livres={livres} escolhido={escolhido} aoEscolher={setInicio} />
      </form>
    </Painel>
  );
}
