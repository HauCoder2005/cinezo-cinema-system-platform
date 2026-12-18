FROM node:24-bookworm-slim AS dependencies
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

FROM dependencies AS build
ARG PUBLIC_BASE_URL
ARG NEXT_PUBLIC_APP_NAME=Cinezo
RUN node -e 'const base=process.env.PUBLIC_BASE_URL; try { const url=new URL(base); if(url.protocol!=="https:" || url.origin!==base) throw new Error(); } catch { console.error("PUBLIC_BASE_URL is required and must be an HTTPS origin without a trailing slash"); process.exit(1); }'
ENV NEXT_PUBLIC_API_BASE_URL=${PUBLIC_BASE_URL}/api \
    NEXT_PUBLIC_IMAGE_URL=$PUBLIC_BASE_URL \
    NEXT_PUBLIC_APP_NAME=$NEXT_PUBLIC_APP_NAME \
    NEXT_TELEMETRY_DISABLED=1 INTERNAL_API_BASE_URL=http://127.0.0.1:9/api
COPY . .
RUN npm run build

FROM node:24-bookworm-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 HOSTNAME=0.0.0.0
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
COPY --from=build --chown=node:node /app/public ./public
USER node
EXPOSE 3000
CMD ["node", "server.js"]
