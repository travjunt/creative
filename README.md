# Creative Proposal Builder

An internal Agility tool that turns a brand brief (or just a website URL) into a
proposal-ready creative package: brand-aware personas, a strategy/profile, and a
gallery of generated assets — avatars, transparent PNGs, headshots, bokeh
headshots, scene banners, mood boards, and more — all using Google's Gemini
models for text + image generation.

> **Status:** active development on branch `v2-dev`. The whiteboard session
> notes that drove the V2 redesign live in
> [`docs/meetings/2026-05-04-whiteboard/notes.md`](docs/meetings/2026-05-04-whiteboard/notes.md).

---

## What it does

The app walks you through five steps and produces a downloadable asset gallery
at the end:

| Step | What happens |
|---|---|
| 0 — Brief | Upload a PDF/doc/text brief OR start from scratch |
| 1 — Brand | Pulls fonts/colors/logos/positioning from the brand's website (AI-inferred); editable |
| 2 — Personas | Generates target personas from the brief + brand research |
| 3 — Strategy | Creates the creative-collection profile (direction, emotional theme, sample copy/CTA) |
| 4 — Assets | Renders avatars, headshots, scene banners, mood boards, etc. for each persona |

Outputs land in `output/` and can be optionally pushed to a Google Drive
folder.

---

## Prerequisites

- **Node 20+** (developed on Node 25). `node --version` to check.
- **A Gemini API key.** Get one at <https://aistudio.google.com/apikey>.
  (The app uses the `@google/genai` SDK and calls `gemini-2.5-pro` for text and
  `gemini-2.5-flash-image-preview` for image generation.)
- *(Optional)* **Google Drive credentials** if you want to upload generated
  assets directly to Drive.

---

## Setup

```bash
git clone <this-repo-url>
cd proposal-tool

# install dependencies
npm install

# create your local env file from the template
cp .env.example .env
# then open .env and paste your Gemini API key
```

---

## Run it

```bash
node --env-file=.env src/server.mjs
```

Then open <http://localhost:3000>.

> ⚠️ **The `--env-file=.env` flag is required.** Running `node src/server.mjs`
> without it will fail with `GEMINI_API_KEY is not set`.

There's also an `npm start` script, but the explicit command above is the
canonical one used during development.

---

## Project layout

```
src/
  server.mjs                     Express server + API routes
  pipeline.mjs                   Orchestrates the multi-step asset generation
  services/
    brand-researcher.mjs         Step 1 — scrape + infer from a website
    brief-parser.mjs             Step 0 — extract brand/persona from uploaded brief
    persona-generator.mjs        Step 2
    strategy-generator.mjs       Step 3
    scene-config-generator.mjs   Step 4 prep — picks scenes per asset
    asset-generator.mjs          Step 4 — calls Gemini image model
    compositor.mjs               Mood-board tile composition (sharp)
    drive-uploader.mjs           Optional Drive push
    profile-saver.mjs            "Save brand" persistence
    logo-fetcher.mjs             Logo extraction helpers

public/                          Vanilla JS / CSS frontend (no build step)
output/                          Generated assets (gitignored)
uploads/                         Temp upload staging (gitignored)
docs/meetings/                   Meeting notes & whiteboard sessions

test-banner.mjs                  Standalone scene-banner test harness
test-mood-board.mjs              Standalone mood-board test harness
test-origin.mjs                  Standalone end-to-end test for "Origin" brand
```

---

## Test harnesses

Three standalone scripts let you iterate on individual asset types without
running the full pipeline:

```bash
node --env-file=.env test-banner.mjs       # scene-banner generation
node --env-file=.env test-mood-board.mjs   # mood-board composition
node --env-file=.env test-origin.mjs       # full pipeline end-to-end
```

---

## Branches

- **`main`** — last stable snapshot (`V.1.1`).
- **`v2-dev`** — active development. V2 features include:
  - Bulk brief upload with source tagging
  - Optional product image + aspiration tile in the mood board
  - Redesigned gallery sections
  - Agility light-mode design system across the full app

---

## Troubleshooting

- **`GEMINI_API_KEY is not set`** — you forgot the `--env-file=.env` flag, or
  your `.env` is missing/empty.
- **Image generation slow / hangs** — Gemini's image model occasionally rate-
  limits. Retry; the pipeline retries automatically.
- **Drive upload errors** — Drive integration is optional; ignore unless you've
  configured Google credentials.

---

## Contact

Eric Wood — eric.wood@agilityads.com
