# Node 24 on Debian slim. The database driver (pg) is plain JavaScript, so no compiler is needed.
# The web app is optional here: if `frontend/` has a package.json with a `build` script that writes
# `frontend/dist`, it is built and served by the API from /app/web (WEB_DIR). With no frontend, the API runs alone.
# The built files get a .br and a .gz next to them (infra/compress-web.mjs); the API sends those when asked.
FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY . .
# The public origin: fills the canonical link, the social image URL and the sitemap (frontend/vite.config.js).
ARG VITE_SITE_URL=https://kaamkosh.cloud.run
ENV VITE_SITE_URL=$VITE_SITE_URL
RUN npm ci --no-audit --no-fund \
 && npm run build --workspaces --if-present \
 && mkdir -p /out/web \
 && if [ -d frontend/dist ]; then cp -r frontend/dist/. /out/web/ && node infra/compress-web.mjs /out/web; fi \
 && npm prune --omit=dev --no-audit --no-fund \
 && npm cache clean --force

FROM node:24-bookworm-slim
ENV NODE_ENV=production PORT=8080 WEB_DIR=/app/web
WORKDIR /app
COPY --from=build /app/package.json ./
COPY --from=build /app/node_modules node_modules
COPY --from=build /app/shared shared
COPY --from=build /app/backend backend
COPY --from=build /out/web web
USER node
EXPOSE 8080
CMD ["node", "backend/src/server.ts"]
