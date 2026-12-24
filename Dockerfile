FROM node:24-alpine AS base
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

FROM base AS build
COPY package.json package-lock.json .npmrc ./
RUN npm ci
COPY . .
RUN SAIDA_AUTONOMA=true npm run build

FROM base
ENV NODE_ENV=production PORT=3000 HOSTNAME=0.0.0.0 BANCO_ARQUIVO=/app/dados/painel.db
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static
# Para criar o primeiro administrador: node scripts/usuario.ts
COPY scripts ./scripts
COPY src/servidor/banco.ts src/servidor/senha.ts src/servidor/usuarios.ts ./src/servidor/
COPY src/dominio/equipe.ts ./src/dominio/
RUN mkdir dados && chown node:node dados
USER node
EXPOSE 3000
HEALTHCHECK --interval=15s --timeout=5s --start-period=20s CMD wget -q -O /dev/null http://127.0.0.1:3000/api/saude || exit 1
CMD ["node", "server.js"]
