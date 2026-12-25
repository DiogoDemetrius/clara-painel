'use client';

import { PencilLine } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { toast } from 'sonner';
import { corrigirNome } from '@/app/(painel)/pedidos/acoes';
import { consultasAtualizadas, MAX_NOME } from '@/dominio/conversas';
import { Recado } from '../ui/basicos';
import { Botao } from '../ui/botao';
import { Campo } from '../ui/campo';
import { Dialogo } from '../ui/dialogo';
import { useAcao } from '../usar-acao';

type Props = { telefone: string; nome: string; discreto?: boolean };

/** Correção a pedido do titular. O nome muda no cadastro e nas consultas do Google Agenda. */
export function CorrigirNome({ telefone, nome, discreto }: Props) {
  const [aberto, setAberto] = useState(false);
  const [erro, setErro] = useState<string>();
  const { ocupado, executar } = useAcao();
  function salvar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (ocupado) return;
    const novo = String(new FormData(e.currentTarget).get('nome')).trim();
    if (!novo) return setErro('Escreva o nome do paciente.');
    if (novo === nome) return setErro('O nome continua igual.');
    setErro(undefined);
    executar(() => corrigirNome(telefone, novo), (r) => {
      setAberto(false);
      toast.success('Nome corrigido', { description: consultasAtualizadas(r.consultas) });
    }, (f) => setErro(f.erro));
  }
  return (
    <>
      <Botao tipo={discreto ? 'discreto' : 'principal'} onClick={() => { setErro(undefined); setAberto(true); }} className={discreto ? '-ml-3.5 justify-self-start' : ''}><PencilLine aria-hidden />Corrigir nome</Botao>
      <Dialogo aberto={aberto} aoMudar={(a) => !ocupado && setAberto(a)} titulo="Corrigir nome" descricao="Muda no cadastro e nas consultas do Google Agenda, inclusive as que já passaram.">
        <form onSubmit={salvar} className="grid gap-4">
          <Campo rotulo="Nome do paciente" name="nome" defaultValue={nome} maxLength={MAX_NOME} autoComplete="off" />
          {erro && <Recado>{erro}</Recado>}
          <div className="flex justify-end gap-2 max-md:grid max-md:grid-cols-2">
            <Botao onClick={() => !ocupado && setAberto(false)}>Voltar</Botao>
            <Botao type="submit" tipo="principal" ocupado={ocupado}>Salvar</Botao>
          </div>
        </form>
      </Dialogo>
    </>
  );
}
