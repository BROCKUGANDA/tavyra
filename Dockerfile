# TAVYRA production image — Next.js standalone output.
# Build:  docker build -t tavyra:1.0.0 --build-arg NEXT_PUBLIC_SITE_URL=https://tavyra.example.com .
# Run:    docker run -e DATABASE_URL=file:/data/tavyra.db -e SESSION_SECRET=... \
#           -e NEXT_PUBLIC_SITE_URL=https://tavyra.example.com -v tavyra-data:/data -p 3000:3000 tavyra:1.0.0
# The DATABASE_URL file's directory must be a writable mounted volume.
# Apply schema before first boot: bunx prisma migrate deploy (see README).

FROM oven/bun:1 AS build
WORKDIR /app
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile
COPY . .
ARG NEXT_PUBLIC_SITE_URL=http://localhost:3000
ARG NEXT_PUBLIC_DEMO_OPERATOR_ENABLED=false
ENV NEXT_PUBLIC_SITE_URL=$NEXT_PUBLIC_SITE_URL
ENV NEXT_PUBLIC_DEMO_OPERATOR_ENABLED=$NEXT_PUBLIC_DEMO_OPERATOR_ENABLED
RUN bunx prisma generate && bun run build

FROM oven/bun:1-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3000
ENV HOSTNAME=0.0.0.0
# Standalone server + traced node_modules, static assets, public files,
# and the Prisma schema/migrations for `migrate deploy` at boot time.
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static
COPY --from=build /app/public ./public
COPY --from=build /app/prisma ./prisma
# Run unprivileged. /data is the documented DATABASE_URL volume mount point;
# a fresh volume inherits this ownership. For a pre-existing root-owned
# volume run once: docker run --rm -v <vol>:/data oven/bun:1-slim chown -R 1000:1000 /data
RUN mkdir -p /data && chown -R bun:bun /app /data
USER bun
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD bun -e "const r = await fetch('http://127.0.0.1:3000/api/health'); process.exit(r.ok ? 0 : 1)"
CMD ["bun", "server.js"]
