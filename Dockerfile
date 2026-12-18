# 1. Dépendances
FROM node:26-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

# 2. Construction
FROM node:26-alpine AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build && npm run build:seed

# 3. Image finale, légère et sans droits administrateur
FROM node:26-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production PORT=3000 HOSTNAME=0.0.0.0
RUN addgroup -S nodejs && adduser -S nextjs -G nodejs
COPY --from=builder /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
COPY --from=builder /app/drizzle ./drizzle
# Script seed compilé (lancé à la main : voir infra/seed.sh) et Argon2,
# binaire natif que le bundle ne peut pas contenir.
COPY --from=builder /app/dist/seed.cjs ./seed.cjs
COPY --from=builder /app/node_modules/@node-rs ./node_modules/@node-rs
USER nextjs
EXPOSE 3000
CMD ["node", "server.js"]