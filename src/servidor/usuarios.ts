import { createHash, randomBytes } from 'node:crypto';
import { emailValido, type Perfil, problemaDaSenha, type Usuario } from '../dominio/equipe.ts';
import { type Banco, transacao } from './banco.ts';
import { conferirSenha, gerarHash, senhaProvisoria } from './senha.ts';

const MIN = 60_000;
export const DURACAO_SESSAO = 12 * 60 * MIN;
const JANELA = 15 * MIN;
/** Por conta e endereço, por conta (vários endereços) e por endereço (várias contas). */
const LIMITES = { par: 5, conta: 20, ip: 30 };

type Linha = { id: number; nome: string; email: string; perfil: Perfil; ativo: number; medico_id: string | null; trocar_senha: number; senha_hash: string };
const usuario = (l: Linha): Usuario => ({
  id: l.id,
  nome: l.nome,
  email: l.email,
  perfil: l.perfil,
  ativo: !!l.ativo,
  medicoId: l.medico_id,
  trocarSenha: !!l.trocar_senha,
});
const resumo = (v: string) => createHash('sha256').update(v).digest('hex');

export class ErroDeUso extends Error {}
/** A recepção não atende; o médico precisa dizer quem é. */
function medicoDo(perfil: Perfil, medicoId: string | null | undefined) {
  if (perfil === 'medico' && !medicoId) throw new ErroDeUso('Escolha quem é na lista de médicos.');
  return perfil === 'recepcao' ? null : medicoId || null;
}
export type Entrada = { ok: true; token: string; usuario: Usuario } | { ok: false; motivo: 'invalido' | 'bloqueado' };

let hashFalso: Promise<string> | undefined;

/** Usuários, sessões e limite de tentativas de login. */
export class Usuarios {
  private readonly db: Banco;
  private readonly agora: () => number;
  constructor(db: Banco, agora: () => number = Date.now) {
    this.db = db;
    this.agora = agora;
  }

  private linha(sql: string, ...p: (string | number)[]) {
    return this.db.prepare(sql).get(...p) as Linha | undefined;
  }
  private rodar(sql: string, ...p: (string | number | null)[]) {
    return Number(this.db.prepare(sql).run(...p).changes);
  }

  listar(): Usuario[] {
    return (this.db.prepare('SELECT * FROM usuarios ORDER BY ativo DESC, nome COLLATE NOCASE').all() as Linha[]).map(usuario);
  }

  async criar(d: { nome: string; email: string; perfil: Perfil; medicoId?: string | null; senha?: string; trocarSenha?: boolean }) {
    const nome = d.nome.trim();
    const email = d.email.trim().toLowerCase();
    if (!nome || nome.length > 80) throw new ErroDeUso('Informe o nome, com até 80 caracteres.');
    if (!emailValido(email)) throw new ErroDeUso('Confira o e-mail.');
    if (this.linha('SELECT * FROM usuarios WHERE email = ?', email)) throw new ErroDeUso('Já existe alguém com esse e-mail.');
    const medicoId = medicoDo(d.perfil, d.medicoId);
    const senha = d.senha ?? senhaProvisoria();
    const hash = await gerarHash(senha);
    try {
      this.rodar(
        'INSERT INTO usuarios (nome, email, senha_hash, perfil, medico_id, trocar_senha, criado_em) VALUES (?,?,?,?,?,?,?)',
        nome, email, hash, d.perfil, medicoId, (d.trocarSenha ?? true) ? 1 : 0, this.agora(),
      );
    } catch (e) {
      if (/UNIQUE/.test((e as Error).message)) throw new ErroDeUso('Já existe alguém com esse e-mail.');
      throw e;
    }
    return { usuario: usuario(this.linha('SELECT * FROM usuarios WHERE email = ?', email)!), senha };
  }

  // ---- Entrada e sessão ----

