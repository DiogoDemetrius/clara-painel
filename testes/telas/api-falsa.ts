// Faz o papel da API de gestão nos testes de tela. Só aceita o token de teste.
import { createServer } from 'node:http';

const TOKEN = 'token-so-dos-testes';
const e = { inicio: '08:00', fim: '18:00', almoco: { inicio: '12:00', fim: '13:00' } };
const CLINICA = {
  nome: 'Clínica dos Testes', fuso: 'America/Sao_Paulo', equipe_humana: false, pausa_automatica_minutos: 30, prazo_cancelamento_horas: 24,
  antecedencia_minima_horas: 2, janela_agendamento_dias: 30, lembretes: { ativos: true, horas_antes: 24 },
  medicos: [{ id: 'principal', nome: '', especialidade: 'Nutrologia', duracao_minutos: 40, horarios: { seg: e, ter: e, qua: e, qui: e, sex: e, sab: null, dom: null } }],
};
let pego = false;
// Pedidos LGPD só para quem testa essa tela; para os outros, a rota fica fora do ar.
const pedido = (id: number, tipo: string, final: string) => ({ id, tipo, telefone: `+556190000${final}`, nome: null as string | null, detalhe: `Pedido ${id}`, criado_em: '2027-01-04T09:00:00.000-03:00', prazo: '2027-01-19', atendido_em: null as string | null, atendido_por: null as string | null, nota: null as string | null });
const PEDIDOS = [pedido(1, 'exclusao', '1111'), pedido(2, 'exclusao', '2222'), pedido(3, 'acesso', '3333')];
const excluidos = new Set<string>();
let falhou = false;
let novas = 0;
let leituras = 0;
createServer((req, res) => {
  const responder = (status: number, corpo: unknown) => res.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(corpo));
  if (req.url === '/pronta') return responder(200, {});
  if (req.url === '/chegou-mensagem') { novas++; return responder(200, {}); }
  if (req.headers.authorization !== `Bearer ${TOKEN}`) return responder(401, { message: 'Unauthorized' });
  if (!req.headers['x-gestao-usuario']) return responder(400, { message: 'falta usuario' });
  if (req.url === '/gestao/v1/clinica') return responder(200, CLINICA);
  const rota = new URL(req.url!, 'http://x');
  const data = rota.searchParams.get('data') ?? rota.searchParams.get('de') ?? '';
  if (rota.pathname === '/gestao/v1/agenda') return data === '2030-01-01' ? responder(500, { message: 'x' }) : responder(200, { de: data, ate: data, consultas: [], bloqueios: [] });
  if (rota.pathname === '/gestao/v1/horarios')
    return responder(200, { data, horarios: ['09:00', '10:00', '11:00'].filter((h) => !(pego && h === '09:00')).map((h) => ({ inicio: `${data}T${h}:00.000-03:00`, rotulo: h })) });
  if (req.headers['x-gestao-usuario'] === 'vivo@testes.example' && rota.pathname.startsWith('/gestao/v1/conversas')) {
    const turnos = Array.from({ length: 30 + novas }, (_, i) => ({ paciente: `Mensagem ${i + 1}`, clara: `Resposta ${i + 1}`, em: new Date(Date.parse('2027-01-04T12:00:00Z') + i * 60_000).toISOString() }));
    if (rota.pathname !== '/gestao/v1/conversas') return responder(200, { telefone: '+5561900005555', paciente: null, pausada: false, pausada_ate: null, turnos, consultas: [] });
    return responder(200, { itens: [{ telefone: '+5561900005555', nome: null, triagem_status: null, pausada: false, pausada_ate: null, ultima_mensagem_em: turnos.at(-1)!.em, mensagens: turnos.length, proxima_consulta: null }] });
  }
  if (rota.pathname === '/gestao/v1/conversas') return responder(200, { itens: [] });
  if (req.headers['x-gestao-usuario'] === 'lgpd@testes.example') {
    const [, , , recurso, id] = rota.pathname.split('/');
    if (recurso === 'privacidade' && req.method === 'GET') return responder(200, { itens: PEDIDOS.filter((p) => !p.atendido_em || rota.searchParams.get('abertos') === 'false') });
    if (recurso === 'conversas' && id) {
      if (excluidos.has(id)) return responder(404, { codigo: 'conversa_nao_encontrada', mensagem: 'Nada registrado para esse telefone.' });
      return responder(200, { telefone: `+${id}`, paciente: null, pausada: false, pausada_ate: null, turnos: [{ paciente: 'Oi', clara: 'Oi!', em: '2027-01-04T09:00:00.000-03:00' }], consultas: [] });
    }
    if (recurso === 'pacientes' && req.method === 'DELETE') {
      // A primeira tentativa cai no meio, como quando o Google Agenda não responde.
      if (!falhou) { falhou = true; return responder(500, { message: 'x' }); }
      excluidos.add(id!);
      return responder(200, { consultas_canceladas: 1, consultas_anonimizadas: 2, mensagens_apagadas: 1, cadastro_apagado: true });
    }
    if (recurso === 'privacidade' && req.method === 'POST') {
      let corpo = '';
      return void req.on('data', (x) => (corpo += x)).on('end', () => {
        const p = PEDIDOS.find((x) => String(x.id) === id && !x.atendido_em);
        if (id === '2') return responder(500, { message: 'x' });
        if (!p) return responder(404, { codigo: 'pedido_nao_encontrado', mensagem: 'Pedido não encontrado ou já atendido.' });
        Object.assign(p, { atendido_em: '2027-01-05T09:00:00.000-03:00', atendido_por: 'lgpd@testes.example', nota: JSON.parse(corpo).nota });
        responder(200, { ok: true });
      });
    }
  }
  if (req.headers['x-gestao-usuario'] === 'adm@testes.example') {
    const a = (id: number, metodo: string, r: string, status = 200) => ({ id, usuario: 'bia@testes.example', metodo, rota: `/gestao/v1${r}`, status, criado_em: `2027-01-04T09:0${id}:00.000-03:00` });
    if (rota.pathname === '/gestao/v1/auditoria' && rota.searchParams.get('de') === '2026-12-01') {
      // Período com 501 registros. Cada leitura acrescenta um no topo, como na API de verdade.
      const n = (v: string, padrao: number) => Number(rota.searchParams.get(v) ?? padrao);
      const topo = Math.min(501 + leituras++, n('ate_id', Infinity));
      const itens = Array.from({ length: topo }, (_, i) => ({ ...a(1, 'POST', `/privacidade/${topo - i}/atender`), id: topo - i }));
      return responder(200, { itens: itens.slice(n('deslocamento', 0), n('deslocamento', 0) + n('limite', 100)) });
    }
    if (rota.pathname === '/gestao/v1/auditoria' && rota.searchParams.has('usuario')) return responder(200, { itens: rota.searchParams.get('usuario') === 'adm@testes.example' ? [{ ...a(6, 'GET', '/auditoria'), usuario: 'adm@testes.example' }] : [] });
    if (rota.pathname === '/gestao/v1/auditoria') return responder(200, { itens: [a(5, 'GET', '/conversas/5561900004444'), a(4, 'GET', '/conversas?busca=Quintanilha'), a(3, 'GET', '/conversas?busca=Quintanilh%61'), a(2, 'POST', '/consultas/evento/cancelar', 404)] });
    if (rota.pathname === '/gestao/v1/alertas') return responder(200, { itens: [{ id: 2, tipo: 'mensagem não enviada', detalhe: 'numero 5561900004444 recusado', paciente: '***4444', criado_em: '2026-01-04T09:00:00.000-03:00' }] });
  }
  if (rota.pathname === '/gestao/v1/privacidade') return responder(500, { message: 'x' });
  if (req.method === 'POST' && rota.pathname === '/gestao/v1/consultas') {
    // O primeiro pedido perde a corrida pelo horário; os outros passam.
    if (!pego) { pego = true; return responder(409, { codigo: 'horario_ocupado', mensagem: 'Esse horário está ocupado na agenda.' }); }
    return responder(201, { google_event_id: 'x', rotulo: 'x' });
  }
  responder(404, { message: 'Not Found' });
}).listen(3111, '127.0.0.1');
