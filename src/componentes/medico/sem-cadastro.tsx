import { Stethoscope } from 'lucide-react';
import { EstadoVazio } from '../ui/basicos';

export const SemCadastro = () => <div className="my-auto"><EstadoVazio icone={Stethoscope} titulo="Seu cadastro de médico está desativado">Peça a quem administra o painel para reativar em Médicos ou para escolher outro cadastro em Equipe.</EstadoVazio></div>;
