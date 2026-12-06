# syntax=docker/dockerfile:1

FROM node:22.22.0-alpine AS frontend-builder
WORKDIR /app

COPY package.json package-lock.json angular.json tsconfig.json tsconfig.app.json ./
RUN npm ci --ignore-scripts

COPY public ./public
COPY src ./src
RUN NG_CLI_ANALYTICS=false npm run build

FROM node:22.22.0-alpine AS runtime
WORKDIR /app

ENV NODE_ENV=production \
    PORT=8080 \
    DB_PATH=/app/data/ssui.db

COPY server/package.json server/package-lock.json ./server/
RUN npm --prefix server ci --omit=dev && npm cache clean --force

COPY server/index.js server/store.js ./server/
COPY --from=frontend-builder /app/dist/ssui/browser ./server/public

RUN mkdir -p /app/data && chown -R node:node /app/data /app/server
USER node

EXPOSE 8080
VOLUME ["/app/data"]

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||8080)+'/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "server/index.js"]
