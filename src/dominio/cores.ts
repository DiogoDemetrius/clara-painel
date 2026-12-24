/**
 * Paleta do painel. Tudo sai daqui: neutros fixos, cor da marca (configurável) e cores dos médicos.
 * O contraste é calculado, não estimado: a luminosidade anda até passar do mínimo WCAG AA.
 */
export type Tema = 'claro' | 'escuro';
type Oklch = { l: number; c: number; h: number };

export const MARCA_PADRAO = '#0b7a6b';
const AA_TEXTO = 4.5;
const AA_FORMA = 3;

export const NEUTROS = {
  fundo: ['#f7f7f5', '#111211'],
  superficie: ['#ffffff', '#191a19'],
  rebaixo: ['#f0f0ed', '#232523'],
  linha: ['#e4e4df', '#2b2d2b'],
  'linha-forte': ['#8a8f8b', '#6e746f'],
  tinta: ['#191b1a', '#f0f1ef'],
  suave: ['#5d625f', '#a3a8a4'],
  alerta: ['#8f4500', '#f5b36b'],
  'alerta-suave': ['#fdf0e0', '#38281a'],
  perigo: ['#b3202f', '#ff8b93'],
  'perigo-suave': ['#fdecec', '#3d2022'],
  agora: ['#d1293d', '#ff6b7a'],
} satisfies Record<string, [string, string]>;

const linear = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const gama = (v: number) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
const canais = (hex: string) => [1, 3, 5].map((i) => linear(parseInt(hex.slice(i, i + 2), 16) / 255)) as [number, number, number];

export const corValida = (v: string) => /^#[0-9a-f]{6}$/i.test(v);

export function paraOklch(hex: string): Oklch {
  const [r, g, b] = canais(hex);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const bb = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return {
    l: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    c: Math.hypot(a, bb),
    h: ((Math.atan2(bb, a) * 180) / Math.PI + 360) % 360,
  };
}

/** Converte para sRGB; se a cor não existir na tela, perde saturação e mantém tom e luminosidade. */
export function paraHex({ l, c, h }: Oklch): string {
  const rad = (h * Math.PI) / 180;
  for (let croma = c; ; croma -= 0.004) {
    const x = Math.max(croma, 0);
    const a = x * Math.cos(rad);
    const b = x * Math.sin(rad);
    const L = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
    const M = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
    const S = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
    const rgb = [
      4.0767416621 * L - 3.3077115913 * M + 0.2309699292 * S,
      -1.2684380046 * L + 2.6097574011 * M - 0.3413193965 * S,
      -0.0041960863 * L - 0.7034186147 * M + 1.707614701 * S,
    ];
    if (x === 0 || rgb.every((v) => v >= -0.0005 && v <= 1.0005)) {
      const byte = (v: number) => Math.round(gama(Math.min(1, Math.max(0, v))) * 255);
      return `#${rgb.map((v) => byte(v).toString(16).padStart(2, '0')).join('')}`;
    }
  }
}

const luminancia = (hex: string) => {
  const [r, g, b] = canais(hex);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export function contraste(a: string, b: string) {
  const [x, y] = [luminancia(a), luminancia(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

/** Escurece (claro) ou clareia (escuro) até ter o contraste pedido contra todos os fundos. */
function legivel(cor: Oklch, tema: Tema, fundos: string[], minimo: number) {
  const passo = tema === 'claro' ? -0.01 : 0.01;
  let l = cor.l;
  while (l > 0 && l < 1) {
    const hex = paraHex({ ...cor, l });
    if (fundos.every((f) => contraste(hex, f) >= minimo)) return { l, hex };
    l += passo;
  }
  return { l, hex: tema === 'claro' ? '#000000' : '#ffffff' };
}

const neutro = (nome: keyof typeof NEUTROS, tema: Tema) => NEUTROS[nome][tema === 'claro' ? 0 : 1];
const basicos = (tema: Tema) => [neutro('fundo', tema), neutro('superficie', tema), neutro('rebaixo', tema)];

export function coresDaMarca(marca: string, tema: Tema) {
  const base = paraOklch(corValida(marca) ? marca : MARCA_PADRAO);
  const claro = tema === 'claro';
  const sobre = claro ? '#ffffff' : '#111211';
  const suave = paraHex({ ...base, l: claro ? 0.95 : 0.3, c: Math.min(base.c, 0.16) * (claro ? 0.25 : 0.45) });
  const l = claro ? Math.min(base.l, 0.52) : Math.max(base.l, 0.78);
  const acao = legivel({ ...base, l }, tema, [...basicos(tema), suave, sobre], AA_TEXTO);
  return {
    acao: acao.hex,
    'acao-viva': paraHex({ ...base, l: Math.min(0.95, Math.max(0.1, acao.l + (claro ? -0.06 : 0.06))) }),
    'acao-sobre': sobre,
    'acao-suave': suave,
  };
}

/** Tons bem separados entre si, na ordem em que os médicos aparecem na configuração. */
const TONS_MEDICOS = [165, 20, 300, 250, 75, 345, 210, 125];
export const TOTAL_CORES_MEDICO = TONS_MEDICOS.length;
/** Número da cor (1 a 8) do médico pela posição em GET /clinica. */
export const corDoMedico = (posicao: number) => (Math.max(0, posicao) % TOTAL_CORES_MEDICO) + 1;

export function coresDoMedico(numero: number, tema: Tema) {
  const h = TONS_MEDICOS[numero - 1]!;
  const claro = tema === 'claro';
  const superficie = neutro('superficie', tema);
  const fundo = paraHex({ l: claro ? 0.94 : 0.32, c: claro ? 0.04 : 0.055, h });
  return {
    fundo,
    texto: legivel({ l: claro ? 0.36 : 0.9, c: claro ? 0.09 : 0.045, h }, tema, [fundo, superficie], 7).hex,
    borda: legivel({ l: claro ? 0.66 : 0.6, c: 0.11, h }, tema, [superficie], AA_FORMA).hex,
    ponto: legivel({ l: claro ? 0.6 : 0.76, c: 0.14, h }, tema, basicos(tema), AA_FORMA).hex,
  };
}

/** Variáveis CSS de cor, com os dois temas em `light-dark()`. */
export function variaveisDeCor(marca: string): string {
  const linhas: string[] = Object.entries(NEUTROS).map(([n, [c, e]]) => `--${n}:light-dark(${c},${e})`);
  const claro = coresDaMarca(marca, 'claro');
  const escuro = coresDaMarca(marca, 'escuro');
  for (const n of Object.keys(claro) as (keyof typeof claro)[]) linhas.push(`--${n}:light-dark(${claro[n]},${escuro[n]})`);
  for (let i = 1; i <= TOTAL_CORES_MEDICO; i++) {
    const c = coresDoMedico(i, 'claro');
    const e = coresDoMedico(i, 'escuro');
    for (const n of Object.keys(c) as (keyof typeof c)[]) linhas.push(`--medico-${i}-${n}:light-dark(${c[n]},${e[n]})`);
  }
  return `:root{${linhas.join(';')}}`;
}
