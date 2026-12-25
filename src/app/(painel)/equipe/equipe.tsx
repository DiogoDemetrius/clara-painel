'use client';

import { Copy, Ellipsis, KeyRound, Plus, Stethoscope, UserRound, UserRoundCheck, UserRoundX } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { toast } from 'sonner';
import { cn } from '@/componentes/cn';
import { Avatar, Cabecalho, Etiqueta, Recado } from '@/componentes/ui/basicos';
import { Botao } from '@/componentes/ui/botao';
import { Campo, Opcoes, Selecao } from '@/componentes/ui/campo';
import { Dialogo } from '@/componentes/ui/dialogo';
import { Menu, MenuConteudo, MenuGatilho, MenuItem, MenuLinha } from '@/componentes/ui/menu';
import { useAcao } from '@/componentes/usar-acao';
import { type Perfil, PERFIS, type Usuario } from '@/dominio/equipe';
import { convidar, gerarNovaSenha, mudarAcesso, mudarPerfil } from './acoes';

type Janela = { tipo: 'nova' } | { tipo: 'perfil'; pessoa: Usuario } | { tipo: 'senha'; nome: string; senha: string } | { tipo: 'confirmar'; pessoa: Usuario; acao: 'senha' | 'desativar' } | null;

type MedicoDaLista = { id: string; nome: string };

function CamposDoAcesso({ medicos, inicial = { perfil: 'recepcao', medicoId: null }, soAdmin }: { medicos: MedicoDaLista[]; inicial?: Pick<Usuario, 'perfil' | 'medicoId'>; /** No próprio acesso, o perfil não muda. */ soAdmin?: boolean }) {
  const [perfil, setPerfil] = useState<string>(inicial.perfil);
  const perfis: { valor: Perfil; texto: string; nota: string }[] = [
    { valor: 'recepcao', texto: PERFIS.recepcao, nota: 'Agenda, conversas e pedidos LGPD.' },
    { valor: 'medico', texto: PERFIS.medico, nota: 'Só a própria agenda, com o resumo e os arquivos dos próprios pacientes.' },
    { valor: 'admin', texto: PERFIS.admin, nota: 'Tudo da recepção, mais médicos, equipe, alertas e auditoria.' },
  ];
  return (
    <>
      {soAdmin ? <input type="hidden" name="perfil" value="admin" /> : <Opcoes rotulo="Perfil" name="perfil" inicial={inicial.perfil} aoMudar={setPerfil} opcoes={perfis} />}
      {perfil !== 'recepcao' && (
        <Selecao key={perfil} rotulo={perfil === 'medico' ? 'Quem é na lista de médicos' : 'Também atende pacientes?'} name="medico" defaultValue={inicial.medicoId ?? ''} required={perfil === 'medico'}>
          <option value="" disabled={perfil === 'medico'}>{perfil === 'medico' ? 'Escolha' : 'Não atende'}</option>
          {medicos.map((m) => <option key={m.id} value={m.id}>{m.nome}</option>)}
        </Selecao>
      )}
    </>
  );
}

