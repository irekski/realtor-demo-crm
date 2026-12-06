# Larchmere Realty: realtor demo site + agent admin

A complete, fictional real-estate agent website with a small admin "CRM" behind it, built on **Cloudflare Workers** with no framework and no runtime dependencies. Everything in it is invented: the brokerage, the agent, the homes, addresses, prices, reviews, phone number and email (see `CREDITS.md` for the stock photo sources).

Run it locally with the instructions below. Screenshots of the home page, a listing and the admin:

| Home | Listing | Admin |
|---|---|---|
| ![Home](docs/home.png) | ![Listing](docs/listing.png) | ![Admin](docs/admin.png) |

## Features
- Static, fast pages: home, listings (filterable), listing detail, neighbourhood guides, sell/evaluation form, about, contact. Self-hosted fonts, responsive images (WebP), no trackers, `noindex`.
- Listing detail pages get per-listing title, description, canonical URL and JSON-LD injected by the Worker (HTMLRewriter).
- Showing requests and enquiries are stored as leads.
- Password-protected admin (`/admin/`): add, edit, publish/draft/sold, feature and delete listings; upload photos (resized in the browser); read and handle enquiries; one-click "Reset demo data".
- Storage is a single SQLite-backed **Durable Object** (listings, photo blobs, leads), so it works on the free plan with no D1/R2 setup.
- Accessibility checks included (`scripts/contrast.py` verifies WCAG contrast for every colour pair).

## Stack
Python 3 build script (`build.py`, writes `site/`), vanilla JS/CSS, Cloudflare Workers + static assets + Durable Objects, Playwright (optional, for the scripts).

## Layout
- `src/`: CSS, JS, images, fonts and the admin UI. `build.py` renders the pages into `site/` (generated, git-ignored).
- `worker/index.js`: routes, API, auth. `worker/store.js`: the Durable Object. `worker/seed.js`: the 9 sample homes.
- `scripts/`: `contrast.py`, `shots.py` (screenshots + overflow/console checks), `e2e.py` (admin flow against a running URL), `readme_shots.py`, `check_motion.py`.

## Run locally
```bash
python3 build.py                       # needs Python 3 only
echo 'ADMIN_PASSWORD=choose-a-local-password' > .dev.vars
npx wrangler dev --local               # http://localhost:8787, admin at /admin/
```
End-to-end admin test (needs `pip install playwright pillow` and Chrome):
```bash
E2E_ADMIN_PASSWORD=choose-a-local-password python3 scripts/e2e.py http://localhost:8787
```
Reset the sample data any time from Admin → Listings → Reset demo data.

## Deploy
```bash
python3 build.py
npx wrangler secret put ADMIN_PASSWORD   # after the first deploy, or use `wrangler deploy` then set it
npx wrangler deploy
```
`wrangler.toml` contains no account id; Wrangler uses the account you are logged in to. Set `SITE_BASE=https://your.domain python3 build.py` before building so canonical URLs and the sitemap use your domain.

## Going further
Swap the Durable Object for D1 (listings, leads) + R2 (photos), replace the shared password with per-user login (or Cloudflare Access), add email/SMS lead notifications, and replace the stock photos.

## Licence
MIT (code). Photos are from Unsplash under the Unsplash licence; see `CREDITS.md`.
