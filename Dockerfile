FROM node:22-slim

WORKDIR /app

COPY package.json ./
RUN npm install --omit=dev --no-audit --no-fund

COPY playvault-hub ./playvault-hub
COPY soul-rpg ./soul-rpg
COPY sky-shinobi ./sky-shinobi
COPY hamster-rollers ./hamster-rollers
COPY the-cheese-bandit ./the-cheese-bandit

ENV NODE_ENV=production
ENV PORT=10000

EXPOSE 10000

CMD ["node", "playvault-hub/dist-server/server/index.js"]
