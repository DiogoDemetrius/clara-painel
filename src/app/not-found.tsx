import { Compass } from 'lucide-react';
import Link from 'next/link';
import { EstadoVazio } from '@/componentes/ui/basicos';
import { Botao } from '@/componentes/ui/botao';

export default function NaoEncontrada() {
  return (
    <main className="grid min-h-dvh place-items-center">
      <EstadoVazio icone={Compass} titulo="Página não encontrada" acao={<Botao asChild tipo="principal"><Link href="/">Ir para o início</Link></Botao>}>
        O endereço pode ter mudado.
      </EstadoVazio>
    </main>
  );
}
