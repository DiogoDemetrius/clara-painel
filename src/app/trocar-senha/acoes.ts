'use server';

import { redirect } from 'next/navigation';
import { usuarios } from '@/servidor/contexto';
import { gravarSessao, sessaoAtual } from '@/servidor/sessao';
import { ErroDeUso } from '@/servidor/usuarios';

export async function trocarSenha(_: { erro: string } | null, f: FormData): Promise<{ erro: string } | null> {
  const u = await sessaoAtual();
  if (!u) redirect('/entrar');
  const nova = String(f.get('nova') ?? '');
  if (nova !== String(f.get('repetida') ?? '')) return { erro: 'As duas senhas novas não são iguais.' };
  try {
    await gravarSessao(await (await usuarios()).trocarSenha(u.id, String(f.get('atual') ?? ''), nova));
  } catch (e) {
    if (e instanceof ErroDeUso) return { erro: e.message };
    throw e;
  }
  redirect('/');
}
