FROM node:18-alpine AS builder
WORKDIR /app

# Install dev deps and build (if any)
COPY package*.json ./
RUN npm ci

# Copy source
COPY . .

FROM node:18-alpine AS runner
WORKDIR /app

# Create non-root user
RUN addgroup -S appgroup && adduser -S appuser -G appgroup

# Copy only production deps to keep image small
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/src ./src
COPY --from=builder /app/package.json ./package.json

ENV NODE_ENV=production
ENV PORT=4000

EXPOSE 4000

USER appuser

CMD ["node", "src/server.js"]
