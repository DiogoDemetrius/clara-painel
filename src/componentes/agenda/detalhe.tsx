'use client';

import { ArrowLeft, Check, MessagesSquare, UserCheck, UserX } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { type ReactNode, useState } from 'react';
import { toast } from 'sonner';
import { cancelarConsulta, confirmarConsulta, registrarPresenca, remarcarConsulta } from '@/app/(painel)/agenda/acoes';
import { enderecoDaConversa } from '@/app/(painel)/conversas/acoes';
import { type Consulta, dataDe, diaPorExtenso, estadoDaConsulta, horaDe, jaComecou, naClinica, nomeDoPaciente, quandoCurto, textoDoLembrete } from '@/dominio/agenda';
import { type Clinica, nomeDoMedico } from '@/dominio/clinica';
import { textoDaRemarcacao, textoDoCancelamento } from '@/dominio/conversas';
import { useAvisarPaciente } from '../conversas/avisar';
import { CopiarTelefone } from '../telefone';
import { Recado } from '../ui/basicos';
import { Botao } from '../ui/botao';
import { Dialogo } from '../ui/dialogo';
import { Painel } from '../ui/painel';
import { useAcao } from '../usar-acao';
import { coresDe, EstadoDaConsulta, Ponto } from './estado';
import { EscolherHorario, primeiraData, useHorarios } from './horarios';

const AVISE = 'O paciente ainda não sabe.';
type Props = { consulta: Consulta; clinica: Clinica; agora: number; aoFechar: () => void; aoVer: (data: string) => void };

export function DetalheDaConsulta(p: Props) {
  const [remarcando, setRemarcando] = useState(false);
  return remarcando ? <Remarcar {...p} aoVoltar={() => setRemarcando(false)} /> : <Resumo {...p} aoRemarcar={() => setRemarcando(true)} />;
}

const Linha = ({ termo, children }: { termo: string; children: ReactNode }) => (
  <div className="flex gap-4"><dt className="w-24 shrink-0 text-suave">{termo}</dt><dd className="min-w-0 flex-1">{children}</dd></div>
);

function Resumo({ consulta: c, clinica, agora, aoFechar, aoRemarcar }: Props & { aoRemarcar: () => void }) {
  const [cancelando, setCancelando] = useState(false);
  const { ocupado, executar } = useAcao();
  const abrindo = useAcao();
  const avisarPaciente = useAvisarPaciente();
  const medico = clinica.medicos.find((m) => m.id === c.medico_id);
  const estado = estadoDaConsulta(c, agora);
  const comecou = jaComecou(c, agora);
  const hoje = naClinica(agora, clinica.fuso).data;
  const rota = useRouter();
  const nome = nomeDoPaciente(c.paciente);
  const marcarPresenca = (v: 'compareceu' | 'faltou') => executar(() => registrarPresenca(c.google_event_id, estado === v ? null : v), () => {});

  return (
    <>
      <Painel
        aberto
        aoFechar={aoFechar}
        titulo={nome}
        subtitulo={<CopiarTelefone telefone={c.paciente.telefone} />}
        rodape={
          <div className="grid gap-2">
            {comecou ? (
              <div role="group" aria-label="Presença" className="grid grid-cols-2 gap-2">
                <Botao tamanho="grande" tipo={estado === 'compareceu' ? 'principal' : 'neutro'} aria-pressed={estado === 'compareceu'} disabled={ocupado} onClick={() => marcarPresenca('compareceu')}><UserCheck aria-hidden />Compareceu</Botao>
                <Botao tamanho="grande" tipo={estado === 'faltou' ? 'perigo' : 'neutro'} aria-pressed={estado === 'faltou'} disabled={ocupado} onClick={() => marcarPresenca('faltou')}><UserX aria-hidden />Faltou</Botao>
              </div>
            ) : (
              !c.confirmada_em && (
                <Botao tipo="principal" tamanho="grande" ocupado={ocupado} onClick={() => executar(() => confirmarConsulta(c.google_event_id), () => toast.success(`Presença de ${nome} confirmada`))}>
                  <Check aria-hidden />Confirmar presença
                </Botao>
              )
            )}
            {medico && estado !== 'compareceu' && (
              <div className="grid grid-cols-2 gap-2">
                <Botao tamanho="grande" onClick={aoRemarcar} className={comecou ? 'col-span-2' : ''}>Remarcar</Botao>
                {!comecou && <Botao tamanho="grande" onClick={() => setCancelando(true)}>Cancelar consulta</Botao>}
              </div>
            )}
          </div>
        }
      >
        <div className="mb-4 flex items-center justify-between gap-3">
          <EstadoDaConsulta estado={estado} className="font-medium" />
          <Botao tipo="discreto" className="-mr-3.5" ocupado={abrindo.ocupado} onClick={() => abrindo.executar(() => enderecoDaConversa(c.paciente.telefone), (r) => rota.push(r.rota, { scroll: false }))}>
            <MessagesSquare aria-hidden />Ver conversa
          </Botao>
        </div>
        <dl className="grid gap-3.5">
          <Linha termo="Quando"><span className="block first-letter:uppercase">{diaPorExtenso(dataDe(c.inicio))}</span>{horaDe(c.inicio)} às {horaDe(c.fim)}</Linha>
          <Linha termo="Médico">
            {medico ? <span className="flex items-baseline gap-2" style={coresDe(clinica.medicos, medico.id)}><Ponto /><span>{nomeDoMedico(medico)}{medico.nome.trim() && <span className="block text-suave">{medico.especialidade}</span>}</span></span> : <>{c.medico_nome}<span className="block text-suave">Não atende mais na clínica</span></>}
          </Linha>
          <Linha termo="Confirmação">{c.confirmada_em ? `Confirmou ${quandoCurto(c.confirmada_em, hoje)}` : 'Ainda não confirmou'}</Linha>
          <Linha termo="Lembrete">{textoDoLembrete(c, clinica, agora)}</Linha>
          <Linha termo={c.status === 'remarcada' ? 'Remarcada' : 'Marcada'}><span className="first-letter:uppercase inline-block">{quandoCurto(c.marcada_em, hoje)}</span></Linha>
        </dl>
      </Painel>
      <Dialogo aberto={cancelando} aoMudar={setCancelando} titulo="Cancelar esta consulta?" descricao={`${nome}, ${diaPorExtenso(dataDe(c.inicio))} às ${horaDe(c.inicio)}. O horário volta a ficar livre e o paciente ainda precisa ser avisado. Depois de cancelar, o texto fica pronto para você enviar.`}>
        <div className="flex justify-end gap-2 max-md:grid max-md:grid-cols-2">
          <Botao onClick={() => setCancelando(false)}>Voltar</Botao>
          <Botao tipo="perigo" ocupado={ocupado} onClick={() => executar(() => cancelarConsulta(c.google_event_id), () => { toast.success('Consulta cancelada', { description: AVISE, duration: 12_000, action: { label: 'Avisar', onClick: () => void avisarPaciente(c.paciente.telefone, textoDoCancelamento({ nome: c.paciente.nome, clinica: clinica.nome, medico: c.medico_nome, inicio: c.inicio })) } }); aoFechar(); }, (f) => { setCancelando(false); toast.error(f.erro); })}>Cancelar consulta</Botao>
        </div>
      </Dialogo>
    </>
  );
}

