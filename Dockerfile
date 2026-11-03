# Dockerfile for Fragments microservice

# Multi stage build dependencies and runtime stages. Practice #1
FROM node:22.19.0 AS dependencies
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev

FROM node:22.19.0 AS runtime

LABEL maintainer="Rianna Bellamy <rbellamy2@myseneca.ca>"
LABEL description="Fragments node.js microservice"

# We default to use port 8080 in our service
ENV PORT=8080

# Reduce npm spam when installing within Docker
# https://docs.npmjs.com/cli/v8/using-npm/config#loglevel
ENV NPM_CONFIG_LOGLEVEL=warn

# Disable colour when run inside Docker
# https://docs.npmjs.com/cli/v8/using-npm/config#color
ENV NPM_CONFIG_COLOR=false

# Use /app as our working directory
WORKDIR /app

# install dependencies from the dependencies stage and copy them to /app/node_modules. Practice #2
COPY --from=dependencies /app/node_modules ./node_modules
COPY package.json package-lock.json ./
RUN npm install

# Copy src to /app/src/
COPY ./src ./src

# Copy our HTPASSWD file
COPY ./tests/.htpasswd ./tests/.htpasswd

# Start the container by running our server
CMD npm start

# We run our service on port 8080
EXPOSE 8080

# Healthcheck to ensure container is running and healthy. Practice #3
HEALTHCHECK --interval=3m --timeout=30s --retries=3 \
  CMD curl -f http://localhost:8080/health || exit 1
