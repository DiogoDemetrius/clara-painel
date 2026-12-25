'use server';

import { z } from 'zod';
import { nomeDoMedico } from '@/dominio/clinica';
import { finalDoTelefone, MAX_NOME, MAX_NOTA, notaDaExclusao } from '@/dominio/conversas';
import { mesmoTelefone } from '@/dominio/telefone';
import { comSessao, lerTelefone } from '@/servidor/acao';
import { agora, clinica } from '@/servidor/contexto';
import { ErroDaApi } from '@/servidor/dados/erros';

export type Previa = { nome: string | null; mensagens: number; consultas: { id: string; inicio: string; medico: string }[] };

export async function atenderPedido(id: number, nota: string) {
  return comSessao(true, async (d, u) => {
    await d.atender(z.number().int().positive().parse(id), z.string().trim().min(1).max(MAX_NOTA).parse(nota), u.email);
    return {};
  });
}

export async function corrigirNome(telefone: string, nome: string) {
  return comSessao(true, async (d) => {
    const r = await d.corrigirNome(lerTelefone(telefone), z.string().trim().min(1).max(MAX_NOME).parse(nome));
    return { consultas: r.consultas_atualizadas };
  });
}

/** O que existe hoje deste telefone, para a pessoa ver antes de apagar. `null` se não há mais nada. */
export async function previaDaExclusao(telefone: string) {
  return comSessao(false, async (d, u): Promise<{ previa: Previa | null }> => {
    const t = lerTelefone(telefone);
    try {
      const [c, { medicos }] = await Promise.all([d.conversa(t), clinica(u)]);
      const nome = (id: string) => { const m = medicos.find((x) => x.id === id); return m ? nomeDoMedico(m) : ''; };
      const consultas = c.consultas.filter((x) => x.status !== 'cancelada' && Date.parse(x.inicio) > agora()).toSorted((a, b) => Date.parse(a.inicio) - Date.parse(b.inicio));
      return { previa: { nome: c.paciente?.nome ?? null, mensagens: c.turnos.length, consultas: consultas.map((x) => ({ id: x.google_event_id, inicio: x.inicio, medico: nome(x.medico_id) })) } };
    } catch (e) {
      if (e instanceof ErroDaApi && e.codigo === 'conversa_nao_encontrada') return { previa: null };
      throw e;
    }
  });
}

/**
 * Sem volta. A confirmação é conferida aqui também, e não só na tela.
 * Depois de apagar, fecha os pedidos de exclusão do mesmo telefone.
 */
export async function excluirPaciente(telefone: string, finalDigitado: string, avisou: boolean) {
  return comSessao(true, async (d, u) => {
    const t = lerTelefone(telefone);
    if (avisou !== true || finalDigitado !== finalDoTelefone(t)) throw new ErroDaApi('confirmacao_invalida', 'Os números não batem com o telefone do paciente.', 400);
    const feito = await d.excluirPaciente(t);
    // Daqui em diante os dados já foram apagados: uma falha não pode parecer que nada aconteceu.
    try {
      const meus = (await d.pedidos()).itens.filter((p) => p.tipo === 'exclusao' && mesmoTelefone(p.telefone, t));
      for (const p of meus) await d.atender(p.id, notaDaExclusao(feito), u.email);
      return { feito, pedidoAberto: false };
    } catch (e) {
      if (e instanceof ErroDaApi) return { feito, pedidoAberto: true };
      throw e;
    }
  });
}