/** O que dizer depois de remarcar, igual no painel e no arrastar. */
export function avisarRemarcada(c: Consulta, clinica: string, inicio: string, aoVer: (data: string) => void, aoAvisar: (telefone: string, texto: string) => Promise<void>) {
  const dia = dataDe(inicio);
  toast.success(`${nomeDoPaciente(c.paciente)}: ${diaPorExtenso(dia)} às ${horaDe(inicio)}`, {
    description: AVISE,
    duration: 12_000,
    cancel: { label: 'Ver', onClick: () => aoVer(dia) },
    action: { label: 'Avisar', onClick: () => void aoAvisar(c.paciente.telefone, textoDaRemarcacao({ nome: c.paciente.nome, clinica, medico: c.medico_nome, inicio })) },
  });
}

function Remarcar({ consulta: c, clinica, agora, aoFechar, aoVer, aoVoltar }: Props & { aoVoltar: () => void }) {
  const medico = clinica.medicos.find((m) => m.id === c.medico_id)!;
  const avisarPaciente = useAvisarPaciente();
  const [data, setData] = useState(() => primeiraData(medico, clinica, agora, dataDe(c.inicio)));
  const [inicio, setInicio] = useState<string>();
  const [erro, setErro] = useState<string>();
  const { ocupado, executar } = useAcao();
  const livres = useHorarios(medico.id, data);
  const escolhido = livres.horarios.find((h) => h.inicio === inicio)?.inicio;
  const nome = nomeDoPaciente(c.paciente);
  return (
    <Painel
      aberto
      aoFechar={aoFechar}
      titulo={`Remarcar ${nome}`}
      subtitulo={`Está em ${diaPorExtenso(dataDe(c.inicio))} às ${horaDe(c.inicio)}, com ${nomeDoMedico(medico)}`}
      rodape={
        <div className="grid gap-3">
          {erro && <Recado>{erro}</Recado>}
          <div className="flex gap-2">
            <Botao tamanho="grande" onClick={aoVoltar}><ArrowLeft aria-hidden />Voltar</Botao>
            <Botao
              tipo="principal"
              tamanho="grande"
              className="flex-1"
              disabled={!escolhido}
              ocupado={ocupado}
              onClick={() => executar(
                () => remarcarConsulta(c.google_event_id, escolhido!),
                () => { avisarRemarcada(c, clinica.nome, escolhido!, aoVer, avisarPaciente); aoFechar(); },
                (f) => {
                  if (f.codigo === 'horario_ocupado' || f.codigo === 'horario_invalido') {
                    setInicio(undefined);
                    livres.recarregar();
                    setErro('Alguém acabou de pegar esse horário. Atualizei a lista: escolha outro.');
                  } else setErro(f.erro);
                },
              )}
            >
              {escolhido ? `Remarcar para ${horaDe(escolhido)}` : 'Escolha um horário'}
            </Botao>
          </div>
        </div>
      }
    >
      <EscolherHorario clinica={clinica} medico={medico} agora={agora} data={data} aoMudarData={(d) => { setData(d); setInicio(undefined); setErro(undefined); }} livres={livres} escolhido={escolhido} aoEscolher={(i) => { setInicio(i); setErro(undefined); }} />
    </Painel>
  );
}
