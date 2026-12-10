# Kural Vazhi: the site plus its three API routes, in one container. No keys inside the image.
# Keys are passed at run time as environment variables (see .env.example); with none, the app runs on its built-in rules.
FROM node:22-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
# SPEECH_ENGINE=sarvam turns on Sarvam speech in the browser (a switch, not a secret). Default: browser speech.
ARG SPEECH_ENGINE=""
RUN VITE_SPEECH_ENGINE=$SPEECH_ENGINE npm run build

FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production PORT=8080
COPY package*.json ./
RUN npm ci --include=dev && npm cache clean --force
COPY api ./api
COPY server ./server
COPY vercel.json tsconfig.json ./
COPY --from=build /app/dist ./dist
USER node
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO- http://localhost:8080/ >/dev/null || exit 1
CMD ["npx", "tsx", "server/docker-server.ts"]
