import { argon2, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';

const M = 65536; // 64 MiB
const T = 3;
const P = 1;
const TAMANHO = 32;

const derivar = (senha: string, sal: Buffer, m: number, t: number, p: number) =>
  new Promise<Buffer>((ok, erro) =>
    argon2(
      'argon2id',
      { message: senha.normalize('NFKC'), nonce: sal, memory: m, passes: t, parallelism: p, tagLength: TAMANHO },
      (e, chave) => (e ? erro(e) : ok(chave)),
    ),
  );

/** Argon2id no formato PHC, com os parâmetros junto para poder aumentá-los depois. */
export async function gerarHash(senha: string) {
  const sal = randomBytes(16);
  const chave = await derivar(senha, sal, M, T, P);
  return `$argon2id$v=19$m=${M},t=${T},p=${P}$${sal.toString('base64url')}$${chave.toString('base64url')}`;
}

export async function conferirSenha(senha: string, hash: string) {
  const r = /^\$argon2id\$v=19\$m=(\d+),t=(\d+),p=(\d+)\$([\w-]+)\$([\w-]+)$/.exec(hash);
  if (!r) return false;
  const esperado = Buffer.from(r[5]!, 'base64url');
  const chave = await derivar(senha, Buffer.from(r[4]!, 'base64url'), Number(r[1]), Number(r[2]), Number(r[3]));
  return esperado.length === chave.length && timingSafeEqual(esperado, chave);
}

/** Sem letras e números que se confundem: a senha provisória costuma ser ditada ou copiada à mão. */
const ALFABETO = 'abcdefghjkmnpqrstuvwxyz23456789';
export const senhaProvisoria = () =>
  Array.from({ length: 4 }, () => Array.from({ length: 4 }, () => ALFABETO[randomInt(ALFABETO.length)]).join('')).join('-');
