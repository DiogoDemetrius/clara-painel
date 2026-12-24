// Faz o papel da API de gestão nos testes de tela. Só aceita o token de teste.
import { createServer } from 'node:http';

const TOKEN = 'token-so-dos-testes';
const e = { inicio: '08:00', fim: '18:00', almoco: { inicio: '12:00', fim: '13:00' } };
const CLINICA = {
  nome: 'Clínica dos Testes', fuso: 'America/Sao_Paulo', equipe_humana: false, pausa_automatica_minutos: 30, prazo_cancelamento_horas: 24,
  antecedencia_minima_horas: 2, janela_agendamento_dias: 30, lembretes: { ativos: true, horas_antes: 24 },
  medicos: [{ id: 'principal', nome: '', especialidade: 'Nutrologia', duracao_minutos: 40, horarios: { seg: e, ter: e, qua: e, qui: e, sex: e, sab: null, dom: null } }],
};
createServer((req, res) => {
  const responder = (status: number, corpo: unknown) => res.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(corpo));
  if (req.url === '/pronta') return responder(200, {});
  if (req.headers.authorization !== `Bearer ${TOKEN}`) return responder(401, { message: 'Unauthorized' });
  if (!req.headers['x-gestao-usuario']) return responder(400, { message: 'falta usuario' });
  if (req.url === '/gestao/v1/clinica') return responder(200, CLINICA);
  responder(404, { message: 'Not Found' });
}).listen(3111, '127.0.0.1');
