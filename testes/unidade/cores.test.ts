import { describe, expect, it } from 'vitest';
import { contraste, corDoMedico, coresDaMarca, coresDoMedico, NEUTROS, paraHex, paraOklch, TOTAL_CORES_MEDICO, variaveisDeCor } from '@/dominio/cores';

const TEMAS = ['claro', 'escuro'] as const;
const n = (nome: keyof typeof NEUTROS, tema: (typeof TEMAS)[number]) => NEUTROS[nome][tema === 'claro' ? 0 : 1];
const MARCAS = ['#0b7a6b', '#ffe600', '#ffffff', '#000000', '#ff0000', '#00ff00', '#0000ff', '#f4b6c2', '#7a7a7a', '#2f5fd0'];

describe('paleta com contraste WCAG AA', () => {
  it('converte ida e volta sem perder a cor', () => {
    for (const m of MARCAS) {
      const v = paraHex(paraOklch(m));
      for (const i of [1, 3, 5]) expect(Math.abs(parseInt(v.slice(i, i + 2), 16) - parseInt(m.slice(i, i + 2), 16)), `${m} ${v}`).toBeLessThanOrEqual(2);
    }
  });
  it('calcula o contraste conhecido', () => {
    expect(contraste('#000000', '#ffffff')).toBeCloseTo(21);
    expect(contraste('#767676', '#ffffff')).toBeCloseTo(4.54, 1);
  });
  it.each(TEMAS)('neutros legíveis no tema %s', (t) => {
    for (const f of ['fundo', 'superficie', 'rebaixo'] as const) {
      for (const c of ['tinta', 'suave', 'alerta', 'perigo'] as const) expect(contraste(n(c, t), n(f, t)), `${c}/${f}`).toBeGreaterThanOrEqual(4.5);
      if (f !== 'rebaixo') expect(contraste(n('linha-forte', t), n(f, t)), f).toBeGreaterThanOrEqual(3);
    }
    expect(contraste(n('alerta', t), n('alerta-suave', t))).toBeGreaterThanOrEqual(4.5);
    expect(contraste(n('perigo', t), n('perigo-suave', t))).toBeGreaterThanOrEqual(4.5);
  });
  it.each(MARCAS)('qualquer cor de marca funciona nos dois temas: %s', (m) => {
    for (const t of TEMAS) {
      const c = coresDaMarca(m, t);
      for (const f of [n('fundo', t), n('superficie', t), n('rebaixo', t), c['acao-suave'], c['acao-sobre']])
        expect(contraste(c.acao, f), `${t} ${f}`).toBeGreaterThanOrEqual(4.5);
      expect(contraste(c['acao-viva'], c['acao-sobre']), `${t} viva`).toBeGreaterThanOrEqual(4.5);
      expect(contraste(n('tinta', t), c['acao-suave'])).toBeGreaterThanOrEqual(4.5);
    }
  });
  it('cores dos médicos legíveis, distintas e cíclicas', () => {
    for (const t of TEMAS) {
      const pontos = new Set<string>();
      for (let i = 1; i <= TOTAL_CORES_MEDICO; i++) {
        const c = coresDoMedico(i, t);
        expect(contraste(c.texto, c.fundo)).toBeGreaterThanOrEqual(4.5);
        expect(contraste(c.texto, n('superficie', t))).toBeGreaterThanOrEqual(4.5);
        expect(contraste(c.borda, n('superficie', t))).toBeGreaterThanOrEqual(3);
        expect(contraste(c.ponto, n('superficie', t))).toBeGreaterThanOrEqual(3);
        pontos.add(c.ponto);
      }
      expect(pontos.size).toBe(TOTAL_CORES_MEDICO);
    }
    expect([0, 7, 8, -1].map(corDoMedico)).toEqual([1, 8, 1, 1]);
  });
  it('cor inválida cai na padrão e nunca entra no CSS', () => {
    expect(variaveisDeCor('red;}body{display:none')).toBe(variaveisDeCor('#0b7a6b'));
  });
});
