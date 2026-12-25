# clara-painel

Painel da recepção para clínicas que usam a Clara, a recepcionista de IA no WhatsApp.
O painel é separado da automação: os dois só conversam pela API de gestão, por HTTP.

Precisa de Node 24.7 ou mais novo, ou só do Docker.

## Ver a demonstração

```bash
npm ci
npm run demo      # http://localhost:3020
```

Usa uma clínica inventada, não chama a API e não grava nada em disco. Cada visitante mexe só na própria cópia, que se renova a cada dia. Para voltar ao começo, use "Recomeçar demonstração", no menu da conta.

Para deixar a demonstração num servidor, sem automação nem `.env`:

```bash
docker build -t clara-painel:0.1.0 .
docker run -d --name clara-demo --restart unless-stopped --init -p 127.0.0.1:3021:3000 -e MODO_DEMONSTRACAO=true clara-painel:0.1.0
```

Depois, ponha HTTPS na frente, como na instalação de uma clínica.

## Rodar com a automação, fora do Docker

1. Na automação, ligue a API: `bash clara.sh gestao ligar`.
2. Aqui, copie `.env.example` para `.env` e preencha `GESTAO_URL=http://localhost:3010/gestao/v1` e `GESTAO_TOKEN`.
3. Crie o primeiro administrador e abra o painel:

```bash
npm run usuario -- "Ana Souza" ana@clinica.com
npm run dev       # http://localhost:3020
```

O comando mostra uma senha provisória, trocada no primeiro acesso. As outras pessoas são criadas na tela Equipe.

## Instalar numa clínica nova

Cada clínica roda a própria cópia, no mesmo servidor da automação dela.

1. Copie `.env.example` para `.env` e preencha:

| Variável | O que é |
|---|---|
| `GESTAO_URL` | `http://backend:3000/gestao/v1`, pela rede Docker da automação |
| `GESTAO_TOKEN` | o mesmo da automação dessa clínica |
| `MARCA_COR` | cor principal, com aspas: `"#0b7a6b"`. A paleta inteira sai dela, já com contraste acessível |
| `MARCA_LOGO` | por exemplo `/app/marca/logo.svg`, com o arquivo na pasta `marca/` |
| `MARCA_NOME` | só se for diferente do nome que vem da API |
| `REDE_AUTOMACAO` | só se a rede não for `backend-atendimento-ia_default` |
| `PORTA_PAINEL` | só se a 3020 já estiver em uso |

2. Suba e crie o primeiro administrador:

```bash
mkdir -p marca
docker compose up -d --build --wait
docker compose exec painel node scripts/usuario.ts "Ana Souza" ana@clinica.com
```

3. Ponha HTTPS na frente (Caddy, Nginx ou outro) apontando para `127.0.0.1:3020`. Sem HTTPS, o login não funciona fora do próprio servidor. O proxy precisa repassar `Host` e acrescentar o endereço do cliente em `X-Forwarded-For`; o Caddy já faz os dois. A atualização ao vivo usa uma conexão que fica aberta em `/api/avisos`: o proxy não pode guardar nem comprimir essa resposta. O painel já pede isso ao Nginx, e o Caddy funciona sem ajuste. Se o proxy limitar o tamanho dos envios (no Nginx, `client_max_body_size`), libere o tamanho de `anexos.tamanho_max_mb` da API mais 1 MB. Gravar áudio também só funciona com HTTPS, ou em `localhost`.

Depois de entrar, cadastre os médicos em **Médicos** (só administradores): nome, especialidade, o que atende, horários, duração, valores e agenda do Google. Vale na hora para a agenda e para a Clara. O horário e os valores padrão da clínica continuam na configuração da automação.

### Quem entra e o que vê

Crie os acessos em **Equipe**:

| Perfil | O que vê |
|---|---|
| Recepção | agenda, conversas e pedidos LGPD |
| Médico | só a própria agenda, com o resumo da triagem e os arquivos dos próprios pacientes. Não vê a conversa nem o telefone |
| Administrador | tudo da recepção, mais médicos, equipe, alertas e auditoria |

O acesso de médico é ligado a um dos médicos cadastrados. Um administrador que também atende escolhe quem é em Equipe, no menu do próprio nome, e ganha as telas do médico.

### Atualizar e copiar o banco

```bash
git pull && docker compose up -d --build --wait

# Cópia da equipe. Pare antes, para o arquivo sair inteiro, e guarde fora do servidor.
docker compose stop && docker compose cp painel:/app/dados ../copia-do-painel; docker compose start
```

## Dados e segurança

- O token fica só no servidor do painel. O navegador nunca fala com a API de gestão.
- O banco do painel (`dados/painel.db`, ou o volume `dados`) guarda só a equipe e as sessões. Dados de pacientes são sempre lidos da API.
- Senhas com Argon2id. A sessão dura 12 horas e cai na hora quando o acesso é retirado.

## Testes

```bash
npm test                              # lógica
npm run build && npm run test:telas   # telas, no Chrome instalado; capturas em capturas/
```
