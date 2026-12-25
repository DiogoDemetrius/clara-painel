import { createCipheriv, createDecipheriv, createHmac } from 'node:crypto';

/**
 * Troca o telefone por uma referência cifrada, para ele não aparecer no endereço da página
 * (histórico do navegador, logs do proxy). O mesmo telefone gera sempre a mesma referência.
 */
export function criarReferencias(segredo: Buffer) {
  const derivar = (uso: string) => createHmac('sha256', segredo).update(uso).digest();
  const cifra = derivar('cifra');
  const selo = derivar('iv');
  return {
    fechar(telefone: string) {
      const iv = createHmac('sha256', selo).update(telefone).digest().subarray(0, 12);
      const c = createCipheriv('aes-256-gcm', cifra, iv);
      const corpo = Buffer.concat([c.update(telefone, 'utf8'), c.final()]);
      return Buffer.concat([iv, c.getAuthTag(), corpo]).toString('base64url');
    },
    /** undefined se foi mexida ou é de antes de o painel reiniciar. */
    abrir(ref: string): string | undefined {
      const b = Buffer.from(ref, 'base64url');
      if (b.length < 29 || b.length > 64) return undefined;
      try {
        const d = createDecipheriv('aes-256-gcm', cifra, b.subarray(0, 12), { authTagLength: 16 });
        d.setAuthTag(b.subarray(12, 28));
        return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString('utf8');
      } catch {
        return undefined;
      }
    },
  };
}
export type Referencias = ReturnType<typeof criarReferencias>;