  async entrar(emailDigitado: string, senha: string, ip: string): Promise<Entrada> {
    const email = emailDigitado.trim().toLowerCase().slice(0, 200);
    const chaves = [
      [`par:${resumo(`${email}|${ip}`)}`, LIMITES.par],
      [`conta:${resumo(email)}`, LIMITES.conta],
      [`ip:${resumo(ip)}`, LIMITES.ip],
    ] as const;
    const agora = this.agora();
    this.rodar('DELETE FROM tentativas WHERE em < ?', agora - JANELA);
    const total = (c: string) => (this.db.prepare('SELECT count(*) AS n FROM tentativas WHERE chave = ?').get(c) as { n: number }).n;
    if (chaves.some(([c, max]) => total(c) >= max)) return { ok: false, motivo: 'bloqueado' };
    // Conta antes de conferir a senha: pedidos simultâneos não passam do limite.
    for (const [c] of chaves) this.rodar('INSERT INTO tentativas (chave, em) VALUES (?,?)', c, agora);

    const l = this.linha('SELECT * FROM usuarios WHERE email = ? AND ativo = 1', email);
    // Mesmo custo com ou sem conta: o tempo de resposta não revela quem tem cadastro.
    hashFalso ??= gerarHash(randomBytes(16).toString('hex'));
    const certa = await conferirSenha(senha.slice(0, 200), l?.senha_hash ?? (await hashFalso));
    if (!l || !certa) return { ok: false, motivo: 'invalido' };

    this.rodar('DELETE FROM tentativas WHERE chave IN (?,?)', chaves[0][0], chaves[1][0]);
    return { ok: true, token: this.abrirSessao(l.id), usuario: usuario(l) };
  }

  /** O token só existe no cookie; o banco guarda o resumo dele. */
  abrirSessao(id: number) {
    const token = randomBytes(32).toString('base64url');
    this.rodar('DELETE FROM sessoes WHERE expira_em < ?', this.agora());
    this.rodar('INSERT INTO sessoes (token_hash, usuario_id, expira_em) VALUES (?,?,?)', resumo(token), id, this.agora() + DURACAO_SESSAO);
    return token;
  }

  daSessao(token: string): Usuario | undefined {
    const l = this.linha(
      `SELECT u.* FROM sessoes s JOIN usuarios u ON u.id = s.usuario_id
        WHERE s.token_hash = ? AND s.expira_em > ? AND u.ativo = 1`,
      resumo(token), this.agora(),
    );
    return l && usuario(l);
  }

  encerrar(token: string) {
    this.rodar('DELETE FROM sessoes WHERE token_hash = ?', resumo(token));
  }

  // ---- Conta e equipe ----

  /** Troca a própria senha, derruba as sessões abertas e devolve um token novo. */
  async trocarSenha(id: number, atual: string, nova: string) {
    const l = this.linha('SELECT * FROM usuarios WHERE id = ? AND ativo = 1', id);
    if (!l || !(await conferirSenha(atual.slice(0, 200), l.senha_hash))) throw new ErroDeUso('A senha atual não confere.');
    const problema = problemaDaSenha(nova, l.email);
    if (problema) throw new ErroDeUso(problema);
    if (nova === atual) throw new ErroDeUso('Escolha uma senha diferente da atual.');
    const hash = await gerarHash(nova);
    return transacao(this.db, () => {
      this.rodar('UPDATE usuarios SET senha_hash = ?, trocar_senha = 0 WHERE id = ?', hash, id);
      this.rodar('DELETE FROM sessoes WHERE usuario_id = ?', id);
      return this.abrirSessao(id);
    });
  }

  async novaSenhaProvisoria(id: number) {
    const senha = senhaProvisoria();
    const hash = await gerarHash(senha);
    transacao(this.db, () => {
      if (!this.rodar('UPDATE usuarios SET senha_hash = ?, trocar_senha = 1 WHERE id = ?', hash, id)) throw new ErroDeUso('Pessoa não encontrada.');
      this.rodar('DELETE FROM sessoes WHERE usuario_id = ?', id);
    });
    return senha;
  }

  definirPerfil(id: number, perfil: Perfil, medicoId?: string | null) {
    const m = medicoDo(perfil, medicoId);
    this.mudar(() => this.rodar('UPDATE usuarios SET perfil = ?, medico_id = ? WHERE id = ?', perfil, m, id));
  }

  definirAtivo(id: number, ativo: boolean) {
    this.mudar(() => {
      if (!ativo) this.rodar('DELETE FROM sessoes WHERE usuario_id = ?', id);
      return this.rodar('UPDATE usuarios SET ativo = ? WHERE id = ?', ativo ? 1 : 0, id);
    });
  }

  /** Desfaz a mudança se a clínica ficar sem administrador. */
  private mudar(fn: () => number) {
    transacao(this.db, () => {
      if (!fn()) throw new ErroDeUso('Pessoa não encontrada.');
      const { n } = this.db.prepare("SELECT count(*) AS n FROM usuarios WHERE perfil = 'admin' AND ativo = 1").get() as { n: number };
      if (!n) throw new ErroDeUso('A clínica precisa de pelo menos um administrador ativo.');
    });
  }
}
