FROM node:24-bookworm-slim AS dependencies
WORKDIR /app
COPY package.json package-lock.json ./
COPY vendor/braces ./vendor/braces
RUN npm ci

FROM node:24-bookworm-slim AS image-worker
WORKDIR /app
ENV NODE_ENV=production
COPY --from=dependencies /app/node_modules/sharp ./node_modules/sharp
COPY --from=dependencies /app/node_modules/@img ./node_modules/@img
COPY --from=dependencies /app/node_modules/semver ./node_modules/semver
COPY --from=dependencies /app/node_modules/detect-libc ./node_modules/detect-libc
COPY scripts/security-image-worker.mjs scripts/security-image-server.mjs ./scripts/
COPY lib/security/raster.ts ./lib/security/raster.ts
USER node
CMD ["node","scripts/security-image-worker.mjs"]

FROM node:24-bookworm-slim AS builder
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY --from=dependencies /app/node_modules ./node_modules
COPY . .
RUN CIRCLE_NODE_TOTAL=2 NODE_OPTIONS=--max-old-space-size=2048 npm run build \
  && node scripts/security-artifacts.mjs

FROM node:24-bookworm-slim AS runner
WORKDIR /app
ARG APOGEE_RELEASE_SHA=local
LABEL org.opencontainers.image.title="Apogee Site" \
      org.opencontainers.image.revision="${APOGEE_RELEASE_SHA}"
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0 \
    APOGEE_RELEASE_SHA=${APOGEE_RELEASE_SHA}
RUN groupadd --system --gid 1001 nextjs \
  && useradd --system --uid 1001 --gid nextjs nextjs
