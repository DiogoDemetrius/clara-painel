import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { Salas } from '@/servidor/salas';

const arquivos = (pasta: string): string[] => readdirSync(pasta, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? arquivos(join(pasta, e.name)) : [join(pasta, e.name)]));
const ler = (f: string) => readFileSync(f, 'utf8');
const doPainel = arquivos('src/app/(painel)');

describe('proteção', () => {
  it('toda página do painel confere o login', () => {
    const paginas = doPainel.filter((f) => /\/(page|layout)\.tsx$/.test(f));
    expect(paginas.length).toBeGreaterThan(8);
    for (const f of paginas) expect(ler(f), f).toMatch(/await exigir(Sessao|Admin|Medico|Login)\(\)/);
    for (const r of ['equipe', 'medicos', 'alertas', 'auditoria']) expect(ler(`src/app/(painel)/${r}/page.tsx`), r).toContain('await exigirAdmin()');
  });
  it('toda ação do painel confere o login antes de qualquer coisa', () => {
    const acoes = arquivos('src').filter((f) => /^'use server'/.test(ler(f)) && f.includes('(painel)'));
    expect(acoes.length).toBeGreaterThan(3);
    for (const f of acoes)
      for (const [, nome, corpo] of ler(f).matchAll(/export async function (\w+)[^\n]*\{\n([^\n]*)/g)) expect(corpo, `${f}: ${nome}`).toMatch(/return com(Sessao|oAdmin|oMedico)\(/);
  });
  it('o que aceita médico é uma lista curta, e a área dele passa sempre por ela mesma', () => {
    // exigirSessao recusa o médico. Só estes aceitam qualquer login, e cada um limita o que ele vê.
    const abertos = arquivos('src').filter((f) => ler(f).includes('await exigirLogin()') && !f.endsWith('servidor/sessao.ts'));
    expect(abertos.sort()).toEqual(['src/app/(painel)/layout.tsx', 'src/app/api/arquivos/[ref]/[id]/route.ts', 'src/app/api/avisos/route.ts']);
    expect(ler('src/app/api/arquivos/[ref]/[id]/route.ts')).toMatch(/u\.perfil === 'medico' && !\(await podeVerArquivo\(/);
    const doMedico = [...arquivos('src/app/(painel)').filter((f) => /\/(meu-dia|minha-semana|bloquear)\//.test(f)), ...arquivos('src/componentes/medico')];
    expect(doMedico.length).toBeGreaterThan(12);
    for (const f of doMedico) expect(ler(f), f).not.toMatch(/dados\(|exigirSessao|\.telefone|agenda\/acoes|conversas\/acoes/);
    for (const f of doMedico.filter((x) => /\/(page|layout)\.tsx$/.test(x))) expect(ler(f), f).toContain('await exigirMedico()');
  });
  it('só administrador mexe em médicos e na equipe', () => {
    for (const r of ['equipe', 'medicos']) expect(ler(`src/app/(painel)/${r}/acoes.ts`), r).not.toContain('comSessao');
  });
  it('toda rota com dados confere o login', () => {
    const rotas = arquivos('src/app').filter((f) => f.endsWith('route.ts') && !/\/(saude|marca)\//.test(f));
    expect(rotas.length).toBeGreaterThan(0);
    for (const f of rotas) {
      const [todas, protegidas] = [/export (async )?(function|const) [A-Z]+\b/g, /export async function [A-Z]+\([^\n]*\{\n  const u = await exigir(?:Sessao|Login)\(\)/g].map((r) => ler(f).match(r)?.length);
      expect(todas, f).toBeGreaterThan(0);
      expect(protegidas, f).toBe(todas);
    }
  });
  it('só api.ts usa o token, e só ele e o ambiente o citam', () => {
    const citam = arquivos('src').filter((f) => ler(f).includes('GESTAO_TOKEN'));
    expect(citam.sort()).toEqual(['src/servidor/ambiente.ts', 'src/servidor/contexto.ts']);
  });
  it('nenhum código do servidor entra em componente do navegador', () => {
    for (const f of arquivos('src').filter((x) => /^'use client'/.test(ler(x))))
      for (const linha of ler(f).split('\n').filter((l) => l.includes("'@/servidor/"))) expect(linha, f).toMatch(/^import type /);
  });
});

describe('salas da demonstração', () => {
  it('separam os visitantes e se renovam no dia seguinte', async () => {
    const s = new Salas();
    const [a, b] = [s.abrir(), s.abrir()];
    const pausadas = async (id: string, dia: string) => (await s.dados(id, dia).conversas({ pausadas: true })).itens;
    await s.dados(a, 'dia 1').liberar((await pausadas(a, 'dia 1'))[0]!.telefone);
    expect(await pausadas(a, 'dia 1')).toHaveLength(2);
    expect(await pausadas(b, 'dia 1')).toHaveLength(3);
    expect(await pausadas(a, 'dia 2')).toHaveLength(3);
    s.usuarios(a)!.definirAtivo(1, false);
    expect(s.usuarios(b)!.listar().every((u) => u.ativo)).toBe(true);
  });
  it('têm limite e fecham a mais parada', async () => {
    const s = new Salas(2);
    const [a, b] = [s.abrir(), s.abrir()];
    s.usuarios(a);
    const c = s.abrir();
    expect([a, b, c].map((x) => !!s.usuarios(x))).toEqual([true, false, true]);
    expect(await s.usuarios(a)!.entrar('renata@clinica-aurora.example', 'nenhuma', 'x')).toEqual({ ok: false, motivo: 'invalido' });
  });
});
