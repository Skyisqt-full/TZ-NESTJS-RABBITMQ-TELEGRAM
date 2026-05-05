FROM node:20-alpine AS build

WORKDIR /app

COPY package*.json ./
RUN npm ci --include=dev --no-audit --no-fund

COPY tsconfig*.json ./
COPY src ./src
COPY test ./test
COPY jest.config.js ./

RUN npm run build


FROM node:20-alpine AS runtime

WORKDIR /app

ENV NODE_ENV=production

COPY package*.json ./

RUN npm ci --omit=dev --no-audit --no-fund && npm cache clean --force

COPY --from=build /app/dist ./dist

CMD ["npm", "run", "start:prod:producer"]
