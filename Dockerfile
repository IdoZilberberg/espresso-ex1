FROM node:26-slim

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npm run generate && npm run compile

ENV NODE_ENV=production
ENV DATABASE_URL=file:/data/app.db
EXPOSE 3000
USER node

CMD ["sh", "-c", "npx prisma migrate deploy && node server/dist/main.js"]
