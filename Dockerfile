# ── Stage 1: Build frontend ──────────────────────────────────────────────────
FROM node:22-alpine AS builder
WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .
RUN npm run build         # → /app/dist
RUN npm run build:server  # → /app/server/dist

# ── Stage 2: Runtime ─────────────────────────────────────────────────────────
FROM node:22-alpine
WORKDIR /app

COPY --from=builder /app/dist ./dist
COPY --from=builder /app/server/dist ./server
COPY package*.json ./
RUN npm ci --omit=dev

EXPOSE 3001
CMD ["node", "server/index.js"]
