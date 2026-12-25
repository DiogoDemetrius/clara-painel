'use client';

import { FileText, Film, ImageOff } from 'lucide-react';
import { useState } from 'react';
import { quandoCurto } from '@/dominio/agenda';
import { abreNoPainel, familia } from '@/dominio/anexos';
import { quandoNaLista } from '@/dominio/conversas';
import type { ArquivoDoPaciente } from '@/servidor/medico';
import { Ampliar } from '../conversas/arquivo';

const cartao = 'block w-full overflow-hidden rounded-g border border-linha bg-superficie text-left transition-colors hover:border-linha-forte';

export function Arquivos({ arquivos, hoje }: { arquivos: ArquivoDoPaciente[]; hoje: string }) {
  return (
    <ul className="grid grid-cols-[repeat(auto-fill,minmax(6.75rem,1fr))] gap-2.5 md:grid-cols-[repeat(auto-fill,minmax(9rem,1fr))]">
      {arquivos.map((a) => <li key={a.id}><Cartao a={a} hoje={hoje} /></li>)}
    </ul>
  );
}

function Cartao({ a, hoje }: { a: ArquivoDoPaciente; hoje: string }) {
  const [falhou, setFalhou] = useState(false);
  const tipo = familia(a.mime);
  const imagem = tipo === 'image' && abreNoPainel(a.mime);
  const nome = tipo === 'image' ? 'Foto' : tipo === 'video' ? 'Vídeo' : a.nome;
  const Icone = falhou ? ImageOff : tipo === 'video' ? Film : FileText;
  const dentro = (
    <>
      <span className="grid h-24 place-items-center bg-rebaixo text-acao">
        {imagem && !falhou
          // eslint-disable-next-line @next/next/no-img-element -- imagem de paciente não passa pelo otimizador, que guarda cópia em disco
          ? <img src={a.src} alt="" loading="lazy" onError={() => setFalhou(true)} className="h-24 w-full object-cover" />
          : <Icone className="size-6" strokeWidth={1.75} aria-hidden />}
      </span>
      <span className="block px-3 py-2">
        <span className="block truncate font-medium">{nome}</span>
        <span className="block truncate text-legenda text-suave first-letter:uppercase">{falhou ? 'Não abriu' : quandoNaLista(a.em, hoje)}</span>
      </span>
    </>
  );
  if (imagem) return <Ampliar src={a.src} nome={`foto, ${quandoCurto(a.em, hoje)}`} className={cartao}>{dentro}</Ampliar>;
  return <a href={a.src} {...(abreNoPainel(a.mime) ? { target: '_blank', rel: 'noopener' } : { download: a.nome })} className={cartao}>{dentro}</a>;
}
