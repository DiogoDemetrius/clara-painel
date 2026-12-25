import { type Clinica, type Expediente, type Medico, nomeDoMedico } from '@/dominio/clinica';
import { type DadosDoMedico, type MedicoCadastrado, type Padrao, problemaDosHorarios } from '@/dominio/medicos';
import {
  type Bloqueio, type Consulta, dataDe, diaDaSemana, diaPorExtenso, expedienteNoDia, horaDe, instanteNaClinica, naClinica, paraHora, paraMinutos, type Presenca, somarDias,
} from '@/dominio/agenda';
import type { Conversa, ConversaCompleta, Mensagem, Pedido, TipoDePedido } from '@/dominio/conversas';
import { mesmoTelefone } from '@/dominio/telefone';
import type { Aviso } from '../avisos';
import { AO_VIVO, DESCONHECIDOS, DA_EQUIPE, type Fala, falasComPessoa, falasDaMarcacao, falasDoAssunto, falasDoDesconhecido, falasDoLembrete, falasDoPedido, mensagensDaFala, motivoDe, RESPOSTAS } from './demo-conversas';
import type { Acesso, Alerta, FiltroDaAuditoria } from '@/dominio/registros';
import { acessosIniciais, alertasIniciais } from './demo-registros';
import { ErroDaApi } from './erros';
import { exameDeExemplo, EXAMES } from './demo-exames';
import { Gaveta } from './gaveta';
import { familia } from '@/dominio/anexos';
import type { Perfil } from '@/dominio/equipe';
import type { FiltroDeConversas, FonteDeDados, NovaConsulta, NovoBloqueio, NovoAnexo } from './fonte';

// Tudo aqui é inventado: nenhuma clínica, médico ou paciente real.
const dia = (inicio: string, fim: string): Expediente => ({ inicio, fim, almoco: { inicio: '12:00', fim: '13:00' } });
const semana = (e: Expediente, sab: Expediente | null = null): Medico['horarios'] => ({ seg: e, ter: e, qua: e, qui: e, sex: e, sab, dom: null });

