FROM node:24-bookworm-slim
WORKDIR /srv/shop
COPY --chown=node:node public/ public/
COPY --chown=node:node commerce/ commerce/
COPY --chown=node:node private/ private/
COPY --chown=node:node drizzle/ drizzle/
COPY --chown=node:node shop.html node-server.mjs package.json ./
RUN mkdir -p /srv/data && chown node:node /srv/data
USER node
ENV PORT=8080 HOST=0.0.0.0 DATA_DIR=/srv/data
VOLUME ["/srv/data"]
EXPOSE 8080
CMD ["node","node-server.mjs"]
