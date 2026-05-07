# Whiteboard Session — Proposal Tool / Brand Creative Pipeline

**Date:** 2026-05-04
**Attendees:** Eric Wood, Daniel (Eric's boss), Parker (coworker). Brief drop-in by Scott (CFO) ~1:06.
**Artifacts:** [`whiteboard.jpg`](./whiteboard.jpg) · [`transcript.md`](./transcript.md) (full speaker-labeled transcript via Gemini)
**Target deadline:** End of May 2026 ("end of Q2") for the in-app version of this flow.

---

## TL;DR

Daniel's hard line: **the proposal tool reads its inputs only from the Agility platform** (Intelligence, Personas, Value Props), not the open web — with one exception: when a website URL is supplied inside the platform, the tool may scrape that URL.

The pipeline now has a clean shape:

```
Platform inputs (Intelligence, Personas, Value Props, Brand websites)
        │
        ▼
┌──────────────────────────────────┐    ┌──────────────────────────┐
│  Brand Guide Reference           │    │  Avatar Development      │
│  (auto-built from website,       │    │  (7 decision steps,      │
│   editable, links to real PDF)   │    │   3 required / 4 opt'l)  │
└──────────────────────────────────┘    └──────────────┬───────────┘
                                                       │
                                                       ▼
                                        ┌─────────────────────────────┐
                                        │  Creative Collection Profile│
                                        │  (renamed from "brief")     │
                                        └──────────────┬──────────────┘
                                                       │
                                                       ▼
                                        ┌─────────────────────────────┐
                                        │  Creative Outputs           │
                                        │  Avatar / PNG / Headshot /  │
                                        │  Bokeh / Scene Banner /     │
                                        │  Mood Board / YAS Story-    │
                                        │  world  +  (Phase 2)        │
                                        │  Tearsheet / YAS / Ad       │
                                        │  Carousel                   │
                                        └─────────────────────────────┘
```

Key naming decisions ratified:
- `Brief` → **`Profile`** (brief is campaign-level / temporary; profile is evergreen for a creative collection).
- `Brand Guide` → **`Brand Guide Reference`** (our standardized, minimal version that links to the client's full brand guide).
- `Creative Strategy` (old proposal terminology) is dissolved into the **Brand Guide Reference** + **Creative Collection Profile**.

---

## Whiteboard reconstruction

Left-to-right, top-to-bottom, the whiteboard reads:

**Lane labels (left margin):** Jeremy · Jillian · Kayla · Eric + Parker
*(Likely "who owns / cycles on what" lanes — Eric & Parker are explicitly tagged on the build tasks at the bottom-left.)*

**Top half — INPUTS row:**

| Source | Notes |
|---|---|
| Brand Guide | Up-and-to-the-left — input that *can* exist, but we automate v1 from the website |
| Websites | Plural — sometimes 2 brands, sometimes a separate landing-page domain |
| Competitors Websites | Pulled from Intelligence v2 |
| Intelligence | Blake's team is shipping v2 in time for us to read from it |
| Personas | Already in platform |
| Value Prop + Creative Collection | Buying priorities probably move *into* the value prop (TBD with Blake) |

**Center column — AVATAR DEVELOPMENT (7 steps, with required/optional + count ranges):**

| # | Decision | Required? | Range |
|---|---|---|---|
| 1 | Demographics (age, sex, race, wealth, geo, build, etc.) | ✓ Required | 1–3 |
| 2 | Social Group + Visual Identity Markers | ✓ Required | 2–3 |
| 3 | Moods + Demeanor | optional | 2–3 |
| 4 | Activities + Contexts | ✓ Required | 3–5 |
| 5 | Locations | optional | 2–5 |
| 6 | Wardrobe | optional | 2–5 |
| 7 | Supporting People | optional | 1–3 |
| 8 | Story World Scenes | ✓ Required | 3–5 |

(In transcript Eric calls out the three required vs. four optional split — locations was actually held as required in the verbal pass; Activities + Contexts and Demographics were both confirmed required. We'll need to lock the final required set when building the UI.)

**Bottom half — OUTPUTS row:**

- **Brand Guide Reference** — Fonts, Colors, Logos, Mission, Vision, Messaging
- **Creative Collection Profile** — Creative Direction, Emotional Theme, Sample Copy, Sample CTA
- **Creative Outputs** (right block):
  - Avatar (Full Body, Studio Background)
  - Transparent PNG (Full Body)
  - Headshot (White Background, Transparent PNG)
  - Bokeh Headshot
  - Scene Banner ⭐ ⟶ Tearsheet ⭐ *(Phase 2)*
  - Mood Board ⭐ ⟶ YAS ⭐ *(Phase 2 — yacht/spokesperson video)*
  - YAS Story World ⭐ ⟶ Ad Carousel ⭐ *(Phase 2)*

The starred (⭐) right column is the **Phase 2** group — gated on the "AI Ad Builder" being built.

**Bottom-left — Eric + Parker tasks:**
1. Automate Brand Guide Reference
2. Connect tool to use platform (i.e. read from Intelligence/Personas/Value Props instead of scraping)
3. Update Creative Profile
4. Ship into app
5. Ad Builder

---

## Thematic summary

### 1. Inputs come from the platform, not the open web
- Daniel: "Build your tool to get this from the platform." Hard line, but he's open to being talked out of it.
- The tool may still scrape a **website URL** that lives inside the platform — e.g. `ride-rfn.com` listed in the brand record. That's the only "off-platform" call.
- Blake's **Intelligence v2** ships in time for this work and will already contain competitive positioning, differentiation, competitor websites, etc. — Daniel doesn't want creative to start with strategy consulting; that's the PSC's job upstream.
- Buying priorities currently live on persona but should probably move to the **value prop** (open question for Blake).

### 2. Brand Guide Reference (replaces today's "brand guide" block)
- Eric's automation already does this — scrape website → infer fonts/colors/logos/positioning. Just needs to be reorganized into the standardized "Brand Guide Reference" page.
- Three sources, one canonical page:
  - **Pre-signature:** AI-inferred from website (clearly tagged as inferred).
  - **Post-signature, client gives PDF:** AI parses it, fills the same standard format, lists what's missing.
  - **Post-signature, client gives nothing:** brand-guide-builder walks them through.
- Always link out to the client's full brand guide; our version is a **quick-reference subset** of what advertisers actually need.
- Parker's framing that landed: "We might get 96 pages or 2 pages — we want a consistent 3-page version of just what we need to do our job."
- This page lives **under Creative**, at the same altitude as a Creative Collection.

### 3. Naming: Brief vs. Profile
- Parker's reframe: **brief = directive/temporary (campaign-level); profile = evergreen (collection-level guard rails).** Daniel agreed on the spot.
- In-app rename: `brief` → `profile` (one line change in the app, plus rebuilding the fields inside).
- Eric's clarification: a Creative Collection spans many campaigns / many initiatives over 18+ months. Same value prop, same persona, same buying priorities.
- The industry-language tension: "campaign" means different things to a media buyer vs. a creative director vs. Trade Desk. Adopt **Google/Meta's "ad" + "asset"** vocabulary where possible.

### 4. Avatar development as a guided decision flow
- Avatar is a *representative* of the persona, not the persona itself — same way a director casts from a pool.
- Up to **3 demographic variants** allowed (e.g. African-American / Asian-American / Caucasian NBA fan) — same shots, swap subject, AI replicates the edit timeline.
- Each step in the 7-step flow:
  - AI pre-fills a suggested answer.
  - User can **accept / lightly edit / overwrite / "let AI decide"**.
  - 3–5 generated options before committing.
  - Human-in-the-loop at every decision so the AI can't drift unchecked.
- "Story world" — Eric's term, Daniel initially worried it sounded too soft, kept it after Parker / Eric showed it's the bridge from data → emotional storytelling.
- Decision-fatigue is the failure mode to avoid for PSCs.

### 5. Creative Outputs — Phase 1 vs. Phase 2

**Phase 1 (in scope by end of May):**
- Avatar (full body, studio bg)
- Transparent PNG full-body — used in QBR decks (Colin's request)
- Headshot (white bg + transparent PNG variant) — small-tile use in app persona pages
- Bokeh headshot — used next to quotes in proposal accordion
- Scene Banner — currently the **most-used asset** alongside the avatar
- Mood Board (9-tile) — needs refinement; question raised: does the color tile belong if brand colors are fixed? RFN counter-example: race lane = red/blue, trail lane = black/gray.
- YAS Story World

**Phase 2 (after Ad Builder is built):**
- Tearsheet
- YAS (yacht/spokesperson video) — Parker still owns this; will pull avatar + mock ads out of the proposal builder once pipeline exists
- Ad Carousel — Daniel's quick win: build a small Agility ad set, use it as a universal carousel for now; revisit bespoke per-client later. Eric agreed; Alberto could overlay Agility ads on the existing carousel template.
- Mock display ads

### 6. Process / handoffs
- **Trigger:** PSC creates a new Creative Collection in app → flow kicks off → Brand Guide Reference auto-populates the moment a website URL is on file → avatar dev flow runs once Intelligence + Personas + Value Props exist.
- **By end of May:** any of {Eric, Daniel, Parker, Kayla, Jeremy} can run the full flow. PSCs adopting it is a Q3 problem.
- **Approval:** PSC generates assets and approves them inline — there is no separate approval gate before they go to Parker for the YAS.
- **The vision Eric stated at 1:40:** "We took this from a technical requirements gathering process and turned it into a compelling, emotional and resonant storytelling process." That's the framing for stakeholder pitches.

### 7. Open / parking-lot items
- **Buying priorities → value prop relocation** — needs Blake conversation. Eric's framing: BP is "an aspect of the value prop weighted differently for this persona, that copy can highlight."
- **Mood board tile #3 (colors)** — keep, kill, or make it secondary-color-per-collection? RFN-style sub-brand color treatment is a reason to keep it conditionally.
- **Cycle on field set for Brand Guide Reference** — Eric/Parker draft a "good standard mid-market brand guide" minimalist field list, then cycle with Daniel + Kaylin.
- **3D / multi-angle avatar reference** — punt for now. Becomes important once spokespeople need recognizable consistency across many shoots.
- **"Creative Strategy" (old term)** — confirmed dissolved; every sub-element now lives in either Brand Guide Reference or Creative Collection Profile.
- **Pose / body positioning prompt for full-body avatar** — Eric & Daniel agreed: leave neutral, no decision step needed.
- **Definitional alignment** — adopt "ad / asset" from Google + Meta vocabulary where possible. Don't invent novelty terms.

---

## Action checklist — what's next

### Immediate (this week)
- [ ] Eric: save these notes, transcript, and whiteboard photo under `docs/meetings/2026-05-04-whiteboard/` (✅ done by this commit).
- [ ] Eric: open a working doc with the **draft minimalist Brand Guide Reference field list** and share with Parker + Daniel + Kaylin for cycling.
- [ ] Eric: schedule 30 min with **Blake** to (a) confirm Intelligence v2 ship date, (b) discuss moving buying priorities onto value prop, (c) align on where Brand Guide Reference lives in the platform IA.
- [ ] Eric: spike the in-app rename plan — `brief` → `profile` — including which files/components touch the term, so a single PR can land it cleanly when the time comes.

### Build queue (target: end of May / Q2)
- [ ] **Brand Guide Reference automation** — restructure the existing scrape → reformat output into the standardized field set. Tag each field as `inferred` vs. `from_brand_guide` vs. `manual`.
- [ ] **Brand Guide upload + parse** — upload a PDF, AI fills the standardized format, lists what's missing.
- [ ] **Brand Guide Builder** — guided flow for clients with no formal brand guide.
- [ ] **Avatar Development flow (7 steps)** — required: 1, 2, 4, 8 (TBD); optional rest. Each step: AI suggestion → 3–5 options → accept/edit/override.
- [ ] Lock the **3 required vs. 4 optional** split formally (whiteboard and transcript disagree slightly).
- [ ] **Creative Collection Profile page** — rename, redesign fields per Eric/Parker proposal, cycle with Daniel + Kaylin.
- [ ] **Phase 1 outputs polish** — tighten avatar / transparent PNG / headshot / bokeh headshot / scene banner / mood board / YAS storyworld so they're proposal-ready end-to-end.
- [ ] **Mood board refinement** — decide tile #3 fate; refine the other 8 tiles for consistency.
- [ ] **3-variant avatar pipeline** — automate "same shots, different subject" replication (the demographic-A/B/C use case Eric described).
- [ ] **Universal Agility Ad Carousel** — Alberto overlay Agility ads on existing carousel template; ship as the universal placeholder until bespoke is feasible.

### Phase 2 / parallel track
- [ ] **AI Ad Builder** — own track; gates Tearsheet, mock display ads, bespoke Ad Carousel.
- [ ] **YAS pipeline integration** — pass approved avatar + mock ads from proposal builder into Parker's YAS workflow.
- [ ] **3D / multi-angle avatar model generator** — design spike, not implementation, until spokesperson use case shows up.

---

## Suggested pathways forward

Three credible ways to sequence the work. Pick one — they're not additive.

### Pathway A — "Inputs first, then flow" (Daniel's hard line, literal read)
Spend the first ~2 weeks getting the platform-input integration solid: Intelligence v2 read, Personas read, Value Props read, website URL pickup. Only then start building the avatar dev flow on top of real platform data. **Pro:** the May deliverable demos against real client data end-to-end. **Con:** front-loads dependencies on Blake's team — if Intelligence v2 slips, the whole tool slips.

### Pathway B — "Flow first, mock the inputs" (recommended — fastest learning)
Build the Avatar Development 7-step flow + Brand Guide Reference + Creative Collection Profile against **mocked platform data** in your local sandbox first, while Blake's team finishes Intelligence v2. Swap the data layer to real platform reads in the final week of May. **Pro:** decouples your timeline from Blake's; gives Daniel/Kaylin/Jeremy something to cycle on by mid-May. **Con:** one risky integration sprint at the end. Mitigation: keep the data-access layer behind a single adapter from day one.

### Pathway C — "Vertical slice on one brand" (highest stakeholder confidence)
Pick one real brand (RFN is the recurring example throughout the meeting) and build the whole pipeline end-to-end for **that one brand** — even if it's hardcoded in places — by ~May 15. Ship a demo. Then generalize in the back half of the month. **Pro:** Daniel gets to *see* the storytelling vision Eric pitched at 1:40 ("technical requirements → emotional resonant storytelling") working on a brand he already knows. **Con:** generalization risk — you're building twice.

**My read:** Pathway B is the best fit given the stated end-of-May target and the Blake dependency. Pathway C is worth folding in as a *demo milestone* on top of B — i.e. when the flow works, run RFN through it as the showcase build.

The next decision Eric needs to make is: lock the required vs. optional set for the 7 avatar-development steps, and lock the field list for Brand Guide Reference. Both are gating questions that everything else depends on.
