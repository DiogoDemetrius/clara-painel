import { type Consulta, dataDe, diaPorExtenso, horaDe } from '@/dominio/agenda';
import { type Medico, nomeDoMedico } from '@/dominio/clinica';
import type { Mensagem, TipoDePedido } from '@/dominio/conversas';

// Conversas inventadas, no jeito de falar da Clara. Combinam com a agenda da demonstração.
export type Fala = { em: number; paciente: string; clara: string };
type Par = [paciente: string, clara: string];

const MIN = 60_000;
/** A última fala termina em `fim`; as anteriores vêm antes, com dois minutos entre elas. */
const ate = (fim: number, pares: Par[]): Fala[] => pares.map(([paciente, clara], i) => ({ em: fim - (pares.length - 1 - i) * 2 * MIN, paciente, clara }));

const MOTIVOS: Record<string, [fala: string, resumo: string][]> = {
  dermatologia: [['Tô com umas manchas no rosto que apareceram no verão', 'Manchas no rosto desde o verão. Primeira consulta.'], ['É pra ver uma acne que não melhora', 'Acne persistente. Quer avaliação.'], ['Apareceu uma alergia no meu pescoço', 'Alergia no pescoço há três meses. Sem tratamento até agora.'], ['Tenho uma pinta nas costas que mudou de cor', 'Pinta nas costas que mudou de cor. Quer uma revisão.'], ['Tô com uma coceira no braço que vai e volta', 'Coceira no braço, vai e volta há duas semanas.']],
  cardiologia: [['Meu clínico pediu uma avaliação do coração antes de uma cirurgia', 'Avaliação cardiológica antes de cirurgia, a pedido do clínico.'], ['Quero fazer um check-up, minha pressão anda alta', 'Check-up. Relata pressão alta.']],
  pediatria: [['É a consulta de rotina da minha filha, ela tem 4 anos', 'Consulta de rotina, criança de 4 anos.'], ['Meu filho tá com tosse faz uns dias', 'Criança com tosse há alguns dias.']],
  ortopedia: [['Dor no joelho quando subo escada', 'Dor no joelho ao subir escadas.'], ['Machuquei o ombro na academia, já faz um mês', 'Dor no ombro há um mês, após treino.']],
};
const primeiro = (nome: string) => nome.split(' ')[0]!;
const comArtigo = (m: Medico) => `${m.nome.startsWith('Dra') ? 'a' : 'o'} ${nomeDoMedico(m)}`;
const quando = (iso: string) => `${diaPorExtenso(dataDe(iso))}, às ${horaDe(iso)}`;
const saudar = (iso: string) => { const h = Number(iso.slice(11, 13)); return h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'; };

export const motivoDe = (medicoId: string, i: number) => { const m = MOTIVOS[medicoId] ?? MOTIVOS.dermatologia!; return m[i % m.length]!; };

export function falasDaMarcacao(nome: string, i: number, clinica: string, m: Medico, c: Pick<Consulta, 'inicio' | 'marcada_em'>): Fala[] {
  return ate(Date.parse(c.marcada_em), [
    [['Oi! Queria marcar uma consulta', 'Olá, tudo bem?\nVocês têm horário essa semana?', 'Oi, me indicaram a clínica. Como faço pra marcar?'][i % 3]!, `${saudar(c.marcada_em)}! Aqui é a Clara, da ${clinica}. Claro, te ajudo com isso. Qual é o motivo da consulta?`],
    [motivoDe(m.id, i)[0], `Entendi, obrigada por contar. Quem cuida disso aqui é ${comArtigo(m)}, de ${m.especialidade.toLowerCase()}. Pra eu fazer o cadastro, qual é o seu nome completo?`],
    [nome, `Prazer, ${primeiro(nome)}! Tenho *${quando(c.inicio)}*. Fica bom pra você?`],
    [['Fica ótimo', 'Pode ser sim!', 'Perfeito, pode marcar'][i % 3]!, `Prontinho! A consulta com ${comArtigo(m)} ficou marcada para *${quando(c.inicio)}*.\n\nPosso guardar um resumo do nosso atendimento para agilizar da próxima vez?`],
    ['Pode', 'Obrigada! Se precisar de algo até lá, é só me chamar por aqui.'],
  ]);
}

export function falasDoLembrete(nome: string, i: number, clinica: string, m: Medico, c: Pick<Consulta, 'inicio' | 'lembrete_enviado_em' | 'confirmada_em'>): Fala[] {
  if (!c.lembrete_enviado_em) return [];
  const r: Fala[] = [{
    em: Date.parse(c.lembrete_enviado_em), paciente: '[lembrete automático da clínica]',
    clara: `Oi, ${primeiro(nome)}! Aqui é a Clara, da ${clinica}. Passando para lembrar da sua consulta com ${comArtigo(m)}: ${quando(c.inicio)}. Você confirma sua presença? Se precisar remarcar, é só me avisar por aqui.`,
  }];
  if (c.confirmada_em && c.confirmada_em > c.lembrete_enviado_em)
    r.push({ em: Date.parse(c.confirmada_em), paciente: ['Confirmo!', 'Confirmado, estarei aí', 'Sim, vou sim 👍'][i % 3]!, clara: `Perfeito, ${primeiro(nome)}! Presença confirmada. Até lá!` });
  return r;
}

const FOTO = '[foto]';
const ASSUNTOS: ((n: string) => Par[])[] = [
  () => [['Vocês ficam abertos até que horas?', 'Atendemos de segunda a sexta, das 8h às 18h. A pediatria também atende no sábado, das 8h às 12h.'], ['Ótimo, valeu!', 'Por nada! Precisando, é só chamar.']],
  () => [['Preciso levar algum exame?', 'Se você tiver exames recentes, pode levar, sim. Eles ajudam bastante na consulta.'], ['Tenho um de sangue do mês passado', 'Ótimo, leve esse. E chegue uns 10 minutinhos antes, para fazer a ficha com calma.']],
  (n) => [[`${FOTO}olha como ficou hoje`, `Obrigada por enviar, ${n}! O médico vai avaliar isso na consulta.`], ['Tá bom, valeu!', 'Por nada! Até a consulta.']],
  (n) => [['Oi Clara, então, eu saio do trabalho às cinco e o trânsito nesse horário é complicado, se eu chegar uns dez minutinhos depois tem problema?', `Obrigada por avisar, ${n}! Até 10 minutos costuma dar certo. Se passar disso, me chama por aqui que a gente vê outro horário.`]],
  () => [['Vocês atendem por convênio?', 'O atendimento é particular, e a clínica entrega o recibo para você pedir o reembolso ao seu plano.'], ['Entendi', 'Ficou alguma dúvida? Posso ajudar com mais alguma coisa?'], ['Não, era só isso', 'Combinado! Qualquer coisa, é só me chamar.']],
];
export const falasDoAssunto = (nome: string, i: number, fim: number) => ate(fim, ASSUNTOS[i % ASSUNTOS.length]!(primeiro(nome)));

/** Resposta vazia: chegou depois da pausa, e quem responde é a equipe. */
const PESSOA: Par[][] = [
  [['Oi, o recibo da minha última consulta veio com o CPF errado', 'Poxa, sinto muito por isso. Isso é com a recepção, que consegue corrigir o recibo. Posso passar a conversa para a equipe?'], ['Pode sim, por favor', 'Pronto! A equipe já foi avisada e vai continuar o atendimento por aqui.'], ['Obrigada! O CPF certo está no meu cadastro', '']],
  [['Bom dia, eu queria falar com uma pessoa', 'Bom dia! Claro. Já avisei a equipe, que vai continuar o atendimento por aqui.'], ['Tá bom, fico no aguardo', '']],
  [['Preciso de um relatório médico pra entregar no trabalho até amanhã', 'Entendi, e tem prazo curto. Quem cuida dos relatórios é a equipe da recepção. Já avisei, e eles vão continuar o atendimento por aqui.']],
];
export const falasComPessoa = (i: number, fim: number) => ate(fim, PESSOA[i % PESSOA.length]!);

const REGISTRADO = 'e a clínica vai responder em até 15 dias.';
const PEDIDOS: Record<TipoDePedido, (n: string) => Par[]> = {
  exclusao: (n) => [['Oi! Mudei de cidade e não vou mais me consultar aí. Quero que apaguem os meus dados', `Certo, ${n}. Registrei o seu pedido de exclusão, ${REGISTRADO}`], ['Valeu', 'Por nada! Desejo tudo de bom na cidade nova.']],
  acesso: (n) => [['Bom dia. Queria saber que dados meus vocês guardam', `Bom dia, ${n}! Registrei o seu pedido para ver os dados, ${REGISTRADO}`]],
  correcao: (n) => [['Oi, meu sobrenome tá escrito errado no cadastro de vocês', `Obrigada por avisar, ${n}. Registrei o pedido de correção, ${REGISTRADO}`]],
  revogar_consentimento: (n) => [['Não quero mais que guardem o resumo das conversas', `Tudo bem, ${n}. Já parei de guardar, e isso vale a partir de agora. O pedido também ficou registrado para a clínica.`]],
  outro: (n) => [['Tenho uma dúvida sobre os meus dados', `Claro, ${n}. Registrei a sua dúvida, ${REGISTRADO}`]],
};
export const falasDoPedido = (nome: string, tipo: TipoDePedido, fim: number) => ate(fim, PEDIDOS[tipo](primeiro(nome)));

/** Quem ainda não disse o nome. */
export const DESCONHECIDOS: { telefone: string; minutosAtras: number; pares: (clinica: string) => Par[] }[] = [
  { telefone: '+5561900000977', minutosAtras: 3, pares: (c) => [['Oi! Vocês atendem criança?', `Bom dia! Aqui é a Clara, da ${c}. Atendemos, sim: a Dra. Lívia Nakamura é a nossa pediatra. Quer que eu veja um horário?`]] },
  { telefone: '+5561900000984', minutosAtras: 690, pares: (c) => [['Boa noite, desculpa a hora\nVocês fazem implante dentário?', `Boa noite! Aqui é a Clara, da ${c}. Não precisa se desculpar, eu atendo a qualquer hora. Implante dentário a clínica não faz: aqui temos dermatologia, cardiologia, pediatria e ortopedia.`], ['Ah entendi, obrigada', 'Por nada! Se precisar de uma dessas especialidades, é só me chamar.']] },
];
export const falasDoDesconhecido = (d: (typeof DESCONHECIDOS)[number], clinica: string, agora: number) => ate(agora - d.minutosAtras * MIN, d.pares(clinica));

const LEMBRETE = '[lembrete automático da clínica]';
/** Cada linha do paciente é uma mensagem, como no WhatsApp. */
export function mensagensDaFala({ em, paciente, clara }: Fala): (Omit<Mensagem, 'id' | 'em'> & { em: number })[] {
  const nada = { usuario: null, motivo: null, em };
  const lembrete = paciente === LEMBRETE;
  const dele = lembrete ? [] : paciente.split('\n').filter(Boolean).map((t) => ({ ...nada, autor: 'paciente' as const, origem: 'whatsapp' as const, tipo: t.startsWith(FOTO) ? ('imagem' as const) : ('texto' as const), texto: t.replace(FOTO, ''), situacao: null }));
  return clara ? [...dele, { ...nada, autor: lembrete ? 'sistema' : 'clara', origem: 'automatico', tipo: 'texto', texto: clara, situacao: 'lida' }] : dele;
}
export const DA_EQUIPE = 'Oi! Aqui é a Renata, da recepção. Já pedi o relatório para o médico e te mando ainda hoje, tá?';
/** O que o paciente responde à equipe na demonstração. */
export const RESPOSTAS = ['Ah, que bom! Valeu pela ajuda', 'Perfeito, combinado então', 'Tá ótimo, valeu por avisar!'];
export const AO_VIVO = { paciente: 'Quero sim! De preferência de manhã', clara: 'Ótimo! De manhã a Dra. Lívia atende a partir das 8h. Para eu ver os horários, qual é o nome completo da criança?' };
