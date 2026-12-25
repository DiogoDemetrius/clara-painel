export const PERFIS = { recepcao: 'Recepção', admin: 'Administrador', medico: 'Médico' } as const;
export type Perfil = keyof typeof PERFIS;
export type Usuario = { id: number; nome: string; email: string; perfil: Perfil; ativo: boolean; /** Quem é na lista de médicos da clínica. Um administrador também pode atender. */ medicoId: string | null; trocarSenha: boolean; /** Só na demonstração: a cópia da clínica deste visitante. */ sala?: string };

export const SENHA_MINIMA = 10;
export const SENHA_MAXIMA = 128;

/** Devolve o problema da senha, ou undefined se ela serve. */
export function problemaDaSenha(senha: string, email: string): string | undefined {
  if (senha.length < SENHA_MINIMA) return `Use pelo menos ${SENHA_MINIMA} caracteres.`;
  if (senha.length > SENHA_MAXIMA) return `Use no máximo ${SENHA_MAXIMA} caracteres.`;
  if (new Set(senha).size < 5) return 'Essa senha é fácil de adivinhar. Misture mais caracteres.';
  const conta = email.split('@')[0]!.toLowerCase();
  if (conta.length >= 4 && senha.toLowerCase().includes(conta)) return 'Não use o seu e-mail na senha.';
  return undefined;
}

/** O e-mail vai no cabeçalho x-gestao-usuario: só ASCII visível, até 120 caracteres. */
export const emailValido = (e: string) => e.length <= 120 && /^[!-~]+@[!-~]+\.[a-z]{2,}$/i.test(e) && e.split('@').length === 2;
