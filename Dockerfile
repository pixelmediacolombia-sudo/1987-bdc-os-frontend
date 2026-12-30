FROM node:24.22.1-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM nginx/nginx-unprivileged:alpine
USER root
RUN apk upgrade --no-cache
COPY docker/19-backend-resolver.envsh /docker-entrypoint.d/19-backend-resolver.envsh
RUN chmod 755 /docker-entrypoint.d/19-backend-resolver.envsh
USER 101
ENV BACKEND_HOST=one987-bdc-os
ENV NGINX_ENVSUBST_FILTER="^(BACKEND_HOST|BACKEND_RESOLVER)$"
COPY nginx.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 8080
HEALTHCHECK --interval=10s --timeout=3s --retries=3 CMD wget -q --spider http://127.0.0.1:8080/ || exit 1