const CLINICA: Omit<Clinica, 'medicos'> = {
  nome: 'Clínica Aurora',
  fuso: 'America/Sao_Paulo',
  anexos: { tamanho_max_mb: 5, tipos: ['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'audio/ogg', 'audio/webm', 'audio/mp4', 'audio/mpeg', 'application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'] },
  equipe_humana: true,
  pausa_automatica_minutos: 60,
  prazo_cancelamento_horas: 24,
  antecedencia_minima_horas: 2,
  janela_agendamento_dias: 60,
  lembretes: { ativos: true, horas_antes: 24 },
};
const PADRAO: Padrao = {
  duracao_minutos: 30, intervalo_minutos: 10, horarios: semana(dia('08:00', '18:00')),
  valores: 'Consulta particular: R$ 380. Retorno em até 30 dias sem custo.',
};
const NAO_ATENDE = 'Urgências e emergências, cirurgia plástica, gestação de alto risco.';
const EMAIL_DA_AGENDA = 'agenda@clinica-aurora.example';
type Guardado = Omit<MedicoCadastrado, 'consultas_futuras'>;
const doPadrao = { calendar_id: '', duracao_minutos: null, intervalo_minutos: null, valores: null, horarios: null, ativo: true };
const MEDICOS: Guardado[] = [
  { ...doPadrao, id: 'dermatologia', nome: 'Dra. Helena Prado', especialidade: 'Dermatologia', atende: 'Acne, manchas, melasma, queda de cabelo, alergias de pele e revisão de pintas.' },
  {
    ...doPadrao, id: 'cardiologia', nome: 'Dr. Caio Menezes', especialidade: 'Cardiologia', atende: 'Pressão alta, palpitação, check-up do coração e avaliação antes de cirurgia.',
    duracao_minutos: 50, horarios: semana(dia('08:00', '17:00')), valores: 'Consulta com eletrocardiograma: R$ 520.',
  },
  {
    ...doPadrao, id: 'pediatria', nome: 'Dra. Lívia Nakamura', especialidade: 'Pediatria', atende: 'Consultas de rotina, crescimento, vacinas, tosse e febre. Até 14 anos.',
    horarios: semana(dia('08:00', '18:00'), { inicio: '08:00', fim: '12:00', almoco: null }),
  },
  { ...doPadrao, id: 'ortopedia', nome: 'Dr. Otávio Reis', especialidade: 'Ortopedia', atende: 'Dor no joelho, no ombro e na coluna, lesões do esporte e fraturas já tratadas.', duracao_minutos: 40, horarios: { ...semana(dia('09:00', '18:00')), qua: null } },
  { ...doPadrao, id: 'dra-simone-valente', nome: 'Dra. Simone Valente', especialidade: 'Nutrologia', atende: 'Emagrecimento e reeducação alimentar.', ativo: false },
];

/** 10:25 do dia útil de hoje (ou da próxima segunda), para a apresentação nunca cair numa clínica vazia. */
export function agoraDaDemonstracao(real = Date.now()) {
  let { data } = naClinica(real, CLINICA.fuso);
  while (diaDaSemana(data) > 4) data = somarDias(data, 1);
  return Date.parse(instanteNaClinica(data, '10:25', CLINICA.fuso));
}

const NOMES = `Beatriz Antunes|Antônio Vasques|Théo Martins|Rogério Pacheco|Rafael Teixeira|Neide Fagundes|Alice Barreto|Priscila Moura|Marina Lopes|Cláudio Peixoto|Davi Coutinho|Fábio Queiroz|Joana Cardoso|Vera Lúcia Pires|Lara Siqueira|Denise Carvalho|Paulo Henrique Dias|Sérgio Amaral|Miguel Arantes|Marcos Vilela|Sônia Ribeiro|Elza Monteiro|Cecília Rocha|Yara Campos|Lucas Fontes|Osvaldo Brandão|Noah Figueira|Gustavo Leal|Camila Duarte|Lourdes Azevedo|Helô Sampaio|Renan Castilho|Teresa Nogueira|Jorge Mansur|Bento Macedo|Patrícia Veloso|Igor Bastos|Célia Drummond|Valentina Prates|André Luiz Moraes|Bruna Salgado|Dirceu Falcão|Gael Pimentel|Sandra Meireles|Otília Barros|Wagner Sant'Anna|Isadora Franco|Milton Guerra|Larissa Cordeiro|Hélio Bittencourt|Manuela Serpa|Tânia Rezende|Eduardo Vidigal|Ivone Paixão|Enzo Caldas|Rosana Muniz|Felipe Arruda|Nair Quintela|Sofia Bragança|Leandro Tozzi|Viviane Couto|Raul Medina|Luna Peçanha|Adriana Sobral`.split('|');
// (61) 90000-xxxx: faixa inventada, fácil de reconhecer.
const PACIENTES = NOMES.map((nome, i) => ({ nome, telefone: `+5561900000${String(101 + i * 13).padStart(3, '0')}` }));

/** Bloqueios que se repetem por dia da semana (0 = segunda). */
const ROTINA: { dia: number; medico: string | null; de: string; ate: string; titulo: string; removivel: boolean }[] = [
  { dia: 0, medico: 'ortopedia', de: '09:00', ate: '11:00', titulo: 'Cirurgia', removivel: false },
  { dia: 1, medico: 'cardiologia', de: '15:00', ate: '16:00', titulo: 'Reunião clínica', removivel: false },
  { dia: 2, medico: 'dermatologia', de: '16:30', ate: '18:00', titulo: 'Aula na residência', removivel: true },
  { dia: 3, medico: 'pediatria', de: '15:00', ate: '16:00', titulo: 'Compromisso pessoal', removivel: true },
  { dia: 4, medico: null, de: '17:00', ate: '18:00', titulo: 'Reunião da equipe', removivel: true },
];
const HORA = 3_600_000;
/** Quem pediu para falar com uma pessoa, e há quantos minutos. */
const COM_A_EQUIPE = [[20, 35, 2], [36, 10, 1], [15, 20, 0]] as const;
/** Pedidos LGPD: paciente, tipo, há quantos dias e, se já atendido, a resposta. */
const PEDIDOS: { i: number; tipo: TipoDePedido; dias: number; detalhe: string; atendido?: { dias: number; por: string; nota: string } }[] = [
  { i: 41, tipo: 'exclusao', dias: 13, detalhe: 'Mudou de cidade e pediu para apagar os dados.' },
  { i: 47, tipo: 'acesso', dias: 6, detalhe: 'Quer saber quais dados a clínica guarda.' },
  { i: 53, tipo: 'correcao', dias: 2, detalhe: 'O sobrenome está escrito errado no cadastro.' },
  { i: 56, tipo: 'revogar_consentimento', dias: 20, detalhe: 'Não quer mais que guardem o resumo do atendimento.', atendido: { dias: 18, por: 'renata@clinica-aurora.example', nota: 'Respondido pelo celular da clínica no mesmo dia.' } },
  { i: 44, tipo: 'acesso', dias: 34, detalhe: 'Pediu uma cópia dos dados do cadastro.', atendido: { dias: 29, por: 'marcelo@clinica-aurora.example', nota: 'Cópia enviada pelo celular da clínica.' } },
];

/** `em` em milissegundos, para ordenar. */
type Guardada = Omit<Mensagem, 'em'> & { em: number };
type Interna = Omit<Consulta, 'medico_nome'> & { /** Sorteio fixo da consulta. */ sorte: number };

/** Número fixo entre 0 e 1 para um texto: a mesma data gera sempre a mesma agenda. */
function sorteio(texto: string) {
  let h = 2166136261;
  for (let i = 0; i < texto.length; i++) h = Math.imul(h ^ texto.charCodeAt(i), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
const recusar = (codigo: string, mensagem: string, status: number): never => { throw new ErroDaApi(codigo, mensagem, status); };

/** Guarda tudo na memória e segue as regras da API: dá para marcar, remarcar e bloquear de mentira. */
export class DadosDeDemonstracao implements FonteDeDados {
  private readonly dias = new Set<string>();
  private readonly consultas = new Map<string, Interna>();
  private readonly bloqueios = new Map<string, Bloqueio & { medicos: string[] }>();
  private readonly medicosDaSala = structuredClone(MEDICOS);
  private readonly nomes = new Map(PACIENTES.map((p) => [p.telefone, p.nome]));
  private readonly pausas = new Map<string, number>();
  private falas?: Map<string, Guardada[]>;
  private readonly enviadas = new Map<string, { telefone: string; id: number }>();
  private readonly arquivos = new Gaveta();
  private readonly ouvintes = new Set<(a: Aviso) => void>();
  private respondendo?: string;
  private aoVivo = false;
  private ultimoId = 0;
  private readonly excluidos = new Set<string>();
  private readonly registros: Pedido[];
  private readonly acessos: Acesso[];
  private readonly avisos: Alerta[];
  private readonly agora: () => number;
  private seq = 0;

  constructor(agora: () => number = agoraDaDemonstracao) {
    this.agora = agora;
    const ha = (dias: number) => this.iso(agora() - dias * 24 * HORA);
    this.registros = PEDIDOS.map((p, n) => ({
      id: PEDIDOS.length - n, telefone: PACIENTES[p.i]!.telefone, nome: null, tipo: p.tipo, detalhe: p.detalhe, criado_em: ha(p.dias), prazo: somarDias(dataDe(ha(p.dias)), 15),
      atendido_em: p.atendido ? ha(p.atendido.dias) : null, atendido_por: p.atendido?.por ?? null, nota: p.atendido?.nota ?? null,
    }));
    const haMinutos = (min: number) => this.iso(agora() - min * 60_000);
    this.acessos = acessosIniciais(dataDe(haMinutos(0)), haMinutos);
    this.avisos = alertasIniciais(haMinutos);
    for (const [i, min] of COM_A_EQUIPE) this.pausas.set(PACIENTES[i]!.telefone, agora() + (CLINICA.pausa_automatica_minutos - min) * 60_000);
  }

  async clinica() {
    return structuredClone({ ...CLINICA, medicos: this.ativos() });
  }

  async medicos() {
    // Conta as próximas semanas da agenda, sem as que ninguém abriu ainda.
    const hoje = naClinica(this.agora(), CLINICA.fuso).data;
    this.gerar(hoje, somarDias(hoje, 14));
    return structuredClone({ itens: this.medicosDaSala.map((m) => this.cadastrado(m)), padrao: PADRAO, nao_atende: NAO_ATENDE, email_da_agenda: EMAIL_DA_AGENDA });
  }
  async criarMedico(d: DadosDoMedico) {
    this.conferirMedico(d);
    const base = semAcento(d.nome || d.especialidade).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 34) || 'medico';
    let id = base;
    for (let n = 2; this.medicosDaSala.some((m) => m.id === id); n++) id = `${base}-${n}`;
    const m: Guardado = { ...structuredClone(d), id, ativo: true };
    this.medicosDaSala.push(m);
    return this.cadastrado(m);
  }
  async editarMedico(id: string, d: Partial<DadosDoMedico>) {
    const m = this.guardado(id);
    this.conferirMedico(d);
    if (d.calendar_id !== undefined && d.calendar_id !== m.calendar_id) this.semConsultas(m, 'trocar a agenda');
    Object.assign(m, structuredClone(d));
    return this.cadastrado(m);
  }
  async definirMedicoAtivo(id: string, ativo: boolean) {
    const m = this.guardado(id);
    if (!ativo && m.ativo) {
      this.semConsultas(m, 'desativar');
      if (this.ativos().length === 1) recusar('ultimo_medico', 'A clínica precisa de pelo menos um médico ativo.', 409);
    }
    m.ativo = ativo;
    return this.cadastrado(m);
  }

  async agenda(de: string, ate: string, medicoId?: string) {
    if (medicoId && !this.medicosDaSala.some((m) => m.id === medicoId)) this.medico(medicoId);
    this.gerar(de, ate);
    const ativos = this.ativos().map((m) => m.id);
    const doMedico = (id: string) => !medicoId || id === medicoId;
    const consultas = [...this.consultas.values()]
      .filter((c) => dataDe(c.inicio) >= de && dataDe(c.inicio) <= ate && doMedico(c.medico_id) && c.status !== 'cancelada')
      .sort((a, b) => a.inicio.localeCompare(b.inicio))
      .map((c) => this.publicar(c));
    const bloqueios = [...this.bloqueios.values()]
      .filter((b) => dataDe(b.inicio) <= ate && b.fim > de)
      .flatMap(({ medicos, ...b }) => (b.da_clinica ? ativos : ativos.filter((m) => medicos.includes(m))).filter(doMedico).map((m) => ({ ...b, medico_id: m })));
    return { de, ate, consultas, bloqueios };
  }

  async horarios(data: string, medicoId: string) {
    const m = this.medico(medicoId);
    this.gerar(data, data);
    const grade = this.grade(m, data);
    const livres = grade.filter((h) => !this.ocupado(m.id, h));
    const vazio = !expedienteNoDia(m, data) ? 'A clínica não atende nessa data.' : grade.length ? 'Não encontrei horários livres nessa data.' : 'Não há horários dentro das regras configuradas para essa data.';
    return { data, horarios: livres.map((h) => ({ inicio: h.inicio, rotulo: this.rotulo(h.inicio) })), ...(livres.length ? {} : { motivo: vazio }) };
  }

  async marcar(c: NovaConsulta) {
    const m = this.medico(c.medico_id);
    const telefone = this.telefoneDe(c.telefone);
    const nome = c.nome.trim() || this.nomes.get(telefone);
    if (!nome) return recusar('paciente_sem_nome', 'Informe o nome do paciente.', 422);
    const h = this.reservar(m, c.inicio);
    this.nomes.set(telefone, nome);
    const id = `demo-nova-${++this.seq}`;
    this.consultas.set(id, { ...this.nova(id, m.id, telefone, h), marcada_em: this.iso(this.agora()) });
    return { google_event_id: id, rotulo: this.rotulo(h.inicio) };
  }

  async remarcar(id: string, inicio: string) {
    const c = this.ativa(id);
    const h = this.reservar(this.medico(c.medico_id), inicio);
    Object.assign(c, h, { status: 'remarcada', marcada_em: this.iso(this.agora()), confirmada_em: null, lembrete_enviado_em: null, presenca: null });
    return { rotulo: this.rotulo(h.inicio) };
  }
  async cancelar(id: string) {
    this.ativa(id).status = 'cancelada';
  }
  async confirmar(id: string) {
    this.ativa(id).confirmada_em ??= this.iso(this.agora());
  }
  async registrarPresenca(id: string, presenca: Presenca | null) {
    const c = this.ativa(id);
    if (Date.parse(c.inicio) > this.agora()) recusar('consulta_futura', 'A consulta ainda não começou.', 422);
    c.presenca = presenca;
  }

  async bloquear(b: NovoBloqueio) {
    if (b.medico_id) this.medico(b.medico_id);
    const meiaNoite = (d: string) => instanteNaClinica(d, '00:00', CLINICA.fuso);
    const inicio = b.dia_inteiro ? meiaNoite(b.inicio) : b.inicio;
    const fim = b.dia_inteiro ? meiaNoite(somarDias(b.fim, 1)) : b.fim;
    if (Date.parse(fim) <= Date.parse(inicio)) recusar('parametros_invalidos', 'fim deve ser depois de inicio', 400);
    this.gerar(dataDe(inicio), dataDe(fim));
    const medicos = b.medico_id ? [b.medico_id] : this.ativos().map((m) => m.id);
    const id = `demo-bloqueio-${++this.seq}`;
    this.bloqueios.set(id, { id, medicos, medico_id: medicos[0]!, titulo: b.titulo, inicio, fim, dia_inteiro: b.dia_inteiro, da_clinica: !b.medico_id, removivel: true });
    const dentro = [...this.consultas.values()].filter((c) => c.status !== 'cancelada' && medicos.includes(c.medico_id) && cruza(c, { inicio, fim }));
    return { id, medicos_afetados: medicos, consultas_no_periodo: dentro.length };
  }
  async desbloquear(id: string) {
    if (!this.bloqueios.get(id)?.removivel) recusar('bloqueio_nao_encontrado', 'Bloqueio não encontrado, ou criado fora do painel (remova no Google Agenda).', 404);
    this.bloqueios.delete(id);
  }

  async conversas(f: FiltroDeConversas) {
    const falas = this.historico();
    const termo = semAcento(f.busca ?? '');
    const digitos = termo.replace(/\D/g, '');
    const itens = [...new Set([...this.nomes.keys(), ...falas.keys()])].map((telefone): Conversa => {
      const turnos = falas.get(telefone) ?? [];
      const ultima = turnos.at(-1);
      const nome = this.nomes.get(telefone) ?? null;
      return {
        telefone, nome, triagem_status: nome ? 'aprovada' : null, ...this.pausa(telefone),
        ultima_mensagem_em: ultima ? this.iso(ultima.em) : null, mensagens: turnos.length,
        ultima_mensagem: ultima ? { autor: ultima.autor, tipo: ultima.tipo, texto: ultima.texto.slice(0, 80), em: this.iso(ultima.em) } : null,
        aguardando_equipe: this.pausa(telefone).pausada && ultima?.autor === 'paciente', proxima_consulta: this.doPaciente(telefone).proxima?.inicio ?? null,
      };
    });
    return {
      itens: itens
        .filter((c) => (!f.pausadas || c.pausada) && (!f.aguardando || c.aguardando_equipe) && (!termo || semAcento(c.nome ?? '').includes(termo) || (!!digitos && c.telefone.includes(digitos))))
        .sort((a, b) => (b.ultima_mensagem_em ?? '9').localeCompare(a.ultima_mensagem_em ?? '9') || (falas.get(b.telefone)?.at(-1)?.id ?? 0) - (falas.get(a.telefone)?.at(-1)?.id ?? 0))
        .slice(f.deslocamento ?? 0, (f.deslocamento ?? 0) + (f.limite ?? 50)),
    };
  }
  async conversa(digitado: string, f: { limite?: number; antes_de?: number } = {}): Promise<ConversaCompleta> {
    const falas = this.historico();
    const telefone = this.telefoneDe(digitado);
    const nome = this.nomes.get(telefone);
    const todas = falas.get(telefone) ?? [];
    const mensagens = todas.filter((m) => !f.antes_de || m.id < f.antes_de).slice(-(f.limite ?? 100)).map((m) => this.mensagem(m));
    if (!nome && !todas.length && !this.pausas.has(telefone)) return recusar('conversa_nao_encontrada', 'Nada registrado para esse telefone.', 404);
    const { consultas, proxima } = this.doPaciente(telefone);
    const daTriagem = proxima ?? consultas[0];
    const i = PACIENTES.findIndex((p) => p.telefone === telefone);
    const desde = this.iso(todas[0]?.em ?? this.agora());
    return {
      telefone,
      paciente: nome ? {
        nome, triagem_status: 'aprovada', triagem_resumo: i >= 0 && daTriagem ? motivoDe(daTriagem.medico_id, i)[1] : null,
        consentimento_lgpd_em: i >= 0 && proxima ? desde : null, cadastrado_em: desde,
      } : null,
      ...this.pausa(telefone),
      clara_respondendo: this.respondendo === telefone,
      mensagens,
      consultas: consultas.map(({ google_event_id, inicio, fim, status, medico_id, confirmada_em, presenca }) => ({ google_event_id, inicio, fim, status, medico_id, medico_nome: nomeDoMedico(this.qualquer(medico_id)), confirmada_em, presenca })),
    };
  }
  async enviarMensagem(digitado: string, texto: string, idCliente: string, por: string) {
    return this.enviar(digitado, idCliente, { usuario: por, tipo: 'texto', texto: texto.trim() });
  }
  async enviarAnexo(digitado: string, { arquivo: a, idCliente, legenda, duracao }: NovoAnexo, por: string) {
    const bytes = new Uint8Array(await a.arrayBuffer());
    const tipo = ({ image: 'imagem', video: 'imagem', audio: 'audio', documento: a.type === 'application/pdf' ? 'pdf' : 'outro' } as const)[familia(a.type)];
    const m = await this.enviar(digitado, idCliente, { usuario: por, tipo, texto: legenda, arquivo: { nome: a.name, mime: a.type, tamanho: a.size, duracao: duracao || null, legenda: legenda || null } });
    this.arquivos.guardar(m.id, bytes);
    return m;
  }
  async arquivo(digitado: string, id: number, trecho?: string) {
    const m = this.achar(this.telefoneDe(digitado), id);
    const bytes = this.arquivos.ler(id) ?? exameDeExemplo(m?.arquivo?.nome);
    if (!m?.arquivo || !bytes) return recusar('arquivo_nao_encontrado', 'Esse arquivo não está mais guardado.', 404);
    const t = /^bytes=(\d+)-(\d*)$/.exec(trecho ?? '');
    const de = Number(t?.[1] ?? 0);
    const ate = Math.min(t?.[2] ? Number(t[2]) : Infinity, bytes.length - 1);
    const parte = bytes.slice(de, ate + 1);
    return new Response(parte, { status: t ? 206 : 200, headers: { 'content-type': m.arquivo.mime, 'content-length': String(parte.length), 'accept-ranges': 'bytes', ...(t && { 'content-range': `bytes ${de}-${ate}/${bytes.length}` }) } });
  }
  private async enviar(digitado: string, idCliente: string, conteudo: Pick<Guardada, 'usuario' | 'tipo' | 'texto' | 'arquivo'>) {
    const falas = this.historico();
    const telefone = this.telefoneDe(digitado);
    if (!this.nomes.has(telefone) && !falas.has(telefone)) return recusar('conversa_nao_encontrada', 'Nada registrado para esse telefone.', 404);
    const antes = this.enviadas.get(idCliente);
    if (antes) return antes.telefone === telefone ? this.mensagem(this.achar(telefone, antes.id)!) : recusar('id_cliente_em_uso', 'Essa mensagem já foi enviada em outra conversa.', 409);
    const primeira = !(falas.get(telefone) ?? []).some((m) => m.origem === 'painel');
    const m = this.escrever(telefone, { ...conteudo, autor: 'equipe', origem: 'painel', situacao: 'enviando', motivo: null });
    this.enviadas.set(idCliente, { telefone, id: m.id });
    await this.pausar(telefone);
    this.entregar(telefone, m.id);
    // De mentira: o paciente lê e responde, para mostrar a conversa andando.
    if (primeira) this.depois(6_500, () => this.escrever(telefone, { ...DO_PACIENTE, texto: RESPOSTAS[m.id % RESPOSTAS.length]! }), telefone);
    return this.mensagem(m);
  }
  async reenviarMensagem(digitado: string, id: number) {
    this.historico();
    const telefone = this.telefoneDe(digitado);
    const m = this.achar(telefone, id) ?? recusar('mensagem_nao_encontrada', 'Mensagem não encontrada.', 404);
    if (m.situacao !== 'falhou') recusar('mensagem_nao_falhou', 'Essa mensagem não falhou.', 409);
    Object.assign(m, { situacao: 'enviando', motivo: null });
    this.entregar(telefone, id);
    return this.mensagem(m);
  }
  ouvir(fn: (a: Aviso) => void) {
    this.ouvintes.add(fn);
    this.conversaAoVivo();
    return () => { this.ouvintes.delete(fn); };
  }
  avisar(a: Aviso) {
    for (const f of [...this.ouvintes]) f(a);
  }

  async pausar(telefone: string) {
    this.pausas.set(this.telefoneDe(telefone), this.agora() + CLINICA.pausa_automatica_minutos * 60_000);
  }
  async liberar(telefone: string) {
    this.pausas.delete(this.telefoneDe(telefone));
  }
  async pedidos(todos = false) {
    return { itens: this.registros.filter((p) => todos || !p.atendido_em).map((p) => ({ ...p, nome: this.nomes.get(p.telefone) ?? null })) };
  }
  async atender(id: number, nota: string, por: string) {
    const p = this.registros.find((x) => x.id === id && !x.atendido_em) ?? recusar('pedido_nao_encontrado', 'Pedido não encontrado ou já atendido.', 404);
    Object.assign(p, { atendido_em: this.iso(this.agora()), atendido_por: por, nota: nota.trim() || null });
  }
  async corrigirNome(digitado: string, nome: string) {
    const telefone = this.telefoneDe(digitado);
    if (!this.nomes.has(telefone)) return recusar('paciente_nao_encontrado', 'Paciente não cadastrado.', 404);
    this.historico(); // o que já foi dito fica com o nome antigo
    this.nomes.set(telefone, nome.trim());
    return { consultas_atualizadas: this.doPaciente(telefone).consultas.filter((c) => c.status !== 'cancelada').length };
  }
  async excluirPaciente(digitado: string) {
    const telefone = this.telefoneDe(digitado);
    const mensagens = this.historico().get(telefone)?.length ?? 0;
    const ativas = this.doPaciente(telefone).consultas.filter((c) => c.status !== 'cancelada');
    const passou = (c: Interna) => Date.parse(c.inicio) <= this.agora();
    const passadas = ativas.filter(passou).length;
    this.excluidos.add(telefone);
    for (const [id, c] of this.consultas) {
      if (c.paciente.telefone !== telefone) continue;
      this.consultas.delete(id);
      // Como na automação: a passada fica no Google Agenda sem o nome, e a agenda a mostra como um evento qualquer.
      if (c.status !== 'cancelada' && passou(c)) this.bloqueios.set(id, { id, medicos: [c.medico_id], medico_id: c.medico_id, titulo: `Consulta — ${nomeDoMedico(this.qualquer(c.medico_id))}`, inicio: c.inicio, fim: c.fim, dia_inteiro: false, da_clinica: false, removivel: false });
    }
    const comArquivo = (this.falas!.get(telefone) ?? []).filter((m) => m.arquivo);
    for (const m of comArquivo) this.arquivos.apagar(m.id);
    this.falas!.delete(telefone);
    this.pausas.delete(telefone);
    return { consultas_canceladas: ativas.length - passadas, consultas_anonimizadas: passadas, mensagens_apagadas: mensagens, arquivos_apagados: comArquivo.length, cadastro_apagado: this.nomes.delete(telefone) };
  }

  async alertas(limite: number) {
    return { itens: this.avisos.slice(0, limite) };
  }
  async auditoria({ limite, deslocamento = 0, ate_id, usuario, de, ate }: FiltroDaAuditoria) {
    const itens = this.acessos.filter((x) => (!usuario || x.usuario === usuario) && (!ate_id || x.id <= ate_id) && (!de || dataDe(x.criado_em) >= de) && (!ate || dataDe(x.criado_em) <= ate));
    return { itens: itens.slice(deslocamento, deslocamento + limite) };
  }
  anotar(usuario: string, metodo: string, rota: string, status: number) {
    this.acessos.unshift({ id: (this.acessos[0]?.id ?? 0) + 1, usuario, metodo, rota: `/gestao/v1${rota}`, status, criado_em: this.iso(this.agora()) });
    this.acessos.length = Math.min(this.acessos.length, 500);
  }

  private telefoneDe(digitado: string) {
    return [...this.nomes.keys(), ...DESCONHECIDOS.map((d) => d.telefone)].find((t) => mesmoTelefone(t, digitado)) ?? `+${digitado.replace(/\D/g, '')}`;
  }
  private pausa(telefone: string) {
    const ate = this.pausas.get(telefone) ?? 0;
    const pausada = ate > this.agora();
    return { pausada, pausada_ate: pausada ? this.iso(ate) : null };
  }
  /** A agenda cheia repete pacientes. Na conversa ficam a última consulta, a próxima e as marcadas no painel. */
  private doPaciente(telefone: string) {
    const hoje = naClinica(this.agora(), CLINICA.fuso).data;
    this.gerar(somarDias(hoje, -7), somarDias(hoje, 8));
    const todas = [...this.consultas.values()].filter((c) => c.paciente.telefone === telefone).sort((a, b) => b.inicio.localeCompare(a.inicio));
    const futuras = todas.filter((c) => Date.parse(c.inicio) > this.agora());
    const proxima = futuras.findLast((c) => c.status !== 'cancelada');
    const anterior = todas.find((c) => Date.parse(c.inicio) <= this.agora());
    return { proxima, consultas: todas.filter((c) => c === proxima || c === anterior || c.google_event_id.startsWith('demo-nova')) };
  }
  private mensagem = (m: Guardada): Mensagem => ({ ...m, em: this.iso(m.em) });
  private achar = (telefone: string, id: number) => this.falas?.get(telefone)?.find((m) => m.id === id);
  private escrever(telefone: string, m: Omit<Guardada, 'id' | 'em'>) {
    const nova: Guardada = { ...m, id: ++this.ultimoId, em: this.agora() };
    const lista = this.historico().get(telefone);
    if (lista) lista.push(nova);
    else this.historico().set(telefone, [nova]);
    return nova;
  }
  /** Só vale se a conversa ainda existir: a pessoa pode excluir o paciente no meio. */
  private depois(ms: number, fn: () => void, telefone: string) {
    setTimeout(() => { if (this.falas?.has(telefone)) { fn(); this.avisar({ tipo: 'conversa', telefone }); } }, ms).unref();
  }
  private entregar(telefone: string, id: number) {
    for (const [ms, situacao] of [[900, 'enviada'], [1_900, 'entregue'], [3_600, 'lida']] as const) this.depois(ms, () => { const m = this.achar(telefone, id); if (m) m.situacao = situacao; }, telefone);
  }
  /** Alguém escreve e a Clara responde enquanto a pessoa olha a tela. Uma vez por visita. */
  private conversaAoVivo() {
    if (this.aoVivo) return;
    this.aoVivo = true;
    const { telefone } = DESCONHECIDOS[0]!;
    this.historico();
    const atende = () => !this.pausa(telefone).pausada;
    this.depois(25_000, () => { this.escrever(telefone, { ...DO_PACIENTE, texto: AO_VIVO.paciente }); if (atende()) this.respondendo = telefone; }, telefone);
    this.depois(30_000, () => {
      if (atende() && this.respondendo) this.escrever(telefone, { autor: 'clara', origem: 'automatico', usuario: null, tipo: 'texto', texto: AO_VIVO.clara, situacao: 'entregue', motivo: null });
      this.respondendo = undefined;
    }, telefone);
  }
  /** Escrito uma vez só: remarcar no painel não muda o que já foi dito. */
  private historico() {
    if (this.falas) return this.falas;
    const agora = this.agora();
    const falas = new Map<string, Fala[]>();
    PACIENTES.forEach(({ telefone, nome }, i) => {
      const comEquipe = COM_A_EQUIPE.find(([x]) => x === i);
      const { proxima: c } = this.doPaciente(telefone);
      const medico = c && this.qualquer(c.medico_id);
      const pedido = PEDIDOS.find((p) => p.i === i);
      if (pedido) return falas.set(telefone, falasDoPedido(nome, pedido.tipo, agora - pedido.dias * 24 * HORA));
      const f = c && medico ? [...falasDaMarcacao(nome, i, CLINICA.nome, medico, c), ...falasDoLembrete(nome, i, CLINICA.nome, medico, c)] : [];
      if (comEquipe) f.push(...falasComPessoa(comEquipe[2], agora - comEquipe[1] * 60_000));
      else if (i % 3 || !f.length) f.push(...falasDoAssunto(nome, i, agora - (i * 47 + 8) * 60_000));
      return falas.set(telefone, f.sort((a, b) => a.em - b.em));
    });
    for (const d of DESCONHECIDOS) falas.set(d.telefone, falasDoDesconhecido(d, CLINICA.nome, agora));
    const prontas = new Map<string, Guardada[]>();
    for (const [telefone, f] of falas) prontas.set(telefone, [...f.flatMap(mensagensDaFala), ...this.exames(telefone)].sort((a, b) => a.em - b.em).map((m) => ({ ...m, id: ++this.ultimoId })));
    // Uma das conversas pausadas já foi respondida pelo celular da clínica.
    const [i, min] = COM_A_EQUIPE[0];
    prontas.get(PACIENTES[i]!.telefone)?.push({ id: ++this.ultimoId, autor: 'equipe', origem: 'celular', usuario: null, tipo: 'texto', texto: DA_EQUIPE, situacao: 'lida', motivo: null, em: agora - (min - 6) * 60_000 });
    return (this.falas = prontas);
  }

  /** Fotos e exame que o paciente da dermatologia manda depois de marcar. */
  private exames(telefone: string): Omit<Guardada, 'id'>[] {
    const { proxima } = this.doPaciente(telefone);
    if (proxima?.medico_id !== 'dermatologia') return [];
    const i = PACIENTES.findIndex((p) => p.telefone === telefone);
    const em = Date.parse(proxima.marcada_em);
    const lista = i % 2 ? EXAMES.slice(0, 2) : EXAMES;
    return [
      ...lista.map(({ nome, mime, tipo, tamanho }, n) => ({ ...DO_PACIENTE, tipo, texto: '', arquivo: { nome, mime, tamanho: tamanho(), duracao: null, legenda: null }, em: em + (n + 2) * 60_000 })),
      { autor: 'clara', origem: 'automatico', usuario: null, tipo: 'texto', texto: 'Obrigada por enviar! Vai ajudar bastante na consulta.', situacao: 'lida', motivo: null, em: em + 6 * 60_000 },
    ];
  }

  // ---- Regras, iguais às da automação ----

  private medico(id: string): ComPadrao {
    return this.ativos().find((m) => m.id === id) ?? recusar('medico_invalido', 'Médico não encontrado.', 422);
  }
  private ativos = () => this.medicosDaSala.filter((m) => m.ativo).map(comPadrao);
  /** Consulta antiga pode ser de médico desativado. */
  private qualquer = (id: string) => comPadrao(this.guardado(id));
  private guardado(id: string): Guardado {
    return this.medicosDaSala.find((m) => m.id === id) ?? recusar('medico_nao_encontrado', 'Médico não encontrado.', 404);
  }
  private cadastrado(m: Guardado): MedicoCadastrado {
    const futuras = [...this.consultas.values()].filter((c) => c.medico_id === m.id && c.status !== 'cancelada' && Date.parse(c.inicio) >= this.agora());
    return { ...m, consultas_futuras: futuras.length };
  }
  private semConsultas(m: Guardado, para: string) {
    const n = this.cadastrado(m).consultas_futuras;
    if (n) recusar('medico_com_consultas', `O médico tem ${n} ${n === 1 ? 'consulta futura' : 'consultas futuras'}. Remarque ou cancele antes de ${para}.`, 409);
  }
  private conferirMedico(d: Partial<DadosDoMedico>) {
    const p = d.horarios && problemaDosHorarios(d.horarios);
    if (p) recusar('horario_invalido', p, 422);
    // De mentira: vale o que parece um ID do Google Agenda.
    if (d.calendar_id && !/^\S+@\S+\.\S+$/.test(d.calendar_id)) recusar('agenda_sem_acesso', `Não consegui acessar essa agenda. Compartilhe-a com ${EMAIL_DA_AGENDA}, com permissão para fazer alterações nos eventos, e tente de novo.`, 422);
  }
  private ativa(id: string): Interna {
    const c = this.consultas.get(id);
    return c && c.status !== 'cancelada' ? c : recusar('consulta_nao_encontrada', 'Consulta ativa não encontrada.', 404);
  }
  private iso(t: number) {
    const { data, minutos } = naClinica(t, CLINICA.fuso);
    return instanteNaClinica(data, paraHora(minutos), CLINICA.fuso);
  }
  private rotulo = (iso: string) => `${diaPorExtenso(dataDe(iso))} às ${horaDe(iso)}`;

  /** Todos os horários do dia, sem olhar o que já está marcado. */
  private quadros(m: ComPadrao, data: string) {
    const e = expedienteNoDia(m, data);
    if (!e) return [];
    const blocos = e.almoco ? [[e.inicio, e.almoco.inicio], [e.almoco.fim, e.fim]] : [[e.inicio, e.fim]];
    return blocos.flatMap(([de, ate]) => {
      const r: { inicio: string; fim: string }[] = [];
      for (let t = paraMinutos(de!); t + m.duracao_minutos <= paraMinutos(ate!); t += m.duracao_minutos + m.intervalo_minutos)
        r.push({ inicio: instanteNaClinica(data, paraHora(t), CLINICA.fuso), fim: instanteNaClinica(data, paraHora(t + m.duracao_minutos), CLINICA.fuso) });
      return r;
    });
  }
  private grade(m: ComPadrao, data: string) {
    const minimo = this.agora() + CLINICA.antecedencia_minima_horas * HORA;
    if (data > somarDias(naClinica(this.agora(), CLINICA.fuso).data, CLINICA.janela_agendamento_dias)) return [];
    return this.quadros(m, data).filter((h) => Date.parse(h.inicio) >= minimo);
  }
  private ocupado(medicoId: string, h: { inicio: string; fim: string }) {
    return (
      [...this.consultas.values()].some((c) => c.medico_id === medicoId && c.status !== 'cancelada' && cruza(c, h)) ||
      [...this.bloqueios.values()].some((b) => (b.da_clinica || b.medicos.includes(medicoId)) && cruza(b, h))
    );
  }
  private reservar(m: ComPadrao, inicio: string) {
    this.gerar(dataDe(inicio), dataDe(inicio));
    const h = this.grade(m, dataDe(inicio)).find((x) => Date.parse(x.inicio) === Date.parse(inicio));
    if (!h) return recusar('horario_invalido', 'Horário fora da grade do médico ou antes da antecedência mínima.', 422);
    if (this.ocupado(m.id, h)) return recusar('horario_ocupado', 'Esse horário está ocupado na agenda.', 409);
    return h;
  }

  private nova(id: string, medico_id: string, telefone: string, h: { inicio: string; fim: string }): Interna {
    return { google_event_id: id, ...h, status: 'agendada', medico_id, paciente: { telefone, nome: null }, confirmada_em: null, lembrete_enviado_em: null, marcada_em: h.inicio, presenca: null, sorte: 1 };
  }
  private publicar({ sorte: _, ...c }: Interna): Consulta {
    void _;
    return { ...c, medico_nome: nomeDoMedico(this.qualquer(c.medico_id)), paciente: { ...c.paciente, nome: this.nomes.get(c.paciente.telefone) ?? null } };
  }

  /** Preenche os dias pedidos que ainda não existem. Mais cheio perto de hoje, mais livre adiante. */
  private gerar(de: string, ate: string) {
    const agora = this.agora();
    const hoje = naClinica(agora, CLINICA.fuso).data;
    for (let data = de, n = 0; data <= ate && n < 100; data = somarDias(data, 1), n++) {
      if (this.dias.has(data)) continue;
      this.dias.add(data);
      for (const r of ROTINA.filter((x) => x.dia === diaDaSemana(data))) {
        const id = `demo-rotina-${data}-${r.dia}`;
        const medicos = r.medico ? [r.medico] : this.ativos().map((m) => m.id);
        this.bloqueios.set(id, {
          id, medicos, medico_id: medicos[0]!, titulo: r.titulo, dia_inteiro: false, da_clinica: !r.medico, removivel: r.removivel,
          inicio: instanteNaClinica(data, r.de, CLINICA.fuso), fim: instanteNaClinica(data, r.ate, CLINICA.fuso),
        });
      }
      const distancia = Math.round((Date.parse(data) - Date.parse(hoje)) / (24 * HORA));
      const ocupacao = distancia <= 7 ? 0.8 : Math.max(0.15, 0.75 - distancia * 0.02);
      let paciente = Math.floor(sorteio(`inicio ${data}`) * PACIENTES.length);
      // Quem a pessoa cadastra começa com a agenda vazia.
      for (const m of this.ativos().filter((x) => MEDICOS.some((y) => y.id === x.id && y.ativo))) {
        const vaga = (h: { inicio: string }) => sorteio(`vaga demo-${m.id}-${h.inicio.slice(0, 16)}`);
        // Sempre sobra horário para marcar: a apresentação não pode cair num dia lotado.
        const livres = new Set(this.grade(m, data).filter((h) => !this.ocupado(m.id, h)).sort((a, b) => vaga(b) - vaga(a)).slice(0, 1).map((h) => h.inicio));
        for (const h of this.quadros(m, data)) {
          const id = `demo-${m.id}-${h.inicio.slice(0, 16)}`;
          if (livres.has(h.inicio) || vaga(h) > ocupacao || this.ocupado(m.id, h)) continue;
          const { telefone } = PACIENTES[paciente++ % PACIENTES.length]!;
          if (this.excluidos.has(telefone)) continue;
          const c = this.nova(id, m.id, telefone, h);
          const inicio = Date.parse(h.inicio);
          const lembrete = inicio - CLINICA.lembretes.horas_antes * HORA;
          c.sorte = sorteio(`estado ${id}`);
          c.marcada_em = this.iso(Math.min(agora - 2 * HORA, inicio - (3 + Math.floor(c.sorte * 12)) * 24 * HORA));
          if (sorteio(`remarcada ${id}`) < 0.12) c.status = 'remarcada';
          if (lembrete <= agora) c.lembrete_enviado_em = this.iso(lembrete);
          const confirmou = lembrete + (5 + Math.floor(c.sorte * 90)) * 60_000;
          if (confirmou <= agora ? c.sorte < 0.74 : c.sorte < 0.5) c.confirmada_em = this.iso(Math.min(confirmou, agora - HORA));
          // A última hora fica sem registro, para mostrar a equipe marcando a presença.
          if (inicio < agora - HORA) c.presenca = sorteio(`presenca ${id}`) < 0.92 ? 'compareceu' : 'faltou';
          this.consultas.set(id, c);
        }
      }
    }
  }
}

const DO_PACIENTE = { autor: 'paciente', origem: 'whatsapp', usuario: null, tipo: 'texto', situacao: null, motivo: null } as const;
type ComPadrao = Medico & { intervalo_minutos: number };
/** Como GET /clinica: o que está vazio vem do padrão da clínica. */
const comPadrao = ({ id, nome, especialidade, duracao_minutos, intervalo_minutos, horarios }: Guardado): ComPadrao => ({
  id, nome, especialidade, duracao_minutos: duracao_minutos ?? PADRAO.duracao_minutos, intervalo_minutos: intervalo_minutos ?? PADRAO.intervalo_minutos, horarios: horarios ?? PADRAO.horarios,
});
const cruza = (a: { inicio: string; fim: string }, b: { inicio: string; fim: string }) => Date.parse(a.inicio) < Date.parse(b.fim) && Date.parse(a.fim) > Date.parse(b.inicio);
const semAcento = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();

export const EQUIPE_DEMO: { nome: string; email: string; perfil: Perfil; medicoId?: string }[] = [
  { nome: 'Renata Lima', email: 'renata@clinica-aurora.example', perfil: 'recepcao' },
  { nome: 'Marcelo Tavares', email: 'marcelo@clinica-aurora.example', perfil: 'admin' },
  { nome: 'Júlia Andrade', email: 'julia@clinica-aurora.example', perfil: 'recepcao' },
  { nome: 'Helena Prado', email: 'helena@clinica-aurora.example', perfil: 'medico', medicoId: 'dermatologia' },
];
