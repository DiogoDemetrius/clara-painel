'use client';

import { type KeyboardEvent, useId, useRef, useState } from 'react';
import { buscarPacientes } from '@/app/(painel)/agenda/acoes';
import { mesmoTelefone, mostrarTelefone, normalizarTelefone } from '@/dominio/telefone';
import { cn } from '../cn';
import { Botao } from '../ui/botao';
import { Campo } from '../ui/campo';

export type DadosDoPaciente = { nome: string; telefone: string; /** Cadastro que já existe com esse telefone. */ cadastro?: { nome: string | null; telefone: string } };
type Sugestao = { nome: string | null; telefone: string };

/** Nome com busca de quem já é paciente, e telefone. */
export function CamposDoPaciente({ valor, aoMudar }: { valor: DadosDoPaciente; aoMudar: (v: DadosDoPaciente) => void }) {
  const id = useId();
  const [lista, setLista] = useState<Sugestao[]>([]);
  const [ativo, setAtivo] = useState(-1);
  const espera = useRef<ReturnType<typeof setTimeout>>(undefined);
  const pedido = useRef(0);
  const fechar = () => { pedido.current++; clearTimeout(espera.current); setLista([]); setAtivo(-1); };

  function digitarNome(nome: string) {
    aoMudar({ ...valor, nome });
    fechar();
    if (nome.trim().length < 3) return;
    const n = pedido.current;
    espera.current = setTimeout(async () => {
      const r = await buscarPacientes(nome).catch(() => null);
      if (n === pedido.current && r?.ok) setLista(r.pacientes.filter((p) => p.nome));
    }, 350);
  }
  function escolher(p: Sugestao) {
    fechar();
    aoMudar({ nome: p.nome ?? '', telefone: mostrarTelefone(p.telefone), cadastro: p });
  }
  /** O telefone é a identidade do paciente: se já for de alguém, a pessoa precisa saber antes de trocar o nome. */
  async function conferirTelefone() {
    const t = normalizarTelefone(valor.telefone);
    if (!t || (valor.cadastro && mesmoTelefone(valor.cadastro.telefone, t))) return;
    const r = await buscarPacientes(t.slice(-8)).catch(() => null);
    const achado = r?.ok ? r.pacientes.find((p) => mesmoTelefone(p.telefone, t)) : undefined;
    if (achado?.nome) aoMudar({ ...valor, nome: valor.nome.trim() || achado.nome, cadastro: achado });
  }
  function teclar(e: KeyboardEvent) {
    if (!lista.length) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      setAtivo((a) => (a + (e.key === 'ArrowDown' ? 1 : -1) + lista.length) % lista.length);
    } else if (e.key === 'Enter' && lista[ativo]) {
      e.preventDefault();
      escolher(lista[ativo]);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      fechar();
    }
  }

  const { cadastro } = valor;
  const outroNome = cadastro?.nome && valor.nome.trim() && cadastro.nome.trim() !== valor.nome.trim();
  return (
    <div className="grid gap-4">
      <div className="relative">
        <Campo
          rotulo="Nome do paciente"
          value={valor.nome}
          maxLength={120}
          autoComplete="off"
          required
          role="combobox"
          aria-expanded={lista.length > 0}
          aria-controls={`${id}-lista`}
          aria-autocomplete="list"
          aria-activedescendant={ativo >= 0 ? `${id}-${ativo}` : undefined}
          onChange={(e) => digitarNome(e.target.value)}
          onKeyDown={teclar}
          onBlur={fechar}
        />
        <ul id={`${id}-lista`} role="listbox" aria-label="Pacientes encontrados" hidden={!lista.length} className="absolute inset-x-0 top-full z-10 mt-1.5 rounded-g border border-linha bg-superficie p-1.5 shadow-alta">
          {lista.map((p, i) => (
            <li
              key={p.telefone}
              id={`${id}-${i}`}
              role="option"
              aria-selected={i === ativo}
              onPointerDown={(e) => { e.preventDefault(); escolher(p); }}
              className={cn('flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-p px-2.5 py-1.5 hover:bg-rebaixo', i === ativo && 'bg-rebaixo')}
            >
              <span className="truncate font-medium">{p.nome}</span>
              <span className="shrink-0 text-legenda text-suave">{mostrarTelefone(p.telefone)}</span>
            </li>
          ))}
        </ul>
      </div>
      <Campo
        rotulo="Telefone com DDD"
        type="tel"
        inputMode="tel"
        autoComplete="off"
        placeholder="(61) 99999-9999"
        required
        value={valor.telefone}
        onChange={(e) => aoMudar({ ...valor, telefone: e.target.value, cadastro: undefined })}
        onBlur={conferirTelefone}
      />
      {outroNome && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-m bg-alerta-suave px-3.5 py-2.5 text-alerta">
          <p className="min-w-48 flex-1">Este telefone é de <strong className="font-medium">{cadastro.nome}</strong>. Se continuar, o nome no cadastro muda.</p>
          <Botao onClick={() => aoMudar({ ...valor, nome: cadastro.nome! })}>Usar {cadastro.nome!.split(' ')[0]}</Botao>
        </div>
      )}
    </div>
  );
}
