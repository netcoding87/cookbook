FROM node:26.15.1-alpine AS builder
WORKDIR /app
ARG BUILD_DATE
ARG BUILD_SHA
ENV BUILD_DATE=$BUILD_DATE \
    BUILD_SHA=$BUILD_SHA
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

# The built server bundles its dependencies and traces native ones (sharp)
# into .output/server/node_modules, and applies pending migrations from
# drizzle/ at startup, so the runtime needs no project node_modules.
FROM node:26.15.1-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY --from=builder /app/drizzle ./drizzle
COPY --from=builder /app/.output ./.output
EXPOSE 3000
CMD ["node", ".output/server/index.mjs"]
