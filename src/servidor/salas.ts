import { randomBytes } from 'node:crypto';
import { abrirBanco } from './banco';
import { DadosDeDemonstracao, EQUIPE_DEMO } from './dados/demo';
import { Usuarios } from './usuarios';

/** Quem visita a demonstração mexe só na própria cópia da clínica, que vive na memória. */
type Sala = { usuarios: Usuarios; demo?: DadosDeDemonstracao; versao?: string };

function equipe() {
  const db = abrirBanco(':memory:');
  // Senha que nunca confere: na demonstração só se entra pelos botões.
  const inserir = db.prepare("INSERT INTO usuarios (nome, email, senha_hash, perfil, medico_id, trocar_senha, criado_em) VALUES (?,?,'nenhuma',?,?,0,?)");
  for (const p of EQUIPE_DEMO) inserir.run(p.nome, p.email, p.perfil, p.medicoId ?? null, Date.now());
  return new Usuarios(db);
}

export class Salas {
  private readonly salas = new Map<string, Sala>();
  private readonly maximo: number;
  constructor(maximo = 60) {
    this.maximo = maximo;
  }

  /** Cheio, fecha a que está parada há mais tempo. */
  abrir() {
    if (this.salas.size >= this.maximo) this.salas.delete(this.salas.keys().next().value!);
    const id = randomBytes(16).toString('base64url');
    this.salas.set(id, { usuarios: equipe() });
    return id;
  }
  fechar(id: string) {
    this.salas.delete(id);
  }
  usuarios(id: string | undefined) {
    return this.usar(id)?.usuarios;
  }
  /** `versao` muda a cada dia: a agenda recomeça cheia e os prazos não envelhecem. */
  dados(id: string | undefined, versao: string) {
    const s = this.usar(id);
    if (!s) return new DadosDeDemonstracao();
    if (!s.demo || s.versao !== versao) Object.assign(s, { demo: new DadosDeDemonstracao(), versao });
    return s.demo!;
  }

  private usar(id: string | undefined) {
    const s = id === undefined ? undefined : this.salas.get(id);
    if (s) { this.salas.delete(id!); this.salas.set(id!, s); }
    return s;
  }
}
