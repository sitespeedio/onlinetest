# The release workflow of sitespeedio/docker-images opens a pull request
# here when it publishes a new image
FROM sitespeedio/node:ubuntu-24-04-nodejs-26.15.1-20261218
WORKDIR /usr/src/app

COPY package.json package-lock.json .npmrc ./

RUN npm ci --omit=dev

RUN apt-get update && \
    apt-get install -y --no-install-recommends \
    ca-certificates \
    curl \
    gnupg && \
    mkdir -p /etc/apt/keyrings && \
    . /etc/os-release && \
    curl -fsSL "https://download.docker.com/linux/$ID/gpg" | gpg --dearmor -o /etc/apt/keyrings/docker.gpg && \
    echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.gpg] https://download.docker.com/linux/$ID $VERSION_CODENAME stable" | tee /etc/apt/sources.list.d/docker.list > /dev/null && \
    apt-get update && \
    apt-get install -y --no-install-recommends docker-ce-cli && \
    rm -rf /var/lib/apt/lists/*

COPY . .
COPY docker/testrunnerdocker.yaml /usr/src/app/config/testrunner.yaml

ENTRYPOINT ["node", "app.js"]
CMD []