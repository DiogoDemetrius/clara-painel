import type { Clinica } from '@/dominio/clinica';

/** O que as telas podem pedir. Há duas versões: a API de gestão e a demonstração. */
export interface FonteDeDados {
  clinica(): Promise<Clinica>;
}
