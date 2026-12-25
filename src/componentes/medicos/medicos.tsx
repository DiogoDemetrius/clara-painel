'use client';

import { CalendarDays, Ellipsis, Pencil, Plus, TriangleAlert, UserRoundCheck, UserRoundX } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { toast } from 'sonner';
import { mudarAtivo } from '@/app/(painel)/medicos/acoes';
import { nomeDoMedico, resumoDosHorarios } from '@/dominio/clinica';
import { type CadastroDeMedicos, conflitos, type MedicoCadastrado } from '@/dominio/medicos';
import { coresDe } from '../agenda/estado';
import { cn } from '../cn';
import { Cabecalho, Etiqueta, Recado } from '../ui/basicos';
import { Botao } from '../ui/botao';
import { Dialogo } from '../ui/dialogo';
import { Menu, MenuConteudo, MenuGatilho, MenuItem, MenuLinha } from '../ui/menu';
import { useAcao } from '../usar-acao';
import { FormularioDoMedico } from './formulario';

type Janela = { tipo: 'novo' } | { tipo: 'editar' | 'desativar'; medico: MedicoCadastrado } | null;
const consultas = (n: number) => `${n} ${n === 1 ? 'consulta marcada' : 'consultas marcadas'}`;

export function Medicos({ cadastro }: { cadastro: CadastroDeMedicos }) {
  const [janela, setJanela] = useState<Janela>(null);
  const [erro, setErro] = useState<string>();
  const { ocupado, executar } = useAcao();
  const abrir = (j: Janela) => { setErro(undefined); setJanela(j); };
  const fechar = () => setJanela(null);
  const ativos = cadastro.itens.filter((m) => m.ativo);
  const desativados = cadastro.itens.filter((m) => !m.ativo);

  const linha = (m: MedicoCadastrado) => {
    const nome = nomeDoMedico(m);
    const horarios = resumoDosHorarios(m.horarios ?? cadastro.padrao.horarios);
    return (
      <li key={m.id} aria-label={nome} style={coresDe(ativos, m.id)} className="relative flex items-center gap-3 border-linha px-4 py-3.5 transition-colors not-first:border-t hover:bg-rebaixo md:gap-4 md:px-5">
        <span aria-hidden className="size-2.5 shrink-0 self-start rounded-full bg-(--m-ponto) mt-1.5" />
        <div className="min-w-0 flex-1 md:grid md:grid-cols-[1.1fr_1fr] md:items-start md:gap-6">
          <div className="min-w-0">
            {/* A linha inteira abre a edição; o menu fica por cima. */}
            <button type="button" aria-label={`${nome}, editar`} onClick={() => abrir({ tipo: 'editar', medico: m })} className={cn('block max-w-full truncate text-left font-medium after:absolute after:inset-0', !m.ativo && 'text-suave')}>{nome}</button>
            <p className="truncate text-legenda text-suave">{m.nome.trim() ? m.especialidade : 'Sem nome cadastrado'}</p>
          </div>
          <div className="min-w-0 text-legenda text-suave max-md:mt-1.5">
            {m.ativo ? (
              <>
                {horarios.map((h) => <p key={h} className="first-letter:uppercase">{h}</p>)}
                <p>{m.duracao_minutos ?? cadastro.padrao.duracao_minutos} min por consulta{m.consultas_futuras > 0 && `, ${m.consultas_futuras} ${m.consultas_futuras === 1 ? 'marcada' : 'marcadas'}`}</p>
              </>
            ) : <p>As consultas antigas continuam na agenda</p>}
            {m.ativo && conflitos(cadastro.nao_atende, m).length > 0 && <Etiqueta tom="alerta" className="mt-1.5"><TriangleAlert className="size-3.5" aria-hidden />Confira o que atende</Etiqueta>}
          </div>
        </div>
        <Menu>
          <MenuGatilho asChild><Botao tipo="discreto" tamanho="icone" className="relative" aria-label={`Opções de ${nome}`}><Ellipsis aria-hidden /></Botao></MenuGatilho>
          <MenuConteudo align="end">
            <MenuItem onSelect={() => abrir({ tipo: 'editar', medico: m })}><Pencil aria-hidden />Editar</MenuItem>
            {m.ativo ? (
              <>
                <MenuItem asChild><Link href={`/agenda?visao=semana&medico=${encodeURIComponent(m.id)}`}><CalendarDays aria-hidden />Ver agenda</Link></MenuItem>
                <MenuLinha />
                <MenuItem perigo onSelect={() => abrir({ tipo: 'desativar', medico: m })}><UserRoundX aria-hidden />Desativar</MenuItem>
              </>
            ) : (
              <MenuItem onSelect={() => executar(() => mudarAtivo(m.id, true), () => { toast.success(`${nome} voltou a atender`, { description: 'A Clara já pode marcar consultas.' }); })}><UserRoundCheck aria-hidden />Reativar</MenuItem>
            )}
          </MenuConteudo>
        </Menu>
      </li>
    );
  };

  const saindo = janela?.tipo === 'desativar' ? janela.medico : undefined;
  return (
    <div className="px-4 pb-10 md:px-6">
      <Cabecalho titulo="Médicos">
        <Botao tipo="principal" onClick={() => abrir({ tipo: 'novo' })}><Plus aria-hidden />Novo médico</Botao>
      </Cabecalho>
      <p className="-mt-2 mb-5 max-w-prose text-pretty text-suave">O que você muda aqui vale na hora para a agenda e para a Clara.</p>
      <ul aria-label="Atendendo" className="overflow-hidden rounded-g border border-linha bg-superficie">{ativos.map(linha)}</ul>
      {desativados.length > 0 && (
        <section aria-labelledby="desativados" className="mt-8">
          <h2 id="desativados" className="mb-2 text-secao font-semibold">Desativados</h2>
          <ul aria-labelledby="desativados" className="overflow-hidden rounded-g border border-linha bg-superficie">{desativados.map(linha)}</ul>
        </section>
      )}

      {(janela?.tipo === 'novo' || janela?.tipo === 'editar') && <FormularioDoMedico medico={janela.tipo === 'editar' ? janela.medico : undefined} cadastro={cadastro} aoFechar={fechar} />}
      <Dialogo
        aberto={!!saindo}
        aoMudar={(a) => !a && fechar()}
        titulo={saindo?.consultas_futuras ? 'Ainda há consultas marcadas' : 'Desativar médico?'}
        descricao={saindo && (saindo.consultas_futuras
          ? `${nomeDoMedico(saindo)} tem ${consultas(saindo.consultas_futuras)}. Remarque ou cancele cada uma, avise os pacientes e volte aqui.`
          : `${nomeDoMedico(saindo)} sai da agenda, e a Clara para de oferecer horários. As consultas antigas continuam guardadas, e dá para reativar depois.`)}
      >
        {saindo && (
          <div className="grid gap-3">
            {erro && <Recado>{erro}</Recado>}
            <div className="flex justify-end gap-2 max-md:grid max-md:grid-cols-2">
              <Botao onClick={fechar}>Voltar</Botao>
              {saindo.consultas_futuras ? (
                <Botao asChild tipo="principal"><Link href={`/agenda?visao=semana&medico=${encodeURIComponent(saindo.id)}`}>Ver agenda</Link></Botao>
              ) : (
                <Botao tipo="perigo" ocupado={ocupado} onClick={() => executar(() => mudarAtivo(saindo.id, false), () => { fechar(); toast.success(`${nomeDoMedico(saindo)} não atende mais`); }, (f) => setErro(f.erro))}>Desativar</Botao>
              )}
            </div>
          </div>
        )}
      </Dialogo>
    </div>
  );
}
