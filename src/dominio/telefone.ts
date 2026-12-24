/** Só dígitos com DDI, como a API pede. Número brasileiro pode vir sem o 55. undefined se não parecer telefone. */
export function normalizarTelefone(texto: string): string | undefined {
  const d = texto.replace(/\D/g, '');
  if (texto.trim().startsWith('+')) return /^\d{10,15}$/.test(d) ? d : undefined;
  const nacional = d.replace(/^0+/, '');
  if (/^[1-9]\d[2-9]\d{7,8}$/.test(nacional)) return `55${nacional}`;
  return /^55[1-9]\d[2-9]\d{7,8}$/.test(d) ? d : undefined;
}

/** "+5561999999999" vira "(61) 99999-9999"; número de fora do Brasil fica com o DDI. */
export function mostrarTelefone(telefone: string) {
  const d = telefone.replace(/\D/g, '');
  const m = /^55(\d{2})(\d{4,5})(\d{4})$/.exec(d);
  return m ? `(${m[1]}) ${m[2]}-${m[3]}` : `+${d}`;
}

/** Celular brasileiro com ou sem o 9 extra é a mesma pessoa. */
export function mesmoTelefone(a: string, b: string) {
  const chave = (t: string) => {
    const d = t.replace(/\D/g, '');
    const m = /^55(\d{2})9?([6-9]\d{7})$/.exec(d);
    return m ? m[1]! + m[2]! : d;
  };
  return chave(a) === chave(b);
}