COPY --from=builder --chown=nextjs:nextjs /app/public ./public
COPY --from=builder --chown=nextjs:nextjs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nextjs /app/.next/static ./.next/static
# Ferramenta administrativa estreita: o runner recebe somente o script de
# concessão e o driver necessário, sem levar as demais dependências de build.
COPY --from=builder --chown=nextjs:nextjs /app/package.json ./package.json
COPY --from=builder --chown=nextjs:nextjs /app/scripts/members-grant-admin.mjs ./scripts/members-grant-admin.mjs
COPY --from=builder --chown=nextjs:nextjs /app/scripts/security-forwarder.mjs ./scripts/security-forwarder.mjs
COPY --from=builder --chown=nextjs:nextjs /app/scripts/security-billing.mjs ./scripts/security-billing.mjs
COPY --from=builder --chown=nextjs:nextjs /app/scripts/editorial-access-migrate.mjs ./scripts/editorial-access-migrate.mjs
COPY --from=builder --chown=nextjs:nextjs /app/sql/editorial-access.sql ./sql/editorial-access.sql
COPY --from=builder --chown=nextjs:nextjs /app/scripts/gallery-migrate.mjs ./scripts/gallery-migrate.mjs
COPY --from=builder --chown=nextjs:nextjs /app/scripts/members-avatar-migrate.mjs ./scripts/members-avatar-migrate.mjs
COPY --from=builder --chown=nextjs:nextjs /app/scripts/members-invitations-migrate.mjs ./scripts/members-invitations-migrate.mjs
COPY --from=builder --chown=nextjs:nextjs /app/scripts/radar-billing-migrate.mjs ./scripts/radar-billing-migrate.mjs
COPY --from=builder --chown=nextjs:nextjs /app/scripts/radar-free-opportunity-migrate.mjs ./scripts/radar-free-opportunity-migrate.mjs
COPY --from=builder --chown=nextjs:nextjs /app/scripts/community-access-migrate.mjs ./scripts/community-access-migrate.mjs
COPY --from=builder --chown=nextjs:nextjs /app/scripts/community-guest-checkout-migrate.mjs ./scripts/community-guest-checkout-migrate.mjs
COPY --from=builder --chown=nextjs:nextjs /app/sql/community-guest-checkout.sql ./sql/community-guest-checkout.sql
COPY --from=builder --chown=nextjs:nextjs /app/scripts/member-toolbox-migrate.mjs ./scripts/member-toolbox-migrate.mjs
COPY --from=builder --chown=nextjs:nextjs /app/scripts/member-toolbox-curate.mjs ./scripts/member-toolbox-curate.mjs
COPY --from=builder --chown=nextjs:nextjs /app/lib/toolbox/repositories.mjs ./lib/toolbox/repositories.mjs
COPY --from=builder --chown=nextjs:nextjs /app/lib/toolbox/repository-security.mjs ./lib/toolbox/repository-security.mjs
COPY --from=builder --chown=nextjs:nextjs /app/scripts/member-deliverables-migrate.mjs ./scripts/member-deliverables-migrate.mjs
COPY --from=builder --chown=nextjs:nextjs /app/scripts/member-benefits-migrate.mjs ./scripts/member-benefits-migrate.mjs
COPY --from=builder --chown=nextjs:nextjs /app/scripts/member-benefits-monitor.mjs ./scripts/member-benefits-monitor.mjs
COPY --from=builder --chown=nextjs:nextjs /app/scripts/benefit-source-check.mjs ./scripts/benefit-source-check.mjs
COPY --from=builder --chown=nextjs:nextjs /app/scripts/member-benefit-discovery.mjs ./scripts/member-benefit-discovery.mjs
COPY --from=builder --chown=nextjs:nextjs /app/scripts/automatic-benefit-review.mjs ./scripts/automatic-benefit-review.mjs
COPY --from=builder --chown=nextjs:nextjs /app/scripts/import-benefit-offers.mjs ./scripts/import-benefit-offers.mjs
COPY --from=builder --chown=nextjs:nextjs /app/content/benefit-offers.json ./content/benefit-offers.json
COPY --from=builder --chown=nextjs:nextjs /app/content/benefit-discovery-sources.json ./content/benefit-discovery-sources.json
COPY --from=builder --chown=nextjs:nextjs /app/content/benefit-automatic-rules.json ./content/benefit-automatic-rules.json
COPY --from=builder --chown=nextjs:nextjs /app/scripts/mcp-oauth-migrate.mjs ./scripts/mcp-oauth-migrate.mjs
COPY --from=builder --chown=nextjs:nextjs /app/scripts/google-calendar-worker.mjs ./scripts/google-calendar-worker.mjs
COPY --from=builder --chown=nextjs:nextjs /app/scripts/collection-digest-worker.mjs ./scripts/collection-digest-worker.mjs
COPY --from=builder --chown=nextjs:nextjs /app/scripts/google-calendar-alerts.mjs ./scripts/google-calendar-alerts.mjs
COPY --from=builder --chown=nextjs:nextjs /app/scripts/store-drops-migrate.mjs ./scripts/store-drops-migrate.mjs
COPY --from=builder --chown=nextjs:nextjs /app/scripts/community-contacts-migrate.mjs ./scripts/community-contacts-migrate.mjs
COPY --from=builder --chown=nextjs:nextjs /app/sql/community-contacts.sql ./sql/community-contacts.sql
COPY --from=builder --chown=nextjs:nextjs /app/scripts/members-grant-invitation-manager.mjs ./scripts/members-grant-invitation-manager.mjs
COPY --from=builder --chown=nextjs:nextjs /app/scripts/monthly-detail-migrate.mjs ./scripts/monthly-detail-migrate.mjs
COPY --from=builder --chown=nextjs:nextjs /app/scripts/workshop-voucher-migrate.mjs ./scripts/workshop-voucher-migrate.mjs
COPY --from=builder --chown=nextjs:nextjs /app/drizzle ./drizzle
COPY --from=dependencies --chown=nextjs:nextjs /app/node_modules/postgres ./node_modules/postgres
RUN mkdir -p /app/worker-state && chown nextjs:nextjs /app/worker-state
RUN mkdir -p /app/invoice-lesson && chown nextjs:nextjs /app/invoice-lesson && chmod 700 /app/invoice-lesson
USER nextjs
EXPOSE 3000
CMD ["node", "server.js"]
