# Southern Ohio Waterfowl HQ

A React + TypeScript + MapLibre starter for a statewide Ohio waterfowl field-information website, deployable to Cloudflare Workers with static assets, D1, and R2.

## What is included

- Responsive Ohio map interface with MapLibre navigation and GPS controls.
- Public-land, boat-access, potential-setup, and sighting layer controls.
- Live central-Ohio weather from Open-Meteo, refreshed every 10 minutes.
- Public waterfowl sighting submission and listing backed by Cloudflare D1.
- Cloudflare Worker API with an R2 image-object route.
- GitHub Actions deployment workflow.
- D1 schema migration.

## Critical data status

This starter does **not** contain official ODNR property polygons, verified boat ramps, legal hunting access, migration tracks, or predictive activity scores. The two map markers in `src/data.ts` are deliberately labeled demo placeholders. Do not use them for navigation or hunting decisions.

Before representing a property as legally huntable, ingest current ODNR/land-manager GIS boundaries and verify property-specific waterfowl rules, closures, controlled hunts, access hours, posted areas, and water access. Keep source URL, effective date, last-verified timestamp, and caveats with each feature. Do not infer permission to hunt from public ownership alone.

Historical survey counts are not exact flight paths. Label survey counts, user sightings, telemetry tracks, and model estimates separately. Obtain permission/approved access for ODNR survey datasets before automated use.

## Requirements

- Node.js 20 or 22
- npm
- Cloudflare account for deployment
- GitHub repository for automated deployment
- Optional MapTiler key for satellite imagery

## Local development

```bash
cp .env.example .env.local
npm install
npm run dev
```

Without a MapTiler key the map uses the OpenFreeMap Liberty style. To enable satellite imagery, add `VITE_MAPTILER_KEY=...` to `.env.local`. Use a provider key with domain restrictions and a plan that permits your expected traffic.

## Cloudflare setup

1. Create a D1 database:
   ```bash
   npx wrangler d1 create waterfowl-hq
   ```
2. Copy the returned database ID into `wrangler.toml` in place of `REPLACE_WITH_D1_DATABASE_ID`.
3. Create the R2 bucket:
   ```bash
   npx wrangler r2 bucket create waterfowl-hq-photos
   ```
4. Apply the migration locally:
   ```bash
   npm run db:migrate:local
   ```
   Then apply remotely:
   ```bash
   npm run db:migrate:remote
   ```
5. Add your Cloudflare account ID to your local Wrangler login or environment.
6. Test:
   ```bash
   npm run build
   npm run cf:dev
   ```
7. Deploy:
   ```bash
   npx wrangler login
   npm run cf:deploy
   ```

`wrangler.toml` uses a Worker with static assets from `dist`, so the frontend and `/api/*` routes deploy together. Replace the D1 placeholder before deploying.

## GitHub deployment

1. Push this project to a GitHub repository, with the default branch named `main`.
2. In GitHub repository Settings → Secrets and variables → Actions, add:
   - `CLOUDFLARE_API_TOKEN` — token with Workers Scripts edit and D1/R2 permissions needed for your setup.
   - `CLOUDFLARE_ACCOUNT_ID`.
3. Replace the D1 database ID in `wrangler.toml`.
4. Push to `main`. The workflow builds and deploys with Wrangler.

For production, set `ALLOWED_ORIGIN` in `wrangler.toml` to your exact website origin instead of `*`. Restrict MapTiler keys by allowed domain.

## Data/API

- `GET /api/health`
- `GET /api/sightings`
- `POST /api/sightings` JSON:
  ```json
  {
    "species": "Mallard",
    "count": 3,
    "observed_at": "2026-12-22T14:30:00-05:00",
    "latitude": 40.1,
    "longitude": -82.9,
    "notes": "Observed over open water"
  }
  ```
- `POST /api/photos/{key}` accepts an image body up to 8 MB and stores it in R2.
- `GET /api/photos/{key}` returns the stored object.

## Security and next steps

This is a public MVP scaffold, not a production community platform. Sighting submission is currently anonymous and rate limiting, moderation, abuse controls, and user authentication are not implemented. Do not upload sensitive/private blind coordinates. Before public launch, add Cloudflare Turnstile, per-IP/API rate limiting, moderation and deletion workflows, privacy controls, and account authentication. Add a server-side photo upload authorization flow before accepting community uploads at scale.

Next development milestones:
1. Import and validate ODNR public-land polygons and property rules.
2. Add verified boat ramps and water access points.
3. Add location-specific weather and wind vectors.
4. Connect approved historical waterfowl survey sources and eBird data under applicable terms.
5. Add separate layers for observations, telemetry, and model-generated estimates.
6. Add secure user accounts and private saved places.
