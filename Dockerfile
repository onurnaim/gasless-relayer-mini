FROM node:22-alpine
WORKDIR /app
COPY server/package.json server/package-lock.json* server/tsconfig.json server/.env.example ./
RUN npm i || true
COPY server/src ./src
RUN npx tsx --version && npx tsup src/index.ts --format esm,cjs --dts
EXPOSE 8787
CMD ["node","dist/index.js"]
