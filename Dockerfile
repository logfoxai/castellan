# Build stage. Output is plain JS, so it runs once on the build host's platform
# (no QEMU) and is copied into every target platform's runtime image.
FROM --platform=$BUILDPLATFORM node:24-alpine AS builder

WORKDIR /app

COPY package*.json ./
COPY ui/package*.json ./ui/

RUN npm ci --ignore-scripts

COPY . .

RUN npm run build

# Runtime stage
FROM node:24-alpine

WORKDIR /app

# Install Docker CLI and compose plugin so the sidecar can run compose commands.
RUN apk add --no-cache docker-cli docker-cli-compose

COPY package*.json ./

# The dashboard is prebuilt into dist/ui, so the ui workspace is not installed.
RUN npm ci --omit=dev --ignore-scripts --workspaces=false

COPY --from=builder /app/dist ./dist
COPY --from=builder /app/assets ./assets

EXPOSE 3003

CMD ["node", "dist/index.js"]
