FROM node:24-alpine AS build

WORKDIR /workspace

RUN npm install -g pnpm@10.15.0

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml nx.json tsconfig.base.json biome.json ./
COPY apps/landing/package.json apps/landing/
COPY apps/web/package.json apps/web/
COPY apps/mobile/package.json apps/mobile/
COPY apps/web-e2e/package.json apps/web-e2e/

RUN pnpm install --frozen-lockfile --filter @expense-control/landing --filter @expense-control/web

COPY apps/landing apps/landing
COPY apps/web apps/web

RUN pnpm --dir apps/landing build \
  && pnpm --dir apps/web build

FROM nginx:1.27-alpine

COPY infra/docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /workspace/apps/landing/dist /usr/share/nginx/html
COPY --from=build /workspace/apps/web/dist /usr/share/nginx/html/app

EXPOSE 3000

CMD ["nginx", "-g", "daemon off;"]
