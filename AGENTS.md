# clara-painel

Painel da recepção para clínicas que usam a Clara. Next.js no servidor, API de gestão por HTTP, SQLite só para a equipe.

## Comandos
`npm run demo` (dados fictícios, porta 3020) · `npm run dev` (API real) · `npm test` · `npm run tipos` · `npm run lint` · `npm run build && npm run test:telas`

## Regras que não podem quebrar
- O `GESTAO_TOKEN` só é usado em `src/servidor/dados/api.ts`. Nunca vai ao navegador, a logs ou ao Git. Não leia nem mostre o `.env`.
- Nada de paciente no banco do painel, e nenhum nome, telefone ou mensagem em log. O log usa a rota modelo (`/conversas/:telefone`).
- Toda página e toda ação começa com `exigirSessao()` ou `exigirAdmin()`.
- Nada de clínica fixa no código: vem de `GET /clinica` e do `.env`.
- Componentes usam só os tokens de `globals.css`. Cor nova entra em `src/dominio/cores.ts`, com teste de contraste.
- Falta algo na API? Peça a mudança na automação. O contrato é `docs/api-gestao.md` do backend-atendimento-ia, só leitura.
- Capturas e testes de tela usam só a demonstração ou a API falsa. Nunca grave na API real para testar.

## Convenções
Código e textos em português, curtos e acolhedores. Dependências com versão exata.
`src/servidor/{banco,senha,usuarios}.ts` também rodam direto no Node (`scripts/usuario.ts`): imports relativos com `.ts` e sem dependências.
