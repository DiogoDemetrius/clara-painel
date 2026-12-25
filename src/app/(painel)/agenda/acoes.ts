'use server';

import { z } from 'zod';
import { dataValida, type HorariosLivres, instanteNaClinica } from '@/dominio/agenda';
import { normalizarTelefone } from '@/dominio/telefone';
import { comSessao } from '@/servidor/acao';
import { clinica } from '@/servidor/contexto';
import { ErroDaApi } from '@/servidor/dados/erros';

const id = z.string().min(1).max(1100);
const instante = z.string().min(16).max(40);
const data = z.string().refine(dataValida);
const hora = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const presenca = z.enum(['compareceu', 'faltou']).nullable();

/** Horários livres de um médico em até uma semana de datas. */
export async function horariosLivres(medicoId: string, datas: string[]) {
  return comSessao(false, async (d) => {
    const lista = z.array(data).max(7).parse(datas);
    const dias: HorariosLivres[] = await Promise.all(lista.map((x) => d.horarios(x, id.parse(medicoId))));
    return { dias };
  });
}

/** Sugestões enquanto a pessoa digita. Só nome e telefone saem daqui. */
export async function buscarPacientes(busca: string) {
  return comSessao(false, async (d) => {
    const termo = z.string().trim().min(3).max(80).parse(busca);
    const { itens } = await d.conversas({ busca: termo, limite: 6 });
    return { pacientes: itens.map((p) => ({ nome: p.nome, telefone: p.telefone })) };
  });
}

export async function marcarConsulta(entrada: { nome: string; telefone: string; medicoId: string; inicio: string }) {
  return comSessao(true, async (d) => {
    const e = z.object({ nome: z.string().trim().max(120), telefone: z.string().max(40), medicoId: id, inicio: instante }).parse(entrada);
    const telefone = normalizarTelefone(e.telefone);
    if (!telefone) throw new ErroDaApi('telefone_invalido', 'Confira o telefone, com DDD.', 400);
    const r = await d.marcar({ telefone, nome: e.nome, medico_id: e.medicoId, inicio: e.inicio });
    return { id: r.google_event_id, rotulo: r.rotulo };
  });
}
export async function remarcarConsulta(consultaId: string, inicio: string) {
  return comSessao(true, (d) => d.remarcar(id.parse(consultaId), instante.parse(inicio)));
}
export async function cancelarConsulta(consultaId: string) {
  return comSessao(true, async (d) => { await d.cancelar(id.parse(consultaId)); return {}; });
}
export async function confirmarConsulta(consultaId: string) {
  return comSessao(true, async (d) => { await d.confirmar(id.parse(consultaId)); return {}; });
}
export async function registrarPresenca(consultaId: string, valor: 'compareceu' | 'faltou' | null) {
  return comSessao(true, async (d) => { await d.registrarPresenca(id.parse(consultaId), presenca.parse(valor)); return {}; });
}

export type EntradaDeBloqueio = { titulo: string; medicoId: string | null; diaInteiro: boolean; de: string; ate: string; horaDe: string; horaAte: string };
export async function criarBloqueio(entrada: EntradaDeBloqueio) {
  return comSessao(true, async (d, u) => {
    const e = z.object({ titulo: z.string().trim().min(1).max(120), medicoId: id.nullable(), diaInteiro: z.boolean(), de: data, ate: data, horaDe: hora, horaAte: hora }).parse(entrada);
    const { fuso } = await clinica(u);
    const inicio = e.diaInteiro ? e.de : instanteNaClinica(e.de, e.horaDe, fuso);
    const fim = e.diaInteiro ? e.ate : instanteNaClinica(e.ate, e.horaAte, fuso);
    if (e.diaInteiro ? fim < inicio : Date.parse(fim) <= Date.parse(inicio)) throw new ErroDaApi('parametros_invalidos', 'O fim precisa ser depois do início.', 400);
    const r = await d.bloquear({ titulo: e.titulo, medico_id: e.medicoId, dia_inteiro: e.diaInteiro, inicio, fim });
    return { consultas: r.consultas_no_periodo };
  });
}
export async function removerBloqueio(bloqueioId: string, medicoId: string | null) {
  return comSessao(true, async (d) => { await d.desbloquear(id.parse(bloqueioId), id.nullable().parse(medicoId)); return {}; });
}
