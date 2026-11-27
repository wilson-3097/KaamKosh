# Node 24 on Debian slim. The database driver (pg) is plain JavaScript, so no compiler is needed.
FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY shared/package.json shared/
COPY backend/package.json backend/
COPY frontend/package.json frontend/
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm run build

FROM node:24-bookworm-slim
ENV NODE_ENV=production PORT=8080 WEB_DIR=/app/frontend/dist
WORKDIR /app
COPY package.json package-lock.json ./
COPY shared/package.json shared/
COPY backend/package.json backend/
COPY frontend/package.json frontend/
RUN npm ci --omit=dev --workspace backend --no-audit --no-fund && npm cache clean --force
COPY shared shared
COPY backend backend
COPY --from=build /app/frontend/dist frontend/dist
USER node
EXPOSE 8080
CMD ["node", "backend/src/server.ts"]
