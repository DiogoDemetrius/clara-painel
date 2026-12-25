import { crc32, deflateSync } from 'node:zlib';

// Fotos e exame de mentira, desenhados aqui: nenhuma pele e nenhum paciente de verdade.
const [L, A] = [480, 360];

/** Um tom de pele com algumas manchas suaves. */
function foto(manchas: [x: number, y: number, raio: number, forca: number][]) {
  const linhas = Buffer.alloc((L * 3 + 1) * A);
  for (let y = 0; y < A; y++)
    for (let x = 0; x < L; x++) {
      const luz = 1 - 0.28 * Math.hypot(x / L - 0.35, y / A - 0.3);
      const mancha = manchas.reduce((s, [mx, my, r, f]) => {
        const a = Math.atan2(y - my, x - mx);
        const borda = r * (1 + 0.13 * Math.sin(2 * a + mx) + 0.07 * Math.sin(3 * a + my) + 0.05 * Math.sin(5 * a + r) + 0.03 * Math.sin(9 * a));
        return Math.max(s, f / (1 + Math.exp((Math.hypot(x - mx, (y - my) * 1.15) - borda) / (3 + r / 9))));
      }, 0);
      linhas.set([222 * luz * (1 - 0.2 * mancha), 176 * luz * (1 - 0.32 * mancha), 150 * luz * (1 - 0.34 * mancha)], y * (L * 3 + 1) + 1 + x * 3);
    }
  const inteiro = (n: number) => { const b = Buffer.alloc(4); b.writeUInt32BE(n); return b; };
  const bloco = (tipo: string, dados: Buffer) => { const corpo = Buffer.concat([Buffer.from(tipo), dados]); return Buffer.concat([inteiro(dados.length), corpo, inteiro(crc32(corpo))]); };
  return Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), bloco('IHDR', Buffer.concat([inteiro(L), inteiro(A), Buffer.from([8, 2, 0, 0, 0])])), bloco('IDAT', deflateSync(linhas)), bloco('IEND', Buffer.alloc(0))]);
}

function pdf(linhas: string[]) {
  const texto = `BT /F1 20 Tf 60 770 Td 28 TL ${linhas.map((l) => `(${l}) Tj T*`).join(' ')} ET`;
  const objetos = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>', '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>', `<< /Length ${texto.length} >>\nstream\n${texto}\nendstream`, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'];
  let r = '%PDF-1.4\n';
  const onde = objetos.map((o, i) => { const p = r.length; r += `${i + 1} 0 obj\n${o}\nendobj\n`; return p; });
  const tabela = r.length;
  r += `xref\n0 ${objetos.length + 1}\n0000000000 65535 f \n${onde.map((p) => `${String(p).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size ${objetos.length + 1} /Root 1 0 R >>\nstartxref\n${tabela}\n%%EOF\n`;
  return Buffer.from(r, 'latin1');
}

const FEITOS = new Map<string, Uint8Array<ArrayBuffer>>();
const FAZER: Record<string, () => Buffer> = {
  'Foto 1.png': () => foto([[180, 150, 46, 0.8], [262, 196, 30, 0.6], [140, 236, 22, 0.55], [330, 120, 16, 0.5]]),
  'Foto 2.png': () => foto([[250, 180, 88, 0.75], [390, 90, 20, 0.45]]),
  'Hemograma.pdf': () => pdf(['Hemograma', 'Exame de exemplo, sem valor.', 'Hemoglobina: 13,8 g/dL', 'Plaquetas: 245 mil/mm3']),
};
/** undefined se não for um dos exemplos. */
export function exameDeExemplo(nome: string | undefined) {
  if (!nome || !Object.hasOwn(FAZER, nome)) return undefined;
  if (!FEITOS.has(nome)) FEITOS.set(nome, new Uint8Array(FAZER[nome]!()));
  return FEITOS.get(nome)!;
}
const tamanho = (nome: string) => () => exameDeExemplo(nome)!.length;
export const EXAMES = [
  { nome: 'Foto 1.png', mime: 'image/png', tipo: 'imagem' as const, tamanho: tamanho('Foto 1.png') },
  { nome: 'Foto 2.png', mime: 'image/png', tipo: 'imagem' as const, tamanho: tamanho('Foto 2.png') },
  { nome: 'Hemograma.pdf', mime: 'application/pdf', tipo: 'pdf' as const, tamanho: tamanho('Hemograma.pdf') },
];
