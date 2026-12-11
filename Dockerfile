FROM node:26-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
# better-sqlite3 13 trae prebuilds N-API; --ignore-scripts evita el node-gyp
# rebuild por defecto y usa el binario de prebuilds/ (x64 o arm64).
RUN npm ci --ignore-scripts
COPY . .
ARG GIT_COMMIT=dev
RUN npm run build && npm prune --omit=dev

FROM node:26-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production PORT=3000 TZ=America/Merida DATABASE_PATH=/data/habits.db
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY --from=build /app/dist-server ./dist-server
COPY --from=build /app/drizzle ./drizzle
RUN mkdir -p /data && chown -R node:node /data
USER node
EXPOSE 3000
VOLUME ["/data"]
CMD ["node", "dist-server/index.js"]
