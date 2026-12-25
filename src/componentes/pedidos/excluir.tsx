'use client';

import { CalendarX2, MessageSquareX, Trash2, UserRoundX } from 'lucide-react';
import { usePathname, useRouter } from 'next/navigation';
import { useState } from 'react';
import { toast } from 'sonner';
import { excluirPaciente, type Previa, previaDaExclusao } from '@/app/(painel)/pedidos/acoes';
import { quandoCurto } from '@/dominio/agenda';
import { finalDoTelefone, contarMensagens } from '@/dominio/conversas';
import { mostrarTelefone } from '@/dominio/telefone';
import { Recado } from '../ui/basicos';
import { Botao } from '../ui/botao';
import { Campo } from '../ui/campo';
import { Dialogo } from '../ui/dialogo';
import { useAcao } from '../usar-acao';

type Props = { telefone: string; hoje: string; rotulo: string; discreto?: boolean };

/** Exclusão a pedido do titular. Mostra o que será apagado e só libera depois de duas confirmações. */
export function ExcluirDados({ telefone, hoje, rotulo, discreto }: Props) {
  const [previa, setPrevia] = useState<Previa>();
  const { ocupado, executar } = useAcao();
  const abrir = () =>
    executar(() => previaDaExclusao(telefone), (r) => {
      if (r.previa) setPrevia(r.previa);
      else toast.info('Não há mais dados deste telefone', { description: 'Se o pedido continua aberto, marque como atendido.' });
    });
  return (
    <>
      <Botao tipo={discreto ? 'discreto' : 'principal'} ocupado={ocupado} onClick={abrir} className={discreto ? '-ml-3.5 justify-self-start text-perigo hover:text-perigo' : ''}>
        {!ocupado && <Trash2 aria-hidden />}{rotulo}
      </Botao>
      {previa && <Confirmar telefone={telefone} hoje={hoje} previa={previa} aoFechar={() => setPrevia(undefined)} />}
    </>
  );
}

function Confirmar({ telefone, hoje, previa: p, aoFechar }: { telefone: string; hoje: string; previa: Previa; aoFechar: () => void }) {
  const rota = useRouter();
  const naConversa = usePathname().startsWith('/conversas/');
  const [avisou, setAvisou] = useState(false);
  const [final, setFinal] = useState('');
  const [erro, setErro] = useState<string>();
  const { ocupado, executar } = useAcao();
  const quem = p.nome ?? mostrarTelefone(telefone);
  const confere = final === finalDoTelefone(telefone);

  function excluir() {
    setErro(undefined);
    executar(
      () => excluirPaciente(telefone, final, avisou),
      (r) => {
        if (naConversa) rota.replace('/conversas');
        aoFechar();
        if (r.pedidoAberto) toast.warning('Dados excluídos, mas o pedido continua aberto', { description: 'Marque o pedido como atendido.', duration: 15_000 });
        else toast.success('Dados excluídos');
      },
      // Uma consulta pode ter sido cancelada antes da falha. Repetir é seguro.
      (f) => { setErro(f.codigo === 'confirmacao_invalida' ? f.erro : `A exclusão não terminou. ${f.erro} Tente de novo: ela continua de onde parou.`); rota.refresh(); },
    );
  }

  return (
    <Dialogo aberto aoMudar={(a) => !a && !ocupado && aoFechar()} titulo="Excluir os dados?" descricao={<><span className="font-medium text-tinta">{quem}</span>. Não dá para desfazer.</>}>
      <form onSubmit={(e) => { e.preventDefault(); if (confere && avisou && !ocupado) excluir(); }} className="grid gap-4">
        <ul aria-label="O que será apagado" className="grid gap-2.5 rounded-m bg-rebaixo px-4 py-3.5 [&_svg]:mt-0.5 [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-suave [&>li]:flex [&>li]:gap-2.5">
          <li><UserRoundX aria-hidden />{p.nome ? 'Cadastro, triagem e histórico de consultas' : 'Registro deste telefone'}</li>
          {p.mensagens > 0 && <li><MessageSquareX aria-hidden />{`Toda a conversa, ${contarMensagens(p.mensagens)}, com os arquivos`}</li>}
          {p.consultas.map((c) => <li key={c.id}><CalendarX2 aria-hidden /><span>Consulta {quandoCurto(c.inicio, hoje)}{c.medico && `, ${c.medico}`}, será cancelada</span></li>)}
        </ul>
        <p className="text-legenda text-pretty text-suave">O prontuário não muda. As consultas que já passaram ficam no Google Agenda sem o nome, só para a clínica não perder o histórico.</p>
        <label className="flex cursor-pointer items-start gap-3 rounded-m border border-linha p-3 hover:bg-rebaixo has-checked:border-acao">
          <input type="checkbox" checked={avisou} onChange={(e) => setAvisou(e.target.checked)} className="mt-0.5 size-4 shrink-0 accent-acao" />
          <span><span className="block font-medium">Já respondi ao paciente</span><span className="text-suave">Se a clínica escrever depois, o telefone volta para o cadastro.</span></span>
        </label>
        <Campo rotulo={`Digite os 4 últimos números de ${mostrarTelefone(telefone)}`} inputMode="numeric" autoComplete="off" maxLength={4} value={final} onChange={(e) => setFinal(e.target.value.replace(/\D/g, ''))} erro={final.length === 4 && !confere ? 'Não bate com o telefone deste paciente.' : undefined} />
        {erro && <Recado>{erro}</Recado>}
        <div className="flex justify-end gap-2 max-md:grid max-md:grid-cols-2">
          <Botao onClick={aoFechar} disabled={ocupado}>Voltar</Botao>
          <Botao type="submit" tipo="perigo" disabled={!confere || !avisou} ocupado={ocupado}>Excluir tudo</Botao>
        </div>
      </form>
    </Dialogo>
  );
}
