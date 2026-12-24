'use client';

import { useActionState } from 'react';
import { Recado } from '@/componentes/ui/basicos';
import { Botao } from '@/componentes/ui/botao';
import { Campo } from '@/componentes/ui/campo';
import { entrar } from './acoes';

export function FormularioDeEntrada() {
  const [estado, acao, ocupado] = useActionState(entrar, null);
  return (
    <form action={acao} className="grid gap-4">
      <Campo rotulo="E-mail" name="email" type="email" autoComplete="username" required defaultValue={estado?.email} key={estado?.email} autoFocus={!estado} />
      <Campo rotulo="Senha" name="senha" type="password" autoComplete="current-password" required />
      {estado && <Recado>{estado.erro}</Recado>}
      <Botao type="submit" tipo="principal" tamanho="grande" ocupado={ocupado} className="mt-1">Entrar</Botao>
    </form>
  );
}
