# The release workflow of sitespeedio/docker-images opens a pull request
# here when it publishes a new image
FROM sitespeedio/node:ubuntu-24-04-nodejs-26.15.1-20261218

WORKDIR /usr/src/app

COPY package.json package-lock.json .npmrc ./

RUN npm ci --omit=dev && npm cache clean --force

COPY . .
COPY config/server.yaml /usr/src/app/config/server.yaml

RUN useradd --user-group --create-home --shell /bin/false sitespeed && \
    chown -R sitespeed:sitespeed /usr/src/app

USER sitespeed

EXPOSE 3000

ENTRYPOINT ["node", "app.js"]
CMD []