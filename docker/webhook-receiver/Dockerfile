FROM node:24-bookworm-slim
WORKDIR /app
COPY server.mjs ./server.mjs
USER node
EXPOSE 3031
CMD ["node", "server.mjs"]
