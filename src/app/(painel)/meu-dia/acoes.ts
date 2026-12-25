'use server';

import { z } from 'zod';
import { dataValida } from '@/dominio/agenda';
import { possoRemover } from '@/dominio/medico';
import { comoMedico } from '@/servidor/acao';
import { bloquear, type EntradaDeBloqueio } from '@/servidor/bloqueio';
import { ErroDaApi } from '@/servidor/dados/erros';
import { minhaAgenda, minhaConsulta } from '@/servidor/medico';

const id = z.string().min(1).max(1100);
const data = z.string().refine(dataValida);
const presenca = z.enum(['compareceu', 'faltou']).nullable();

export async function registrarMinhaPresenca(consultaId: string, dia: string, valor: 'compareceu' | 'faltou' | null) {
  return comoMedico(true, async (d) => {
    const c = await minhaConsulta(id.parse(consultaId), data.parse(dia));
    if (!c) throw new ErroDaApi('consulta_nao_encontrada', 'Esta consulta não está mais na sua agenda.', 404);
    await d.registrarPresenca(c.google_event_id, presenca.parse(valor));
    return {};
  });
}
export async function bloquearMinhaAgenda(entrada: EntradaDeBloqueio) {
  return comoMedico(true, (d, u) => bloquear(d, u, entrada, u.medicoId));
}
export async function removerMeuBloqueio(bloqueioId: string, dia: string) {
  return comoMedico(true, async (d, u) => {
    const [alvo, em] = [id.parse(bloqueioId), data.parse(dia)];
    const b = (await minhaAgenda(em, em)).bloqueios.find((x) => x.id === alvo);
    if (!b || !possoRemover(b, u.medicoId)) throw new ErroDaApi('bloqueio_nao_encontrado', 'Este bloqueio não está mais na sua agenda.', 404);
    await d.desbloquear(b.id, u.medicoId);
    return {};
  });
}
