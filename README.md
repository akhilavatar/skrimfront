<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://ai.google.dev/static/site-assets/images/share-ais-513315318.png" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/706eee31-2087-4cf0-9a3f-37d619eee1fc

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
2. Set the `GEMINI_API_KEY` in [.env.local](.env.local) to your Gemini API key
3. Run the app:
   `npm run dev`

## Real Calling (merged from skrimcall, v7)

Audio/video calling is now backed by a real WebRTC engine + signaling server
(previously it was a UI-only mock). See [MERGE_NOTES.md](MERGE_NOTES.md) for
details on what changed and how it works.

## Docker / ECS deployment

`Dockerfile` builds this app as a static SPA and serves it via Nginx
(`nginx.conf`), intended to run as its own ECS service/task alongside a
separate `skrimchat-signaling` backend container in the same cluster.

```
docker build -t skrimchat-main-app .
docker run -p 8080:80 skrimchat-main-app
```

**No environment-specific config is baked into the image at build time.**
The app fetches `/config.json` at runtime (see
[`src/lib/runtimeConfig.ts`](src/lib/runtimeConfig.ts) for the exact
required shape — `apiBaseUrl`, `cognitoUserPoolId`, `cognitoClientId`,
`cognitoDomain`, `cloudfrontDomain`, `s3Bucket`, `razorpayKeyId`,
`awsRegion`), and the Nginx container simply serves whatever
`config.json` file happens to be present at
`/usr/share/nginx/html/config.json` when it starts. This is what lets
the exact same built image be reused across dev/staging/prod — only the
`config.json` sitting alongside it differs per environment.

Concretely, this means:

- `public/config.json` in this repo is a committed **placeholder** (every
  value literally reads `"placeholder-..."`) — it exists only so the
  container always has *some* `config.json` to serve if a deployment step
  is ever skipped, never as a real value source. It gets copied into the
  image automatically as part of the normal Vite build (like any other
  `public/` asset), but it is not something you edit with real values.
- **Do not** commit a `config.json` with real values to this repo, and
  **do not** add real values to the Dockerfile/build.
- Each environment's real `config.json` must be placed into the built
  output directory (`/usr/share/nginx/html/config.json` in the running
  container) as a separate deployment step outside of this image build —
  for example: synced from S3/SSM Parameter Store by an ECS task
  init/sidecar step, mounted in via an ECS volume, or written by a thin,
  per-environment layer/step in your CD pipeline that runs after `docker
  build` and before/at deploy.
