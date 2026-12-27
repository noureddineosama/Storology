FROM node:24-alpine AS build
RUN corepack enable
WORKDIR /app
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY packages/ packages/
COPY apps/storefront/ apps/storefront/
RUN pnpm install --frozen-lockfile
ARG PUBLIC_API_BASE_URL=http://localhost:5000
ARG PUBLIC_DASHBOARD_BASE_URL=http://localhost:5173
ENV PUBLIC_API_BASE_URL=$PUBLIC_API_BASE_URL
ENV PUBLIC_DASHBOARD_BASE_URL=$PUBLIC_DASHBOARD_BASE_URL
RUN pnpm --filter @storology/storefront build

FROM node:24-alpine
WORKDIR /app
COPY --from=build /app/apps/storefront/dist ./dist
COPY --from=build /app/node_modules ./node_modules
ENV HOST=0.0.0.0
ENV PORT=4321
EXPOSE 4321
CMD ["node", "./dist/server/entry.mjs"]
