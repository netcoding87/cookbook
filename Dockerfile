FROM node:24.12.0-alpine AS builder
WORKDIR /app
ARG BUILD_DATE
ARG BUILD_SHA
ENV BUILD_DATE=$BUILD_DATE \
    BUILD_SHA=$BUILD_SHA
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:24.12.0-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY --from=builder /app/package.json /app/package-lock.json ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/drizzle.config.ts ./
COPY --from=builder /app/drizzle ./drizzle
COPY --from=builder /app/src/db/schema.ts ./src/db/schema.ts
COPY --from=builder /app/.output ./.output
EXPOSE 3000
CMD ["sh", "-c", "npm run db:migrate && exec node .output/server/index.mjs"]
