import type { Acesso, Alerta } from '@/dominio/registros';
import type { DadosDeDemonstracao } from './demo';
import type { FonteDeDados } from './fonte';

const [RENATA, MARCELO, JULIA] = ['renata@clinica-aurora.example', 'marcelo@clinica-aurora.example', 'julia@clinica-aurora.example'];

/** Quantos minutos atrás, quem, e a rota como a API guarda. Do mais novo para o mais antigo. */
const ACESSOS: (hoje: string) => [number, string, string, string, number?][] = (hoje) => [
  [4, RENATA, 'GET', '/conversas?busca=igor&limite=50'],
  [6, RENATA, 'POST', '/consultas/demo-1/confirmar'],
  [9, JULIA, 'POST', '/consultas'],
  [10, JULIA, 'POST', '/consultas', 409],
  [11, JULIA, 'GET', `/horarios?data=${hoje}&medico_id=dermatologia`],
  [18, RENATA, 'GET', `/agenda?de=${hoje}&ate=${hoje}`],
  [20, RENATA, 'GET', `/agenda?de=${hoje}&ate=${hoje}`],
  [22, RENATA, 'GET', `/agenda?de=${hoje}&ate=${hoje}`],
  [31, MARCELO, 'POST', '/bloqueios'],
  [44, RENATA, 'POST', '/conversas/5561900000361/liberar'],
  [45, RENATA, 'GET', '/conversas/5561900000361'],
  [52, JULIA, 'POST', '/consultas/demo-2/presenca'],
  [83, JULIA, 'POST', '/consultas/demo-3/presenca'],
  [131, RENATA, 'GET', '/privacidade'],
  [1010, MARCELO, 'GET', '/auditoria?limite=500'],
  [1034, RENATA, 'POST', '/consultas/demo-4/remarcar'],
  [1040, RENATA, 'GET', '/conversas/5561900000595'],
  [1102, JULIA, 'POST', '/consultas/demo-5/cancelar'],
  [1188, MARCELO, 'POST', '/conversas/5561900000218/pausar'],
  [1190, MARCELO, 'GET', '/conversas/5561900000218'],
];
export const acessosIniciais = (hoje: string, ha: (minutos: number) => string): Acesso[] =>
  ACESSOS(hoje).map(([min, usuario, metodo, rota, status], i, t) => ({ id: t.length - i, usuario, metodo, rota: `/gestao/v1${rota}`, status: status ?? 200, criado_em: ha(min) }));

export const alertasIniciais = (ha: (minutos: number) => string): Alerta[] => [
  { id: 4, tipo: 'não foi possível ler audio', detalhe: 'Audio file is too short. Minimum audio length is 0.1 seconds.', paciente: '***0426', criado_em: ha(96) },
  { id: 3, tipo: 'mensagem não enviada', detalhe: 'Evolution respondeu 500: Connection Closed', paciente: '***0244', criado_em: ha(1215) },
  { id: 2, tipo: 'mensagem não enviada', detalhe: 'Evolution respondeu 500: Connection Closed', paciente: '***0153', criado_em: ha(1217) },
  { id: 1, tipo: 'a IA não conseguiu responder', detalhe: 'Request timed out.', paciente: '***0777', criado_em: ha(4 * 1440 + 70) },
];

const so = (t: unknown) => String(t).replace(/\D/g, '');
/** A rota que a API guardaria para cada método. */
const ROTAS: { [M in keyof FonteDeDados]: (...a: Parameters<FonteDeDados[M]>) => [string, string] } = {
  clinica: () => ['GET', '/clinica'],
  medicos: () => ['GET', '/medicos'],
  criarMedico: () => ['POST', '/medicos'],
  editarMedico: (id) => ['PATCH', `/medicos/${id}`],
  definirMedicoAtivo: (id, ativo) => ['POST', `/medicos/${id}/${ativo ? 'reativar' : 'desativar'}`],
  agenda: (de, ate) => ['GET', `/agenda?de=${de}&ate=${ate}`],
  horarios: (data) => ['GET', `/horarios?data=${data}`],
  marcar: () => ['POST', '/consultas'],
  remarcar: () => ['POST', '/consultas/x/remarcar'],
  cancelar: () => ['POST', '/consultas/x/cancelar'],
  confirmar: () => ['POST', '/consultas/x/confirmar'],
  registrarPresenca: () => ['POST', '/consultas/x/presenca'],
  bloquear: () => ['POST', '/bloqueios'],
  desbloquear: () => ['DELETE', '/bloqueios/x'],
  conversas: (f) => ['GET', `/conversas${f.busca ? '?busca=x' : f.pausadas ? '?pausadas=true' : ''}`],
  conversa: (t) => ['GET', `/conversas/${so(t)}`],
  enviarMensagem: (t) => ['POST', `/conversas/${so(t)}/mensagens`],
  enviarAnexo: (t) => ['POST', `/conversas/${so(t)}/anexos`],
  arquivo: (t, id) => ['GET', `/conversas/${so(t)}/mensagens/${id}/arquivo`],
  reenviarMensagem: (t, id) => ['POST', `/conversas/${so(t)}/mensagens/${id}/reenviar`],
  pausar: (t) => ['POST', `/conversas/${so(t)}/pausar`],
  liberar: (t) => ['POST', `/conversas/${so(t)}/liberar`],
  pedidos: () => ['GET', '/privacidade'],
  atender: (id) => ['POST', `/privacidade/${id}/atender`],
  corrigirNome: (t) => ['PATCH', `/pacientes/${so(t)}`],
  excluirPaciente: (t) => ['DELETE', `/pacientes/${so(t)}`],
  alertas: () => ['GET', '/alertas'],
  auditoria: () => ['GET', '/auditoria'],
};

/**
 * A demonstração anotando quem fez o quê: o que a pessoa mexe aparece na auditoria.
 * A API anota toda leitura; aqui, com o relógio parado, elas esconderiam o histórico. Ficam as mudanças e as conversas abertas.
 */
export const anotando = (demo: DadosDeDemonstracao, usuario: string): FonteDeDados =>
  new Proxy(demo, {
    get(alvo, nome) {
      const metodo = Reflect.get(alvo, nome, alvo) as unknown;
      const rota = ROTAS[nome as keyof FonteDeDados] as ((...a: unknown[]) => [string, string]) | undefined;
      if (typeof metodo !== 'function' || !rota) return metodo;
      return async (...a: unknown[]) => {
        const [verbo, caminho] = rota(...a);
        const anotar = (status: number) => { if (verbo !== 'GET' || nome === 'conversa') alvo.anotar(usuario, verbo, caminho, status); };
        try {
          const r: unknown = await metodo.apply(alvo, a);
          anotar(200);
          if (verbo !== 'GET') alvo.avisar({ tipo: 'tudo' });
          return r;
        } catch (e) {
          anotar((e as { status?: number }).status ?? 500);
          throw e;
        }
      };
    },
  });
