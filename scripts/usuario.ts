// Cria uma pessoa da equipe pelo terminal. Uso normal: o primeiro administrador da clínica.
//   npm run usuario -- "Ana Souza" ana@clinica.com [admin|recepcao]
import { abrirBanco } from '../src/servidor/banco.ts';
import { ErroDeUso, Usuarios } from '../src/servidor/usuarios.ts';

const [nome, email, perfil = 'admin'] = process.argv.slice(2);
if (!nome || !email || (perfil !== 'admin' && perfil !== 'recepcao')) {
  console.error('Uso: npm run usuario -- "Nome da pessoa" email@clinica.com [admin|recepcao]');
  process.exit(1);
}
try {
  const { usuario, senha } = await new Usuarios(abrirBanco(process.env.BANCO_ARQUIVO?.trim() || 'dados/painel.db')).criar({ nome, email, perfil });
  console.log(`Pronto: ${usuario.nome} (${usuario.email}).\nSenha provisória, para trocar no primeiro acesso: ${senha}`);
} catch (e) {
  if (!(e instanceof ErroDeUso)) throw e;
  console.error(e.message);
  process.exit(1);
}
