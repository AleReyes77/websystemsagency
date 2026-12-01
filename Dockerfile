# Imagen de producción de Web Systems Agency (sitio + API)

# ---------- 1. Construcción: minifica el sitio (sin comentarios ni mapas de código) ----------
FROM node:24-alpine AS construccion
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY public ./public
COPY scripts ./scripts
RUN npm run build

# ---------- 2. Imagen final: solo dependencias de producción, el servidor y el sitio construido ----------
FROM node:24-alpine

ENV NODE_ENV=production
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

# El código queda a nombre de root: el usuario que corre la app (node) puede leerlo pero no modificarlo
COPY server ./server
COPY --from=construccion /app/dist ./dist

# Lo único donde la app puede escribir: la base de datos y sus respaldos
RUN mkdir -p /app/data && chown -R node:node /app/data
USER node

ENV PORT=3000 DB_PATH=/app/data/websystemsagency.db
EXPOSE 3000
VOLUME ["/app/data"]

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+process.env.PORT+'/api/salud').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

# Recomendado al ejecutarla: docker run --read-only --cap-drop=ALL --security-opt=no-new-privileges ...
CMD ["node", "--disable-warning=ExperimentalWarning", "server/index.js"]
