# Estágio 1: Build
FROM node:22-slim AS builder
RUN apt-get update && apt-get install -y python3 make g++ openssl
WORKDIR /app
COPY package*.json ./
RUN npm ci --legacy-peer-deps
COPY . .
# Copia o config do Prisma
COPY prisma7.config.ts ./ 
RUN rm -f .env
RUN npx prisma generate
RUN npm run build

# Estágio 2: Produção
FROM node:22-slim AS production
RUN apt-get update && apt-get install -y openssl python3 make g++
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev --legacy-peer-deps

COPY --from=builder /app/dist ./dist
COPY --from=builder /app/prisma ./prisma
#COPY --from=builder /app/prisma7.config.ts ./
# Copia o client gerado
COPY --from=builder /app/src/generated ./src/generated

RUN rm -f .env

ENV DATABASE_URL=postgresql://migracao:Sup%402022@172.16.20.9:5432/migracao?schema=public
ENV CRYPTO_KEY=4a6f686e446f65497348657265466f724578616d706c6531323334353637383930
ENV JWT_SECRET=development-secret
ENV NODE_ENV=production
ENV PORT=3001

EXPOSE 3001
CMD ["node", "dist/main.js"]