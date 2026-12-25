import 'server-only';
import { randomBytes } from 'node:crypto';
import { cookies } from 'next/headers';
import { naClinica } from '@/dominio/agenda';
import type { Clinica } from '@/dominio/clinica';
import type { Usuario } from '@/dominio/equipe';
import { ambiente } from './ambiente';
import { abrirBanco, VERSAO_DO_BANCO } from './banco';
import { type Aviso, Central } from './avisos';
import { DadosDaApi } from './dados/api';
import { agoraDaDemonstracao, DadosDeDemonstracao } from './dados/demo';
import { anotando } from './dados/demo-registros';
import type { FonteDeDados } from './dados/fonte';
import { criarReferencias, type Referencias } from './referencia';
import { Salas } from './salas';
import { Usuarios } from './usuarios';

type Guardado = { usuarios?: Usuarios; versao?: number; salas?: Salas; referencias?: Referencias; central?: Central; clinica?: { valor: Clinica; ate: number }; nome?: { valor: Promise<string>; ate: number } };
// Um só por processo, mesmo com o Next carregando este módulo mais de uma vez.
const global = globalThis as typeof globalThis & { __painel?: Guardado };
const g = (global.__painel ??= {});

export const COOKIE_DA_SALA = 'sala';
export const salas = () => (g.salas ??= new Salas());

/** Na demonstração, a equipe também é de cada visitante e não toca no arquivo da clínica. */
export async function usuarios(): Promise<Usuarios> {
  if (ambiente().MODO_DEMONSTRACAO) return salas().usuarios((await cookies()).get(COOKIE_DA_SALA)?.value) ?? new Usuarios(abrirBanco(':memory:'));
  // Em desenvolvimento, o código novo pode chegar com o banco antigo ainda aberto.
  if (g.versao !== VERSAO_DO_BANCO) { g.usuarios = new Usuarios(abrirBanco(ambiente().BANCO_ARQUIVO)); g.versao = VERSAO_DO_BANCO; }
  return g.usuarios!;
}

/**
 * Muda a cada dia. Em desenvolvimento, muda também com os métodos da classe: a instância guardada ficaria sem os novos.
 * Compara os nomes, e não a classe nem o texto dela: o Next carrega uma cópia por rota, com o texto diferente.
 */
const versaoDaDemo = () => naClinica(agoraDaDemonstracao(), 'America/Sao_Paulo').data + (process.env.NODE_ENV === 'development' ? Object.getOwnPropertyNames(DadosDeDemonstracao.prototype).join() : '');

export type Quem = Pick<Usuario, 'email' | 'sala'>;
export function dados(usuario: Quem): FonteDeDados {
  const a = ambiente();
  if (a.MODO_DEMONSTRACAO) return anotando(salas().dados(usuario.sala, versaoDaDemo()), usuario.email);
  return new DadosDaApi({ url: a.GESTAO_URL, token: a.GESTAO_TOKEN, usuario: usuario.email });
}

/** Avisa quando algo muda na automação. Devolve a função que para de ouvir. */
export function ouvir(usuario: Quem, fn: (a: Aviso) => void) {
  const a = ambiente();
  if (a.MODO_DEMONSTRACAO) return salas().dados(usuario.sala, versaoDaDemo()).ouvir(fn);
  return (g.central ??= new Central((fim) => new DadosDaApi({ url: a.GESTAO_URL, token: a.GESTAO_TOKEN, usuario: 'painel' }).eventos(fim))).ouvir(fn);
}

/** A chave só existe na memória: ao reiniciar o painel, uma conversa aberta volta para a lista. */
export const referencias = () => (g.referencias ??= criarReferencias(randomBytes(32)));

/** O relógio das telas. A demonstração mora sempre numa manhã de dia útil, com a clínica cheia. */
export const agora = () => (ambiente().MODO_DEMONSTRACAO ? agoraDaDemonstracao() : Date.now());

/** GET /clinica muda pouco: fica um minuto na memória. Não tem dado de paciente. */
export async function clinica(usuario: Quem): Promise<Clinica> {
  // Na demonstração cada visitante tem os seus médicos.
  if (ambiente().MODO_DEMONSTRACAO) return dados(usuario).clinica();
  if (g.clinica && g.clinica.ate > Date.now()) return g.clinica.valor;
  const valor = await dados(usuario).clinica();
  g.clinica = { valor, ate: Date.now() + 60_000 };
  return valor;
}

/** Depois de mexer nos médicos, a próxima tela já lê os novos. */
export const esquecerClinica = () => { g.clinica = undefined; };

const NOME_PADRAO = 'Painel da clínica';
const esperar = (ms: number) => new Promise<never>((_, erro) => setTimeout(() => erro(new Error('demorou')), ms).unref());

/**
 * Nome e logo, também para telas sem login. Se a API estiver fora ou lenta, a página abre
 * com um nome genérico, e só há nova tentativa depois de 15 segundos.
 */
export async function marca() {
  const a = ambiente();
  if (!a.MARCA_NOME && !(g.nome && g.nome.ate > Date.now())) {
    const valor = Promise.race([clinica({ email: 'painel' }), esperar(3_000)]).then((c) => c.nome, () => NOME_PADRAO);
    g.nome = { valor, ate: Date.now() + 15_000 };
  }
  return { nome: a.MARCA_NOME || (await g.nome!.valor), cor: a.MARCA_COR, temLogo: !!a.MARCA_LOGO };
}
