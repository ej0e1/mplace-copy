FROM node:18-bullseye

WORKDIR /app

# Install OpenSSL for Prisma
RUN apt-get update -y && apt-get install -y openssl ca-certificates

# Copy package files
COPY package*.json ./
RUN npm ci

# Copy application code
COPY . .

# Generate Prisma Client
RUN npx prisma generate

# Build TypeScript
RUN npm run build

# Railway sets PORT dynamically - don't hardcode
# Start production server with migrations
CMD ["sh", "-c", "npx prisma migrate deploy && node dist/server.js"]