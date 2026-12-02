# =====================================================================
# PANGUA DIGITAL — imagen para DESPLIEGUE DEMOSTRATIVO (un contenedor).
# Base PostgreSQL embebida (PGlite) y documentos en el volumen /app/.data.
# No usar para producción real: ver docs/hoja-de-ruta-produccion.md.
# =====================================================================
FROM node:22-slim AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm run build && npm prune --omit=dev

FROM node:22-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3100 PGLITE_DIR=.data/pglite STORAGE_DIR=.data/archivos
# Usuario sin privilegios
RUN groupadd -r pangua && useradd -r -g pangua -d /app pangua
COPY --from=build --chown=pangua:pangua /app/package.json ./
COPY --from=build --chown=pangua:pangua /app/node_modules ./node_modules
COPY --from=build --chown=pangua:pangua /app/.next ./.next
COPY --from=build --chown=pangua:pangua /app/next.config.mjs ./
COPY --from=build --chown=pangua:pangua /app/supabase ./supabase
COPY --from=build --chown=pangua:pangua /app/db ./db
RUN mkdir -p /app/.data && chown pangua:pangua /app/.data
USER pangua
VOLUME ["/app/.data"]
EXPOSE 3100
HEALTHCHECK --interval=30s --timeout=5s --start-period=60s CMD node -e "fetch('http://localhost:3100/').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
# AUTH_SECRET es obligatorio (mínimo 32 caracteres): docker run -e AUTH_SECRET=...
CMD ["npx", "next", "start", "-p", "3100"]
