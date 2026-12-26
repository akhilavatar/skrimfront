# =========================================================
# Dockerfile — SkrimChat main-app (static SPA container)
#
# Builds the Vite/React app and serves the static output via Nginx.
# Intended to run as its own ECS service/task, alongside a SEPARATE
# `skrimchat-signaling` backend container in the same ECS cluster —
# this container only ever serves the static frontend bundle; it does
# not talk to Postgres/Redis/Cognito itself.
#
# PRODUCTION FIXES (two things this image needs to work behind the ALB):
#  1. VITE_SIGNALING_URL is a BUILD-TIME value (read by
#     src/lib/getSignalingUrl.ts via import.meta.env). It must be passed in
#     at build time, e.g.:
#       docker build --build-arg VITE_SIGNALING_URL=https://api.skrimchat.app -t skrimchat-frontend .
#     Without it, the app falls back to same-origin /ws on the frontend
#     host, which nginx cannot serve, and all real API calls fail.
#  2. config.json is generated at CONTAINER START by docker-entrypoint.sh
#     from the task definition's environment variables (API_BASE_URL,
#     COGNITO_USER_POOL_ID, COGNITO_CLIENT_ID, COGNITO_DOMAIN,
#     CLOUDFRONT_DOMAIN, S3_BUCKET, RAZORPAY_KEY_ID, AWS_REGION),
#     overwriting the committed placeholder.
#
# IMPORTANT — runtime config, not build-time config:
# This image deliberately does NOT bake any environment-specific values
# (API base URL, Cognito user pool/client IDs, S3 bucket name, Razorpay
# key, AWS region, etc.) in at build time. The app fetches `/config.json`
# at runtime and reads every environment-specific value from it — see
# `src/lib/runtimeConfig.ts` for the exact required shape:
#
#   {
#     "apiBaseUrl": "...",
#     "cognitoUserPoolId": "...",
#     "cognitoClientId": "...",
#     "cognitoDomain": "...",
#     "cloudfrontDomain": "...",
#     "s3Bucket": "...",
#     "razorpayKeyId": "...",
#     "awsRegion": "..."
#   }
#
# This means the SAME built image can be reused across dev/staging/prod
# — the only thing that differs per environment is which `config.json`
# file sits at /usr/share/nginx/html/config.json in the running
# container. That file is placed there as a SEPARATE, per-environment
# deployment step (e.g. synced from S3/SSM, mounted, or layered on in a
# thin per-environment build step in your CD pipeline) — it must never
# be committed to this repo with real values. See README.md for details.
#
# Note: `public/config.json` in this repo is a committed PLACEHOLDER
# (all values literally say "placeholder-..."), which `npm run build`
# copies verbatim into dist/config.json like any other Vite public/
# asset. That placeholder therefore does end up baked into this image
# by default — this is intentional and harmless (it contains no real
# values), and exists only so the container always has SOME
# /config.json to serve (fails loudly/obviously rather than 404ing) if
# a deployment step forgets to overwrite it. Every real deployment MUST
# overwrite this file with the environment's real config.json.
# =========================================================

# ---------------------------------------------------------
# Stage 1: build — compile the Vite/React app to static assets
# ---------------------------------------------------------
FROM node:20-alpine AS build

WORKDIR /app

# Copy only the manifest files first so `npm install` is cached as its
# own Docker layer and only re-runs when dependencies actually change.
COPY package.json package-lock.json ./
RUN npm install

# Now copy the rest of the source and build.
COPY . .

# Build-time signaling URL (see PRODUCTION FIXES #1 above). Vite only
# exposes VITE_-prefixed vars, and picks them up from the environment.
ARG VITE_SIGNALING_URL
ENV VITE_SIGNALING_URL=$VITE_SIGNALING_URL

# Optional TURN server for calls (see .env.example and webrtc.ts
# getIceServers). Pass with --build-arg; empty means STUN only.
ARG VITE_TURN_URL=
ARG VITE_TURN_USERNAME=
ARG VITE_TURN_CREDENTIAL=
ARG VITE_TURN_SERVERS=
ENV VITE_TURN_URL=$VITE_TURN_URL VITE_TURN_USERNAME=$VITE_TURN_USERNAME VITE_TURN_CREDENTIAL=$VITE_TURN_CREDENTIAL VITE_TURN_SERVERS=$VITE_TURN_SERVERS

# Skrim Rail: on by default (sidebar row and Discover card). "false" hides it (see .env.example).
ARG VITE_RAIL_ENABLED=true
ENV VITE_RAIL_ENABLED=$VITE_RAIL_ENABLED

RUN npm run build

# ---------------------------------------------------------
# Stage 2: serve — Nginx serving the built static assets
# ---------------------------------------------------------
FROM nginx:alpine AS serve

# Custom Nginx config: SPA fallback so client-side routing (react-router)
# resolves correctly on a deep link/hard refresh instead of 404ing, plus
# basic static-asset caching. See nginx.conf for details.
COPY nginx.conf /etc/nginx/conf.d/default.conf

# Copy the built static assets (index.html, /assets, config.json
# placeholder, etc.) into Nginx's default serving directory.
#
# This repo's `npm run build` also bundles a server.cjs (used by an
# alternative Node/Express deployment path this Dockerfile does not use)
# into dist/ alongside the static client assets. That bundle is
# irrelevant to this nginx-only static deployment and is deliberately
# removed below so it's never exposed as a publicly downloadable file.
COPY --from=build /app/dist/ /usr/share/nginx/html/
RUN rm -f /usr/share/nginx/html/server.cjs /usr/share/nginx/html/server.cjs.map

# config.json for a REAL environment is intentionally NOT baked in here
# beyond the harmless committed placeholder described above — it must
# be placed/overwritten at /usr/share/nginx/html/config.json as a
# separate, per-environment deployment step before this container
# serves real traffic. See README.md.

# Runtime config.json generation (see PRODUCTION FIXES #2 above).
# The sed strips Windows CRLF line endings so the script runs on Linux.
COPY docker-entrypoint.sh /skrim-entrypoint.sh
RUN sed -i 's/\r$//' /skrim-entrypoint.sh && chmod +x /skrim-entrypoint.sh

EXPOSE 80

ENTRYPOINT ["/skrim-entrypoint.sh"]
CMD ["nginx", "-g", "daemon off;"]
