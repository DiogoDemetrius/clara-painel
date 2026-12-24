'use client';

import { Copy, Ellipsis, KeyRound, Plus, ShieldCheck, UserRound, UserRoundCheck, UserRoundX } from 'lucide-react';
import { type FormEvent, useState, useTransition } from 'react';
import { toast } from 'sonner';
import { cn } from '@/componentes/cn';
import { Avatar, Cabecalho, Etiqueta, Recado } from '@/componentes/ui/basicos';
import { Botao } from '@/componentes/ui/botao';
import { Campo, Opcoes } from '@/componentes/ui/campo';
import { Dialogo } from '@/componentes/ui/dialogo';
import { Menu, MenuConteudo, MenuGatilho, MenuItem, MenuLinha } from '@/componentes/ui/menu';
import { PERFIS, type Usuario } from '@/dominio/equipe';
import { convidar, gerarNovaSenha, mudarAcesso, mudarPerfil, type Resultado } from './acoes';

type Janela = { tipo: 'nova' } | { tipo: 'senha'; nome: string; senha: string } | { tipo: 'confirmar'; pessoa: Usuario; acao: 'senha' | 'desativar' } | null;
const FALHA = 'Não deu certo. Confira a conexão e tente de novo.';

export function Equipe({ pessoas, meuId }: { pessoas: Usuario[]; meuId: number }) {
  const [janela, setJanela] = useState<Janela>(null);
  const [erro, setErro] = useState<string>();
  const [ocupado, iniciar] = useTransition();
  const abrir = (j: Janela) => { setErro(undefined); setJanela(j); };

  function executar<T>(acao: () => Promise<Resultado<T>>, depois: (r: { ok: true } & T) => void, aoFalhar: (m: string) => void = toast.error) {
    iniciar(async () => {
      try {
        const r = await acao();
        if (r.ok) depois(r);
        else aoFalhar(r.erro);
      } catch {
        aoFalhar(FALHA);
      }
    });
  }
  const avisar = (texto: string) => () => { setJanela(null); toast.success(texto); };

  function criar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setErro(undefined);
    executar(() => convidar(f), (r) => setJanela({ tipo: 'senha', nome: r.nome, senha: r.senha }), setErro);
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
              <Etiqueta tom={p.perfil === 'admin' && p.ativo ? 'acao' : 'neutro'}>{PERFIS[p.perfil]}</Etiqueta>
            </div>
            {p.id === meuId ? <span className="size-9 max-md:hidden" /> : (
              <Menu>
                <MenuGatilho asChild><Botao tipo="discreto" tamanho="icone" aria-label={`Opções de ${p.nome}`}><Ellipsis aria-hidden /></Botao></MenuGatilho>
                <MenuConteudo align="end">
                  {p.ativo ? (
                    <>
                      {p.perfil === 'admin' ? (
                        <MenuItem onSelect={() => executar(() => mudarPerfil(p.id, 'recepcao'), avisar(`${p.nome} agora é da recepção.`))}><UserRound aria-hidden />Mudar para recepção</MenuItem>
                      ) : (
                        <MenuItem onSelect={() => executar(() => mudarPerfil(p.id, 'admin'), avisar(`${p.nome} agora administra o painel.`))}><ShieldCheck aria-hidden />Tornar administrador</MenuItem>
                      )}
                      <MenuItem onSelect={() => abrir({ tipo: 'confirmar', pessoa: p, acao: 'senha' })}><KeyRound aria-hidden />Gerar nova senha</MenuItem>
                      <MenuLinha />
                      <MenuItem perigo onSelect={() => abrir({ tipo: 'confirmar', pessoa: p, acao: 'desativar' })}><UserRoundX aria-hidden />Tirar acesso</MenuItem>
                    </>
                  ) : (
                    <MenuItem onSelect={() => executar(() => mudarAcesso(p.id, true), avisar(`${p.nome} pode entrar de novo.`))}><UserRoundCheck aria-hidden />Devolver acesso</MenuItem>
                  )}
                </MenuConteudo>
              </Menu>
            )}
          </li>
        ))}
      </ul>

      <Dialogo aberto={janela?.tipo === 'nova'} aoMudar={(a) => !a && setJanela(null)} titulo="Nova pessoa" descricao="Ela recebe uma senha provisória e cria a própria no primeiro acesso.">
        <form onSubmit={criar} className="grid gap-4">
          <Campo rotulo="Nome" name="nome" autoComplete="off" maxLength={80} required />
          <Campo rotulo="E-mail" name="email" type="email" autoComplete="off" required />
          <Opcoes
            rotulo="Perfil"
            name="perfil"
            inicial="recepcao"
            opcoes={[
              { valor: 'recepcao', texto: PERFIS.recepcao, nota: 'Agenda, conversas e pedidos LGPD.' },
              { valor: 'admin', texto: PERFIS.admin, nota: 'Tudo isso, mais equipe, alertas e auditoria.' },
            ]}
          />
          {erro && <Recado>{erro}</Recado>}
          <Botao type="submit" tipo="principal" tamanho="grande" ocupado={ocupado}>Criar acesso</Botao>
        </form>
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
                <Botao tipo="principal" ocupado={ocupado} onClick={() => executar(() => gerarNovaSenha(janela.pessoa.id), (r) => setJanela({ tipo: 'senha', nome: janela.pessoa.nome, senha: r.senha }), setErro)}>Gerar senha</Botao>
              ) : (
                <Botao tipo="perigo" ocupado={ocupado} onClick={() => executar(() => mudarAcesso(janela.pessoa.id, false), avisar(`${janela.pessoa.nome} não tem mais acesso.`), setErro)}>Tirar acesso</Botao>
              )}
            </div>
          </div>
        )}
      </Dialogo>
    </div>
  );
}
