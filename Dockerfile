# --- Atelier 1 : construire le site React ---
FROM node:24-slim AS site
WORKDIR /site
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend ./
RUN npm run build

# --- Atelier 2 : installer les dépendances du serveur (compile SQLite) ---
FROM node:24-slim AS dependances
WORKDIR /app
RUN apt-get update && apt-get install -y python3 make g++ && rm -rf /var/lib/apt/lists/*
COPY backend/package.json backend/package-lock.json ./
RUN npm ci --omit=dev

# --- Image finale : seulement ce qui sert à faire tourner EpiKodi ---
FROM node:24-slim
WORKDIR /app
COPY --from=dependances /app/node_modules ./node_modules
COPY backend/package.json backend/server.ts ./
COPY backend/src ./src
COPY backend/scripts ./scripts
COPY --from=site /site/dist ./site
ENV SITE_DIR=/app/site
EXPOSE 3000
CMD ["node", "server.ts"]