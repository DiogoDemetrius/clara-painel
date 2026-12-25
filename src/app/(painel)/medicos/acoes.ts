'use server';

import { z } from 'zod';
import { DIAS } from '@/dominio/clinica';
import { type DadosDoMedico, LIMITES, problemaDosHorarios, type Semana } from '@/dominio/medicos';
import { comoAdmin } from '@/servidor/acao';
import { esquecerClinica } from '@/servidor/contexto';
import { ErroDaApi } from '@/servidor/dados/erros';

const idDoMedico = z.string().min(1).max(100);
const texto = (max: number) => z.string().trim().max(max);
const numero = ({ min, max }: { min: number; max: number }) => z.number().int().min(min).max(max).nullable();
const hora = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const periodo = { inicio: hora, fim: hora };
const expediente = z.object({ ...periodo, almoco: z.object(periodo).nullish().transform((a) => a ?? null) }).nullable();
const campos = z.object({
  nome: texto(LIMITES.nome),
  especialidade: texto(LIMITES.especialidade).min(1),
  atende: texto(LIMITES.atende),
  calendar_id: texto(LIMITES.calendar_id),
  duracao_minutos: numero(LIMITES.duracao),
  intervalo_minutos: numero(LIMITES.intervalo),
  valores: texto(LIMITES.valores).nullable(),
  horarios: z.object(Object.fromEntries(DIAS.map((d) => [d, expediente])) as Record<keyof Semana, typeof expediente>).nullable(),
});

const conferir = <T extends Partial<DadosDoMedico>>(d: T) => {
  const problema = d.horarios && problemaDosHorarios(d.horarios);
  if (problema) throw new ErroDaApi('horario_invalido', problema, 422);
  return d;
};

export async function criarMedico(dados: DadosDoMedico) {
  return comoAdmin(true, async (d) => {
    await d.criarMedico(conferir(campos.parse(dados))).finally(esquecerClinica);
    return {};
  });
}
export async function editarMedico(id: string, dados: Partial<DadosDoMedico>) {
  return comoAdmin(true, async (d) => {
    await d.editarMedico(idDoMedico.parse(id), conferir(campos.partial().parse(dados))).finally(esquecerClinica);
    return {};
  });
}
export async function mudarAtivo(id: string, ativo: boolean) {
  return comoAdmin(true, async (d) => {
    await d.definirMedicoAtivo(idDoMedico.parse(id), ativo === true).finally(esquecerClinica);
    return {};
  });
}
