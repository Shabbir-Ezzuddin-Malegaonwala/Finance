FROM node:22-alpine AS build
WORKDIR /repo
COPY package.json package-lock.json ./
COPY backend/package.json backend/
RUN npm ci --workspace backend --no-audit --no-fund
COPY backend backend
RUN npm run build --workspace backend

FROM node:22-alpine
WORKDIR /repo
ENV NODE_ENV=production
COPY package.json package-lock.json ./
COPY backend/package.json backend/
RUN npm ci --workspace backend --omit=dev --no-audit --no-fund
COPY --from=build /repo/backend/dist backend/dist
COPY backend/data backend/data
USER node
WORKDIR /repo/backend
EXPOSE 4000
CMD ["node", "dist/server.js"]
