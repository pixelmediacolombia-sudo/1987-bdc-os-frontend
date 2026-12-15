FROM node:24-alpine3.25
RUN rm -rf /usr/local/lib/node_modules/npm /usr/local/bin/npm /usr/local/bin/npx
WORKDIR /app
COPY server.mjs ./server.mjs
USER node
EXPOSE 3031
CMD ["node", "server.mjs"]
