'use client';

import Link from 'next/link';
import { useActionState } from 'react';
import { Recado } from '@/componentes/ui/basicos';
import { Botao } from '@/componentes/ui/botao';
import { Campo } from '@/componentes/ui/campo';
import { SENHA_MINIMA } from '@/dominio/equipe';
import { trocarSenha } from './acoes';

export function FormularioDeSenha({ email, primeira }: { email: string; primeira: boolean }) {
  const [estado, acao, ocupado] = useActionState(trocarSenha, null);
  return (
    <form action={acao} className="grid gap-4">
      <input type="email" name="email" autoComplete="username" value={email} readOnly hidden />
      <Campo rotulo={primeira ? 'Senha provisória' : 'Senha atual'} name="atual" type="password" autoComplete="current-password" required />
      <Campo rotulo="Senha nova" name="nova" type="password" autoComplete="new-password" minLength={SENHA_MINIMA} required ajuda={`Pelo menos ${SENHA_MINIMA} caracteres. Uma frase curta funciona bem.`} />
      <Campo rotulo="Repita a senha nova" name="repetida" type="password" autoComplete="new-password" required />
      {estado && <Recado>{estado.erro}</Recado>}
      <Botao type="submit" tipo="principal" tamanho="grande" ocupado={ocupado} className="mt-1">Salvar senha</Botao>
      {!primeira && <Botao asChild tipo="discreto" tamanho="grande"><Link href="/">Voltar</Link></Botao>}
    </form>
  );
}
