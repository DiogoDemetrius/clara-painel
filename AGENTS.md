# clara-painel

Painel da recepção para clínicas que usam a Clara. Next.js no servidor, API de gestão por HTTP, SQLite só para a equipe.

## Comandos
`npm run demo` (dados fictícios, porta 3020) · `npm run dev` (API real) · `npm test` · `npm run tipos` · `npm run lint` · `npm run build && npm run test:telas` · `npm run test:dev` (telas de conversa em modo de desenvolvimento, onde o React avisa de mais erros)

## Regras que não podem quebrar
- O `GESTAO_TOKEN` só é usado em `src/servidor/dados/api.ts`. Nunca vai ao navegador, a logs ou ao Git. Não leia nem mostre o `.env`.
- Nada de paciente no banco do painel, e nenhum nome, telefone ou mensagem em log. O log usa a rota modelo (`/conversas/:telefone`).
- Toda página e toda ação começa com `exigirSessao()`, `exigirAdmin()` ou `exigirMedico()`, direto ou por `comSessao()`, `comoAdmin()` ou `comoMedico()`. Há um teste para isso. `exigirSessao()` recusa o médico; `exigirLogin()` aceita todos e só vale nos três arquivos que o teste lista.
- A área do médico só chega a pacientes por `src/servidor/medico.ts`, que filtra pela agenda de quem está logado. Mensagens, áudios e telefone nunca vão para ele.
- Rota da API com telefone ou busca é mascarada no servidor, antes de ir ao navegador. Telefone nunca entra no endereço das páginas: use `referencias()`.
- O navegador recebe por `/api/avisos` só o tipo do que mudou (e as datas, na agenda), nunca o telefone, e relê a página. Rascunhos e envios ficam só na memória da aba.
- Arquivos de conversa passam por `/api/anexos` e `/api/arquivos/:ref/:id`, nunca ficam guardados no painel, e só abrem nele os tipos de `abreNoPainel()`. Os botões só aparecem se `GET /clinica` trouxer `anexos`.
- Nada de clínica fixa no código: vem de `GET /clinica` e do `.env`. Médicos são editados em `/medicos`; os desativados somem de `GET /clinica`, então o nome numa consulta vem de `medico_nome`.
- Componentes usam só os tokens de `globals.css`. Cor nova entra em `src/dominio/cores.ts`, com teste de contraste.
- Falta algo na API? Peça a mudança na automação. O contrato é `docs/api-gestao.md` do backend-atendimento-ia, só leitura.
- Capturas e testes de tela usam só a demonstração ou a API falsa. Nunca grave na API real para testar: enviar uma mensagem chega ao WhatsApp de um paciente.

## Convenções
Código e textos em português, curtos e acolhedores. Dependências com versão exata.
`src/servidor/{banco,senha,usuarios}.ts` também rodam direto no Node (`scripts/usuario.ts`): imports relativos com `.ts` e sem dependências.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
