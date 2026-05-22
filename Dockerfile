# ──────────────────────────────────────────────────────────────────
# ISTRAC NWP Dashboard — Frontend Dockerfile
# Next.js 14 running on Node.js 20
# ──────────────────────────────────────────────────────────────────

# ── Stage 1: Build the Next.js app ──────────────────────────────
FROM node:20-alpine AS builder

WORKDIR /app

# Copy package files first (for layer caching)
COPY package.json package-lock.json* ./

# Install all dependencies
RUN npm ci

# Copy the rest of the source code
COPY . .

# Build the production Next.js bundle
# NEXT_PUBLIC_API_URL is injected at build time
ARG NEXT_PUBLIC_API_URL=http://localhost:8000
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL

RUN npm run build

# ── Stage 2: Serve the built app ────────────────────────────────
FROM node:20-alpine AS runner

WORKDIR /app

ENV NODE_ENV=production

# Copy only the production build output from Stage 1
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static
COPY --from=builder /app/public ./public

# Expose the Next.js port
EXPOSE 3000

# Start the Next.js server
CMD ["node", "server.js"]
