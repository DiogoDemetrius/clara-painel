import type { Clinica, Expediente, Medico } from '@/dominio/clinica';
import type { FonteDeDados } from './fonte';

// Tudo aqui é inventado: nenhuma clínica, médico ou paciente real.
const dia = (inicio: string, fim: string): Expediente => ({ inicio, fim, almoco: { inicio: '12:00', fim: '13:00' } });
const semana = (e: Expediente, sab: Expediente | null = null): Medico['horarios'] => ({ seg: e, ter: e, qua: e, qui: e, sex: e, sab, dom: null });

const CLINICA: Clinica = {
  nome: 'Clínica Aurora',
  fuso: 'America/Sao_Paulo',
  equipe_humana: true,
  pausa_automatica_minutos: 60,
  prazo_cancelamento_horas: 24,
  antecedencia_minima_horas: 2,
  janela_agendamento_dias: 60,
  lembretes: { ativos: true, horas_antes: 24 },
  medicos: [
    { id: 'dermatologia', nome: 'Dra. Helena Prado', especialidade: 'Dermatologia', duracao_minutos: 30, horarios: semana(dia('08:00', '18:00')) },
    { id: 'cardiologia', nome: 'Dr. Caio Menezes', especialidade: 'Cardiologia', duracao_minutos: 50, horarios: semana(dia('08:00', '17:00')) },
    {
      id: 'pediatria', nome: 'Dra. Lívia Nakamura', especialidade: 'Pediatria', duracao_minutos: 30,
      horarios: semana(dia('08:00', '18:00'), { inicio: '08:00', fim: '12:00', almoco: null }),
    },
    { id: 'ortopedia', nome: 'Dr. Otávio Reis', especialidade: 'Ortopedia', duracao_minutos: 40, horarios: { ...semana(dia('09:00', '18:00')), qua: null } },
  ],
};

export class DadosDeDemonstracao implements FonteDeDados {
  async clinica() {
    return structuredClone(CLINICA);
  }
}

export const EQUIPE_DEMO = [
  { nome: 'Renata Lima', email: 'renata@clinica-aurora.example', perfil: 'recepcao' },
  { nome: 'Marcelo Tavares', email: 'marcelo@clinica-aurora.example', perfil: 'admin' },
  { nome: 'Júlia Andrade', email: 'julia@clinica-aurora.example', perfil: 'recepcao' },
] as const;
