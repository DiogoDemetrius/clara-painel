import { beforeEach, describe, expect, it } from 'vitest';
import { abrirBanco, type Banco } from '@/servidor/banco';
import { conferirSenha, gerarHash, senhaProvisoria } from '@/servidor/senha';
import { DURACAO_SESSAO, Usuarios } from '@/servidor/usuarios';

let db: Banco;
let u: Usuarios;
let agora: number;
beforeEach(() => {
  agora = 1_000_000_000;
  db = abrirBanco(':memory:');
  u = new Usuarios(db, () => agora);
});
const ana = () => u.criar({ nome: 'Ana', email: 'Ana@Clinica.com', perfil: 'admin' });

describe('senha', () => {
  it('Argon2id com sal próprio', async () => {
    const [a, b] = await Promise.all([gerarHash('segredo longo'), gerarHash('segredo longo')]);
    expect(a).toMatch(/^\$argon2id\$v=19\$m=65536,t=3,p=1\$/);
    expect(a).not.toBe(b);
    expect(await conferirSenha('segredo longo', a)).toBe(true);
    expect(await conferirSenha('segredo longa', a)).toBe(false);
    expect(await conferirSenha('x', 'lixo')).toBe(false);
    expect(senhaProvisoria()).toMatch(/^([a-z2-9]{4}-){3}[a-z2-9]{4}$/);
  });
});

describe('entrada e sessão', () => {
  it('entra, reconhece a sessão e sai; o banco não guarda senha nem token', async () => {
    const { senha } = await ana();
    const r = await u.entrar(' ANA@clinica.com ', senha, '1.1.1.1');
    if (!r.ok) throw new Error('deveria entrar');
    expect(u.daSessao(r.token)).toMatchObject({ email: 'ana@clinica.com', perfil: 'admin', trocarSenha: true });
    const tudo = JSON.stringify([db.prepare('SELECT * FROM usuarios').all(), db.prepare('SELECT * FROM sessoes').all()]);
    expect(tudo).not.toContain(senha);
    expect(tudo).not.toContain(r.token);
    u.encerrar(r.token);
    expect(u.daSessao(r.token)).toBeUndefined();
  });
  it('a sessão vence', async () => {
    const { usuario } = await ana();
    const t = u.abrirSessao(usuario.id);
    agora += DURACAO_SESSAO - 1;
    expect(u.daSessao(t)).toBeDefined();
    agora += 1;
    expect(u.daSessao(t)).toBeUndefined();
  });
  it('bloqueia depois de 5 erros, mesmo simultâneos, e libera em 15 minutos', async () => {
    const { senha } = await ana();
    const r = await Promise.all(Array.from({ length: 8 }, () => u.entrar('ana@clinica.com', 'errada', '1.1.1.1')));
    expect(r.filter((x) => !x.ok && x.motivo === 'invalido')).toHaveLength(5);
    expect(await u.entrar('ana@clinica.com', senha, '1.1.1.1')).toEqual({ ok: false, motivo: 'bloqueado' });
    expect((await u.entrar('ana@clinica.com', senha, '2.2.2.2')).ok).toBe(true);
    agora += 15 * 60_000 + 1;
    expect((await u.entrar('ana@clinica.com', senha, '1.1.1.1')).ok).toBe(true);
  });
  it('conta inexistente responde igual a senha errada', async () => {
    expect(await u.entrar('ninguem@clinica.com', 'x', '1.1.1.1')).toEqual({ ok: false, motivo: 'invalido' });
  });
});

describe('equipe', () => {
  it('trocar a senha derruba as outras sessões', async () => {
    const { usuario, senha } = await ana();
    const velha = u.abrirSessao(usuario.id);
    await expect(u.trocarSenha(usuario.id, 'errada', 'cafe com leite')).rejects.toThrow('não confere');
    await expect(u.trocarSenha(usuario.id, senha, 'curta')).rejects.toThrow('10');
    const nova = await u.trocarSenha(usuario.id, senha, 'cafe com leite');
    expect(u.daSessao(velha)).toBeUndefined();
    expect(u.daSessao(nova)).toMatchObject({ trocarSenha: false });
  });
  it('não deixa a clínica sem administrador', async () => {
    const { usuario } = await ana();
    expect(() => u.definirAtivo(usuario.id, false)).toThrow('administrador');
    expect(() => u.definirPerfil(usuario.id, 'recepcao')).toThrow('administrador');
    expect(u.listar()[0]).toMatchObject({ ativo: true, perfil: 'admin' });
    await u.criar({ nome: 'Bia', email: 'bia@clinica.com', perfil: 'admin' });
    u.definirPerfil(usuario.id, 'recepcao');
    expect(u.listar().find((x) => x.id === usuario.id)!.perfil).toBe('recepcao');
  });
  it('desativar ou gerar nova senha encerra o acesso na hora', async () => {
    await ana();
    const { usuario: b, senha } = await u.criar({ nome: 'Bia', email: 'bia@clinica.com', perfil: 'recepcao' });
    const t1 = u.abrirSessao(b.id);
    await u.novaSenhaProvisoria(b.id);
    expect(u.daSessao(t1)).toBeUndefined();
    expect((await u.entrar(b.email, senha, 'x')).ok).toBe(false);
    const t2 = u.abrirSessao(b.id);
    u.definirAtivo(b.id, false);
    expect(u.daSessao(t2)).toBeUndefined();
  });
  it('recusa e-mail repetido', async () => {
    await ana();
    await expect(ana()).rejects.toThrow('Já existe');
  });
});