export function Equipe({ pessoas, medicos, meuId }: { pessoas: Usuario[]; medicos: MedicoDaLista[]; meuId: number }) {
  const [janela, setJanela] = useState<Janela>(null);
  const [erro, setErro] = useState<string>();
  const { ocupado, executar } = useAcao();
  const mostrarErro = (f: { erro: string }) => setErro(f.erro);
  const abrir = (j: Janela) => { setErro(undefined); setJanela(j); };

  const avisar = (texto: string) => () => { setJanela(null); toast.success(texto); };

  function criar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setErro(undefined);
    executar(() => convidar(f), (r) => setJanela({ tipo: 'senha', nome: r.nome, senha: r.senha }), mostrarErro);
  }

  function salvarPerfil(e: FormEvent<HTMLFormElement>, p: Usuario) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setErro(undefined);
    executar(() => mudarPerfil(p.id, f), avisar(p.id === meuId ? 'Seu acesso foi atualizado.' : `Acesso de ${p.nome} atualizado.`), mostrarErro);
  }

  return (
    <div className="px-4 pb-10 md:px-6">
      <Cabecalho titulo="Equipe">
        <Botao tipo="principal" onClick={() => abrir({ tipo: 'nova' })}><Plus aria-hidden />Nova pessoa</Botao>
      </Cabecalho>
      <ul className="rounded-g border border-linha bg-superficie">
        {pessoas.map((p) => (
          <li key={p.id} className="flex items-center gap-3 border-linha px-4 py-3 not-first:border-t md:px-5">
            <Avatar nome={p.nome} />
            <div className="min-w-0 flex-1">
              <p className={cn('truncate font-medium', !p.ativo && 'text-suave')}>{p.nome}{p.id === meuId && <span className="font-normal text-suave"> (você)</span>}</p>
              <p className="truncate text-legenda text-suave">{p.email}</p>
            </div>
            <div className="flex flex-wrap justify-end gap-1.5">
              {!p.ativo ? <Etiqueta>Sem acesso</Etiqueta> : p.trocarSenha && <Etiqueta tom="alerta" className="max-md:hidden">Primeiro acesso pendente</Etiqueta>}
              {p.perfil === 'admin' && p.medicoId && <Etiqueta className="max-md:hidden">{PERFIS.medico}</Etiqueta>}
              <Etiqueta tom={p.perfil === 'admin' && p.ativo ? 'acao' : 'neutro'}>{PERFIS[p.perfil]}</Etiqueta>
            </div>
            <Menu>
              <MenuGatilho asChild><Botao tipo="discreto" tamanho="icone" aria-label={`Opções de ${p.nome}`}><Ellipsis aria-hidden /></Botao></MenuGatilho>
              <MenuConteudo align="end">
                {p.id === meuId ? (
                  <MenuItem onSelect={() => abrir({ tipo: 'perfil', pessoa: p })}><Stethoscope aria-hidden />Também atendo pacientes</MenuItem>
                ) : p.ativo ? (
                  <>
                    <MenuItem onSelect={() => abrir({ tipo: 'perfil', pessoa: p })}><UserRound aria-hidden />Mudar perfil</MenuItem>
                    <MenuItem onSelect={() => abrir({ tipo: 'confirmar', pessoa: p, acao: 'senha' })}><KeyRound aria-hidden />Gerar nova senha</MenuItem>
                    <MenuLinha />
                    <MenuItem perigo onSelect={() => abrir({ tipo: 'confirmar', pessoa: p, acao: 'desativar' })}><UserRoundX aria-hidden />Tirar acesso</MenuItem>
                  </>
                ) : (
                  <MenuItem onSelect={() => executar(() => mudarAcesso(p.id, true), avisar(`${p.nome} pode entrar de novo.`))}><UserRoundCheck aria-hidden />Devolver acesso</MenuItem>
                )}
              </MenuConteudo>
            </Menu>
          </li>
        ))}
      </ul>

      <Dialogo aberto={janela?.tipo === 'nova'} aoMudar={(a) => !a && setJanela(null)} titulo="Nova pessoa" descricao="Ela recebe uma senha provisória e cria a própria no primeiro acesso.">
        <form onSubmit={criar} className="grid gap-4">
          <Campo rotulo="Nome" name="nome" autoComplete="off" maxLength={80} required />
          <Campo rotulo="E-mail" name="email" type="email" autoComplete="off" required />
          <CamposDoAcesso medicos={medicos} />
          {erro && <Recado>{erro}</Recado>}
          <Botao type="submit" tipo="principal" tamanho="grande" ocupado={ocupado}>Criar acesso</Botao>
        </form>
      </Dialogo>

      <Dialogo aberto={janela?.tipo === 'perfil'} aoMudar={(a) => !a && setJanela(null)} titulo={janela?.tipo === 'perfil' && janela.pessoa.id === meuId ? 'Meus atendimentos' : 'Mudar perfil'} descricao={janela?.tipo === 'perfil' && (janela.pessoa.id === meuId ? 'Quem atende ganha também as telas Meu dia, Minha semana e Bloquear agenda.' : `Vale na hora para ${janela.pessoa.nome}.`)}>
        {janela?.tipo === 'perfil' && (
          <form onSubmit={(e) => salvarPerfil(e, janela.pessoa)} className="grid gap-4">
            <CamposDoAcesso medicos={medicos} inicial={janela.pessoa} soAdmin={janela.pessoa.id === meuId} />
            {erro && <Recado>{erro}</Recado>}
            <Botao type="submit" tipo="principal" tamanho="grande" ocupado={ocupado}>Salvar</Botao>
          </form>
        )}
      </Dialogo>

      <Dialogo
        aberto={janela?.tipo === 'senha'}
        aoMudar={(a) => !a && setJanela(null)}
        titulo="Senha provisória"
        descricao={janela?.tipo === 'senha' && `Passe para ${janela.nome}. Ela não aparece de novo.`}
      >
        {janela?.tipo === 'senha' && (
          <div className="grid gap-3">
            <p data-testid="senha-provisoria" className="rounded-m bg-rebaixo py-4 text-center text-titulo font-medium select-all">{janela.senha}</p>
            <Botao
              tipo="principal"
              tamanho="grande"
              onClick={() => navigator.clipboard.writeText(janela.senha).then(() => toast.success('Senha copiada.'), () => toast.error('Não deu para copiar. Selecione a senha e copie.'))}
            >
              <Copy aria-hidden />Copiar senha
            </Botao>
          </div>
        )}
      </Dialogo>

      <Dialogo
        aberto={janela?.tipo === 'confirmar'}
        aoMudar={(a) => !a && setJanela(null)}
        titulo={janela?.tipo === 'confirmar' && janela.acao === 'senha' ? 'Gerar nova senha?' : 'Tirar acesso?'}
        descricao={janela?.tipo === 'confirmar' && (janela.acao === 'senha'
          ? `A senha atual de ${janela.pessoa.nome} para de funcionar agora.`
          : `${janela.pessoa.nome} sai do painel agora e não consegue mais entrar. Dá para devolver o acesso depois.`)}
      >
        {janela?.tipo === 'confirmar' && (
          <div className="grid gap-3">
            {erro && <Recado>{erro}</Recado>}
            <div className="flex justify-end gap-2 max-md:grid max-md:grid-cols-2">
              <Botao onClick={() => setJanela(null)}>Voltar</Botao>
              {janela.acao === 'senha' ? (
                <Botao tipo="principal" ocupado={ocupado} onClick={() => executar(() => gerarNovaSenha(janela.pessoa.id), (r) => setJanela({ tipo: 'senha', nome: janela.pessoa.nome, senha: r.senha }), mostrarErro)}>Gerar senha</Botao>
              ) : (
                <Botao tipo="perigo" ocupado={ocupado} onClick={() => executar(() => mudarAcesso(janela.pessoa.id, false), avisar(`${janela.pessoa.nome} não tem mais acesso.`), mostrarErro)}>Tirar acesso</Botao>
              )}
            </div>
          </div>
        )}
      </Dialogo>
    </div>
  );
}
