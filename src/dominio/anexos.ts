/** O que a clínica pode enviar, de GET /clinica. Sem isso, a automação ainda não aceita arquivos. */
export type RegrasDeAnexo = { tamanho_max_mb: number; tipos: string[] };
/** O arquivo de uma mensagem. O conteúdo vem à parte, só quando a pessoa abre. */
export type Arquivo = {
  nome: string;
  mime: string;
  /** Em bytes. */
  tamanho: number;
  /** Em segundos, no áudio e no vídeo. */
  duracao: number | null;
  /** O que foi escrito junto. */
  legenda: string | null;
};
export const MAX_ARQUIVOS = 10;
/** Em segundos. */
export const MAX_GRAVACAO = 600;

/** "audio/webm;codecs=opus" vira "audio/webm" */
export const mimeSimples = (mime: string) => mime.split(';')[0]!.trim().toLowerCase();
export const familia = (mime: string) => (/^(image|video|audio)\//.exec(mime)?.[1] ?? 'documento') as 'image' | 'video' | 'audio' | 'documento';

/** Só estes abrem dentro do painel. O resto é baixado: um HTML ou SVG aberto aqui rodaria com o login da pessoa. */
const ABREM = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'video/mp4', 'video/webm', 'audio/ogg', 'audio/webm', 'audio/mp4', 'audio/mpeg', 'audio/aac', 'audio/wav', 'application/pdf'];
export const abreNoPainel = (mime: string) => ABREM.includes(mimeSimples(mime));

export function recusaDoArquivo(a: { name: string; size: number; type: string }, r: RegrasDeAnexo) {
  if (!r.tipos.includes(mimeSimples(a.type))) return `O WhatsApp não aceita este tipo de arquivo: ${a.name}`;
  if (!a.size) return `Este arquivo está vazio: ${a.name}`;
  return a.size > r.tamanho_max_mb * 1024 * 1024 ? `Passa de ${r.tamanho_max_mb} MB: ${a.name}` : undefined;
}

/** "820 KB", "2,4 MB" */
export const mostrarTamanho = (bytes: number) => (bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} MB`);
/** "0:07" */
export const mostrarDuracao = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
