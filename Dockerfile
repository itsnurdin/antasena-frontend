# syntax=docker/dockerfile:1

ARG BUN_IMAGE=oven/bun:1.3.14@sha256:e10577f0db68676a7024391c6e5cb4b879ebd17188ab750cf10024a6d700e5c4
ARG NODE_IMAGE=node:22.23.5-slim@sha256:e9f565d32859f0cbfb52125eafe8be39390f24dac302dc3cdf566e8ba3ab21ee

# ---- deps: install from the lockfile only ----
FROM ${BUN_IMAGE} AS deps
WORKDIR /app
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile

# ---- build ----
# Node, not Bun, runs `next build`: Bun's runtime died with SIGILL (exit 132) on Docker Desktop in
# the first cold-start test, and the standalone output runs on Node anyway. Bun only installs.
FROM ${NODE_IMAGE} AS build
WORKDIR /app
# NEXT_PUBLIC_* is inlined into the client bundle at build time. Changing it needs a rebuild.
# Empty is the release value (decision A8): the browser calls the same origin, `/api/...` behind the
# Ingress, one image for every environment. The source has no localhost fallback, so a build that
# forgets the argument cannot call the visitor's own machine. A non-empty value is for local dev.
ARG NEXT_PUBLIC_API_URL=""
ARG ANTASENA_LOCAL_API_PROXY=""
ENV NEXT_PUBLIC_API_URL=${NEXT_PUBLIC_API_URL} \
    ANTASENA_LOCAL_API_PROXY=${ANTASENA_LOCAL_API_PROXY} \
    NEXT_TELEMETRY_DISABLED=1
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# Local companion artwork in public/ is copied into the runtime image below.
# Unit fixtures use the release same-origin default, independent of the local image's API URL.
RUN npm run check && npm run typecheck && NEXT_PUBLIC_API_URL="" npm run test:coverage
RUN mkdir -p public && npm run build \
 && test -d .next/static \
 && status=0 \
 && { grep -rilE 'fonts[.]googleapis[.]com|fonts[.]gstatic[.]com' .next || status=$?; } \
 && test "$status" -eq 1 \
 && echo "P-02.14: zero Google Fonts host references in .next"

# ---- runtime: standalone server on plain Node, no package manager ----
FROM ${NODE_IMAGE} AS runtime
ARG VCS_REF
LABEL org.opencontainers.image.title="Antasena UI" \
      org.opencontainers.image.source="https://github.com/nurdins-dci/antasena-frontend" \
      org.opencontainers.image.revision="${VCS_REF}"
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000
WORKDIR /app

# The runtime only runs `node server.js`. The base image's bundled npm, npx and corepack are never used here and
# carried 41 of the 45 HIGH/CRITICAL Node findings of trivy on 2026-11-24 (tar, brace-expansion, minimatch, glob, ...).
RUN groupadd --system --gid 10001 app \
 && useradd --system --uid 10001 --gid app --no-create-home --shell /usr/sbin/nologin app \
 && rm -rf /usr/local/lib/node_modules/npm /usr/local/lib/node_modules/corepack \
      /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack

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
