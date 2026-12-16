# ---- Build stage: install all deps, build client (Vite) + server (esbuild) ----
FROM node:22-slim AS build
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
# The Firebase web config (VITE_FIREBASE_*) is read at build time from
# client/.env.production. These values are public, so it's fine to ship them.
RUN npm run build

# ---- Runtime stage: production deps + built output only ----
FROM node:22-slim
WORKDIR /app
ENV NODE_ENV=production

COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY --from=build /app/dist-server ./dist-server
COPY --from=build /app/client/dist ./client/dist

# Cloud Run sets PORT (8080 by default); server/main.ts reads it.
EXPOSE 8080
USER node
CMD ["node", "dist-server/main.js"]
