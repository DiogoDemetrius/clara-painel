// Faz o papel da API de gestão nos testes de tela. Só aceita o token de teste.
import { createServer } from 'node:http';

const TOKEN = 'token-so-dos-testes';
const e = { inicio: '08:00', fim: '18:00', almoco: { inicio: '12:00', fim: '13:00' } };
const CLINICA = {
  nome: 'Clínica dos Testes', fuso: 'America/Sao_Paulo', equipe_humana: false, pausa_automatica_minutos: 30, prazo_cancelamento_horas: 24,
  antecedencia_minima_horas: 2, janela_agendamento_dias: 30, lembretes: { ativos: true, horas_antes: 24 },
  anexos: { tamanho_max_mb: 1, tipos: ['image/png', 'text/html', 'application/pdf', 'audio/webm', 'audio/ogg'] },
  medicos: [{ id: 'principal', nome: '', especialidade: 'Nutrologia', duracao_minutos: 40, horarios: { seg: e, ter: e, qua: e, qui: e, sex: e, sab: null, dom: null } }],
};
// Cadastro de médicos de quem testa essa tela.
const VAZIO = { nome: '', atende: '', calendar_id: '', duracao_minutos: null, intervalo_minutos: null, valores: null, horarios: null, ativo: true, consultas_futuras: 0 };
const MEDICOS: Record<string, unknown>[] = [{ ...VAZIO, id: 'principal', especialidade: 'Nutrologia', consultas_futuras: 2 }];
const pedidosDeMedico: unknown[] = [];
let pego = false;
// Pedidos LGPD só para quem testa essa tela; para os outros, a rota fica fora do ar.
const pedido = (id: number, tipo: string, final: string) => ({ id, tipo, telefone: `+556190000${final}`, nome: null as string | null, detalhe: `Pedido ${id}`, criado_em: '2027-01-04T09:00:00.000-03:00', prazo: '2027-01-19', atendido_em: null as string | null, atendido_por: null as string | null, nota: null as string | null });
const PEDIDOS = [pedido(1, 'exclusao', '1111'), pedido(2, 'exclusao', '2222'), pedido(3, 'acesso', '3333')];
const excluidos = new Set<string>();
let falhou = false;
// Conversa de quem testa as mensagens ao vivo.
const VIVA = '+5561900005555';
const msg = (id: number, autor: string, texto: string, mais = {}) => ({ id, autor, origem: autor === 'clara' ? 'automatico' : 'whatsapp', usuario: null, tipo: 'texto', texto, situacao: autor === 'clara' ? 'lida' : null, motivo: null as string | null, em: new Date(Date.parse('2027-01-04T12:00:00Z') + id * 60_000).toISOString(), ...mais });
const vivas: ReturnType<typeof msg>[] = Array.from({ length: 130 }, (_, i) => msg(i + 1, i % 2 ? 'clara' : 'paciente', `${i % 2 ? 'Resposta' : 'Mensagem'} ${i + 1}`));
const abertas = new Set<import('node:http').ServerResponse>();
const avisar = (evento: string, dados: unknown) => { for (const r of abertas) r.write(`event: ${evento}\ndata: ${JSON.stringify(dados)}\n\n`); };
const guardados = new Map<number, { mime: string; bytes: Buffer }>();
const envios = new Map<string, number>();
// A médica que testa a própria área. A API manda de propósito uma consulta de um colega: o painel não pode mostrar.
const DELA = '+5561900006666';
const feitoPelaMedica: unknown[] = [];
let presencaDela: string | null = null;
const daMedica = (id: string, dia: string, de: string, ate: string, nome: string, medico = 'principal') => ({ google_event_id: id, inicio: `${dia}T${de}:00.000-03:00`, fim: `${dia}T${ate}:00.000-03:00`, status: 'agendada', medico_id: medico, medico_nome: 'x', paciente: { telefone: DELA, nome }, confirmada_em: null, lembrete_enviado_em: null, marcada_em: `${dia}T00:00:00.000-03:00`, presenca: id === 'dela' ? presencaDela : null });
const arquivoDela = (nome: string, mime: string) => ({ arquivo: { nome, mime, tamanho: 3, duracao: null, legenda: null } });
let desligado = false;
let leituras = 0;
createServer((req, res) => {
  const responder = (status: number, corpo: unknown) => res.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(corpo));
  if (req.url === '/pronta') return responder(200, {});
  if (req.url === '/chegou-mensagem') { vivas.push(msg(vivas.length + 1, 'paciente', `Mensagem ${vivas.length + 1}`)); avisar('conversa', { telefone: VIVA }); return responder(200, {}); }
  if (req.url === '/feito-pela-medica') return responder(200, feitoPelaMedica);
  if (req.url === '/pedidos-de-medico') return responder(200, pedidosDeMedico);
  if (req.headers.authorization !== `Bearer ${TOKEN}`) return responder(401, { message: 'Unauthorized' });
  if (!req.headers['x-gestao-usuario']) return responder(400, { message: 'falta usuario' });
  if (req.url === '/gestao/v1/eventos') {
    abertas.add(res);
    res.on('close', () => abertas.delete(res));
    return void res.writeHead(200, { 'content-type': 'text/event-stream' }).write(': ping\n\n');
  }
  if (req.url === '/gestao/v1/clinica') return responder(200, CLINICA);
  const rota = new URL(req.url!, 'http://x');
  const data = rota.searchParams.get('data') ?? rota.searchParams.get('de') ?? '';
  if (rota.pathname === '/gestao/v1/agenda' && data === '2025-02-04') {
    const x = { google_event_id: 'antiga', inicio: `${data}T09:00:00.000-03:00`, fim: `${data}T09:40:00.000-03:00`, status: 'agendada', medico_id: 'saiu', medico_nome: 'Dr. Que Saiu', paciente: { telefone: '+5561900007777', nome: 'Paciente Antigo' }, confirmada_em: null, lembrete_enviado_em: null, marcada_em: `${data}T08:00:00.000-03:00`, presenca: null };
    return responder(200, { de: data, ate: data, consultas: [x], bloqueios: [] });
  }
  if (rota.pathname.startsWith('/gestao/v1/medicos')) {
    const id = rota.pathname.split('/')[4];
    if (req.method === 'GET') return responder(200, { itens: MEDICOS, padrao: { duracao_minutos: 40, intervalo_minutos: 10, valores: '', horarios: CLINICA.medicos[0]!.horarios }, nao_atende: 'Emergências', email_da_agenda: 'clara@testes.example' });
    let corpo = '';
    return void req.on('data', (x) => (corpo += x)).on('end', () => {
      const dados = JSON.parse(corpo || '{}');
      pedidosDeMedico.push([req.method, rota.pathname.replace('/gestao/v1', ''), dados]);
      if (dados.calendar_id) return responder(422, { codigo: 'agenda_sem_acesso', mensagem: 'Não consegui acessar essa agenda. Compartilhe-a com clara@testes.example.' });
      const m = req.method === 'POST' && !id ? { ...VAZIO, id: 'novo' } : MEDICOS.find((x) => x.id === id)!;
      Object.assign(m, dados);
      if (!id) MEDICOS.push(m);
      responder(id ? 200 : 201, m);
    });
  }
  if (req.headers['x-gestao-usuario'] === 'medica@testes.example') {
    const caminho = rota.pathname.replace('/gestao/v1', '');
    if (req.method !== 'GET') {
      let corpo = '';
      return void req.on('data', (x) => (corpo += x)).on('end', () => {
        const dados = JSON.parse(corpo || '{}');
        feitoPelaMedica.push([req.method, caminho + rota.search, dados]);
        if ('presenca' in dados) presencaDela = dados.presenca;
        responder(200, caminho === '/bloqueios' ? { id: 'novo', medicos_afetados: ['principal'], consultas_no_periodo: 2 } : { ok: true });
      });
    }
    if (caminho === '/agenda') {
      const bloqueio = (id: string, titulo: string, mais = {}) => ({ id, medico_id: 'principal', titulo, inicio: `${data}T00:00:00.000-03:00`, fim: `${data}T23:59:00.000-03:00`, dia_inteiro: false, da_clinica: false, removivel: true, ...mais });
      return responder(200, { de: data, ate: data, consultas: [daMedica('dela', data, '00:00', '23:59', 'Paciente Dela'), daMedica('alheia', data, '08:00', '09:00', 'Paciente Alheio', 'outro')], bloqueios: [bloqueio('meu', 'Curso'), bloqueio('geral', 'Feriado da clínica', { da_clinica: true })] });
    }
    if (caminho.endsWith('/arquivo')) return void res.writeHead(200, { 'content-type': 'application/pdf' }).end('pdf');
    if (caminho.startsWith('/conversas/')) {
      const dela = caminho.endsWith(DELA.slice(1));
      return responder(200, {
        telefone: `+${caminho.split('/')[2]}`, paciente: { nome: 'Paciente Dela', triagem_status: 'aprovada', triagem_resumo: 'Quer emagrecer com saúde.', consentimento_lgpd_em: null, cadastrado_em: '2027-01-04T09:00:00.000-03:00' },
        pausada: false, pausada_ate: null, clara_respondendo: false,
        mensagens: [msg(11, 'paciente', 'segredo contado à recepção'), msg(12, 'paciente', '', arquivoDela('exame.pdf', 'application/pdf')), msg(13, 'paciente', 'o que falou no áudio', arquivoDela('voz.ogg', 'audio/ogg')), msg(14, 'equipe', '', arquivoDela('recibo.pdf', 'application/pdf'))],
        consultas: dela ? [{ ...daMedica('dela', '2027-01-04', '00:00', '23:59', 'x') }] : [],
      });
    }
  }
  if (rota.pathname === '/gestao/v1/agenda') return data === '2030-01-01' ? responder(500, { message: 'x' }) : responder(200, { de: data, ate: data, consultas: [], bloqueios: [] });
  if (rota.pathname === '/gestao/v1/horarios')
    return responder(200, { data, horarios: ['09:00', '10:00', '11:00'].filter((h) => !(pego && h === '09:00')).map((h) => ({ inicio: `${data}T${h}:00.000-03:00`, rotulo: h })) });
  if (req.headers['x-gestao-usuario'] === 'vivo@testes.example' && rota.pathname.startsWith('/gestao/v1/conversas')) {
    const pausada = vivas.some((m) => m.autor === 'equipe');
    const pausa = { pausada, pausada_ate: pausada ? new Date(Date.now() + 1_800_000).toISOString() : null };
    const reenvio = /\/mensagens\/(\d+)\/reenviar$/.exec(rota.pathname);
    if (reenvio) {
      const m = vivas.find((x) => x.id === Number(reenvio[1]))!;
      Object.assign(m, { situacao: 'entregue', motivo: null });
      avisar('conversa', { telefone: VIVA });
      return responder(202, m);
    }
    const arquivo = /\/mensagens\/(\d+)\/arquivo$/.exec(rota.pathname);
    if (arquivo) {
      const g = guardados.get(Number(arquivo[1]));
      return g ? void res.writeHead(200, { 'content-type': g.mime }).end(g.bytes) : responder(404, { codigo: 'arquivo_nao_encontrado', mensagem: 'x' });
    }
    if (rota.pathname.endsWith('/anexos')) {
      const partes: Buffer[] = [];
      return void req.on('data', (x: Buffer) => partes.push(x)).on('end', async () => {
        const f = await new Response(Buffer.concat(partes), { headers: { 'content-type': req.headers['content-type']! } }).formData();
        const a = f.get('arquivo') as File;
        const id = vivas.length + 1;
        guardados.set(id, { mime: a.type, bytes: Buffer.from(await a.arrayBuffer()) });
        const legenda = String(f.get('legenda')) || null;
        const voz = f.get('voz') === 'true';
        if (voz && legenda) return responder(422, { codigo: 'arquivo_recusado', mensagem: 'Mensagem de voz não leva legenda. Mande o texto numa mensagem separada.' });
        vivas.push(msg(id, 'equipe', legenda ?? '', { origem: 'painel', usuario: 'vivo@testes.example', situacao: 'enviada', tipo: a.type.startsWith('audio/') ? 'audio' : 'outro', arquivo: { nome: a.name, mime: a.type, tamanho: a.size, duracao: null, legenda } }));
        responder(202, vivas.at(-1));
        avisar('conversa', { telefone: VIVA });
      });
    }
    if (req.method === 'POST') {
      let corpo = '';
      return void req.on('data', (x) => (corpo += x)).on('end', () => {
        const { texto, id_cliente } = JSON.parse(corpo);
        // "desligado" cai uma vez, como quando o WhatsApp da clínica perde a ligação.
        if (texto === 'desligado' && !desligado) { desligado = true; return responder(503, { codigo: 'whatsapp_desconectado', mensagem: 'O WhatsApp da clínica está desligado.' }); }
        let id = envios.get(id_cliente);
        if (!id) {
          id = vivas.length + 1;
          envios.set(id_cliente, id);
          vivas.push(msg(id, 'equipe', texto, { origem: 'painel', usuario: 'vivo@testes.example', situacao: texto === 'recusada' ? 'falhou' : 'enviando', motivo: texto === 'recusada' ? 'O WhatsApp não aceitou.' : null }));
        }
        responder(202, vivas.find((m) => m.id === id));
        avisar('conversa', { telefone: VIVA });
      });
    }
    if (rota.pathname !== '/gestao/v1/conversas') {
      const antes = Number(rota.searchParams.get('antes_de') ?? Infinity);
      return responder(200, { telefone: VIVA, paciente: null, ...pausa, clara_respondendo: false, mensagens: vivas.filter((m) => m.id < antes).slice(-Number(rota.searchParams.get('limite') ?? 100)), consultas: [] });
    }
    return responder(200, { itens: [{ telefone: VIVA, nome: null, triagem_status: null, ...pausa, aguardando_equipe: false, ultima_mensagem: vivas.at(-1), ultima_mensagem_em: vivas.at(-1)!.em, mensagens: vivas.length, proxima_consulta: null }] });
  }
  if (rota.pathname === '/gestao/v1/conversas') return responder(200, { itens: [] });
  if (req.headers['x-gestao-usuario'] === 'lgpd@testes.example') {
    const [, , , recurso, id] = rota.pathname.split('/');
    if (recurso === 'privacidade' && req.method === 'GET') return responder(200, { itens: PEDIDOS.filter((p) => !p.atendido_em || rota.searchParams.get('abertos') === 'false') });
    if (recurso === 'conversas' && id) {
      if (excluidos.has(id)) return responder(404, { codigo: 'conversa_nao_encontrada', mensagem: 'Nada registrado para esse telefone.' });
      return responder(200, { telefone: `+${id}`, paciente: null, pausada: false, pausada_ate: null, clara_respondendo: false, mensagens: [msg(1, 'paciente', 'Oi')], consultas: [] });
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
