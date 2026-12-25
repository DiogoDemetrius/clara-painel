'use client';

import { Copy } from 'lucide-react';
import { toast } from 'sonner';
import { mostrarTelefone } from '@/dominio/telefone';

export function CopiarTelefone({ telefone }: { telefone: string }) {
  const texto = mostrarTelefone(telefone);
  return (
    <button
      type="button"
      onClick={() => navigator.clipboard.writeText(texto).then(() => toast.success('Telefone copiado'), () => toast.error('Não deu para copiar.'))}
      className="-ml-1 inline-flex items-center gap-1.5 rounded-p px-1 py-0.5 whitespace-nowrap hover:bg-rebaixo hover:text-tinta"
    >
      {texto}<Copy className="size-3.5" aria-label="Copiar telefone" />
    </button>
  );
}
