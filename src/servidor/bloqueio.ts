import 'server-only';
import { z } from 'zod';
import { dataValida, instanteNaClinica } from '@/dominio/agenda';
import { clinica, type Quem } from './contexto';
import { ErroDaApi } from './dados/erros';
import type { FonteDeDados } from './dados/fonte';

const data = z.string().refine(dataValida);
const hora = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const campos = z.object({ titulo: z.string().trim().min(1).max(120), diaInteiro: z.boolean(), de: data, ate: data, horaDe: hora, horaAte: hora });
export type EntradaDeBloqueio = z.input<typeof campos>;

/** Quem chama já conferiu o login e se a pessoa pode bloquear essa agenda. */
export async function bloquear(d: FonteDeDados, u: Quem, entrada: EntradaDeBloqueio, medicoId: string | null) {
  const e = campos.parse(entrada);
  const { fuso } = await clinica(u);
  const inicio = e.diaInteiro ? e.de : instanteNaClinica(e.de, e.horaDe, fuso);
  const fim = e.diaInteiro ? e.ate : instanteNaClinica(e.ate, e.horaAte, fuso);
  if (e.diaInteiro ? fim < inicio : Date.parse(fim) <= Date.parse(inicio)) throw new ErroDaApi('parametros_invalidos', 'O fim precisa ser depois do início.', 400);
  const r = await d.bloquear({ titulo: e.titulo, medico_id: medicoId, dia_inteiro: e.diaInteiro, inicio, fim });
  return { consultas: r.consultas_no_periodo };
}
