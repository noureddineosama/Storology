FROM node:24-alpine AS build
RUN corepack enable
WORKDIR /app
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY packages/ packages/
COPY apps/dashboard/ apps/dashboard/
RUN pnpm install --frozen-lockfile
ARG VITE_API_BASE_URL=http://localhost:5000
ARG VITE_STOREFRONT_BASE_URL=http://localhost:4321
ENV VITE_API_BASE_URL=$VITE_API_BASE_URL
ENV VITE_STOREFRONT_BASE_URL=$VITE_STOREFRONT_BASE_URL
RUN pnpm --filter @storology/dashboard build

FROM nginx:1.27-alpine
COPY --from=build /app/apps/dashboard/dist /usr/share/nginx/html
RUN printf 'server { listen 80; root /usr/share/nginx/html; index index.html; location / { try_files $uri /index.html; } }\n' > /etc/nginx/conf.d/default.conf
EXPOSE 80
