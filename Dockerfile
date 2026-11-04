# syntax=docker/dockerfile:1

# ---- deps: install from the lockfile only ----
FROM oven/bun:1.3.14 AS deps
WORKDIR /app
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile

# ---- build ----
# Node, not Bun, runs `next build`: Bun's runtime died with SIGILL (exit 132) on Docker Desktop in
# the first cold-start test, and the standalone output runs on Node anyway. Bun only installs.
FROM node:22.20-slim AS build
WORKDIR /app
# NEXT_PUBLIC_* is inlined into the client bundle at build time. Changing it needs a rebuild.
# Empty is the release value (decision A8): the browser calls the same origin, `/api/...` behind the
# Ingress, one image for every environment. The source has no localhost fallback, so a build that
# forgets the argument cannot call the visitor's own machine. A non-empty value is for local dev.
ARG NEXT_PUBLIC_API_URL=""
ENV NEXT_PUBLIC_API_URL=${NEXT_PUBLIC_API_URL} \
    NEXT_TELEMETRY_DISABLED=1
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# public/ is empty today and git does not track empty dirs; the runtime stage copies it.
RUN npm run check && npm run typecheck && npm run test
RUN mkdir -p public && npm run build

# ---- runtime: standalone server on plain Node, no package manager ----
FROM node:22.20-slim AS runtime
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000
WORKDIR /app

RUN groupadd --system --gid 10001 app \
 && useradd --system --uid 10001 --gid app --no-create-home --shell /usr/sbin/nologin app

# Standalone layout: server.js at the root, traced node_modules next to it.
# .next/static and public are NOT part of the trace and must be copied beside it.
COPY --from=build --chown=10001:10001 /app/.next/standalone ./
COPY --from=build --chown=10001:10001 /app/.next/static ./.next/static
COPY --from=build --chown=10001:10001 /app/public ./public

USER 10001:10001
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/healthz').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"]

# Kubernetes sets HOSTNAME to the pod name, and the standalone server binds to $HOSTNAME, so an
# image ENV would be overridden there. Set it in the command; exec keeps node as PID 1.
CMD ["sh", "-c", "HOSTNAME=0.0.0.0 exec node server.js"]
