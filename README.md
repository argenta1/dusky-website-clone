# Tallied Website

Landing page for **Tallied** ("Reminders that remember") — the household reminders app
(formerly Nell), built on the skeleton and WebGL shader engine of the Dusky website clone
(`dusky.framer.media`), re-skinned to the Tallied brand.

**Status: local preview.** The app is unreleased (development builds on test devices), so the
site uses a truthful "Coming to iPhone" conversion area — no App Store badge, no waitlist form.
Nothing here is deployed.

## Run it

```bash
cd site
python -m http.server 8765 --bind 127.0.0.1
```

Then open **http://127.0.0.1:8765** in a browser.

(Serving over HTTP rather than file:// is required — the WebGL shaders and assets rely on it.)

## What's on the page

| Section | Content |
|---|---|
| Hero | "Reminders that remember" + three phone mockups using real app captures (`site/assets/img/app/`), re-shot 2026-12-18 with the generic marketing household (You, Alex, Maya, Biscuit, The house) |
| Features | 7-tile bento: one-tap check-ins, follow-up/quiet hours, "on a date" schedules, on-device AI create wizard, weekly views, sharing, privacy |
| Feature media | Each bento tile carries an AwesomePost video or mockup (`site/assets/media/`, 720p H.264 + posters, ~4 MB total); autoplay muted loop, paused under reduced motion |
| In action | Four AwesomePost device mockups with captions (`#in-action`) |
| Widgets | Small/medium/large Home Screen widget previews (illustrative, labelled as such) |
| Pricing | Free tier (as today) + "Plus — coming soon" teaser. **No prices shown: Plus pricing is an unapproved hypothesis.** |
| FAQ | 6 items incl. data practices and the Plus-pricing answer |
| CTA | Reserved "Coming to iPhone" conversion area (unreleased distribution state) |
| `/privacy` + `/terms` | Submission-ready policy pages, grounded in a code audit of the app (no SDKs, no server code, CloudKit sync to the user's own iCloud, on-device AI, AlarmKit/camera/notifications). **Two slots remain, owner-supplied only: developer legal name + support email** (marked `.slot` in the HTML). Must be publicly hosted before App Store Connect submission. |

## Brand

- Palette: warm near-black `#0F0D0B`, ivory `#F3EFE7`, amber `#DEA97D`, peach `#E9B78C`
  (from the Tallied brand lockup, `Design-IA/brand/` in the app repo).
- Type: **Outfit** (SIL OFL 1.1), bundled in `site/assets/fonts/outfit/` from the app repo.
- Mark: four-circle tally lockup, inline SVG (ring / ivory disc / dark disc / amber disc).
- App's in-app design language is green frost-glass; the site deliberately speaks the *brand*
  palette instead, per the design decision made 2026-12-17.

## Technical notes

- `site/shader.js` — WebGL2 "Wave Gradient" engine ported from the Dusky clone (Framer
  component). Engine unchanged; palettes (`EMBER`/`SAND`/`CLAY`/`UMBER`) and 11 per-instance
  configs re-skinned to the brand. Elements marked `data-shader` get an animated canvas;
  glows are clipped (`.glow-clip`) so they never bleed over neighboring screens.
- `site/faq.js` — vanilla accessible accordion (grid-rows animation, exclusive open).
- `site/index.html` — self-contained (inline CSS), no build step.
- `capture/` and `tools/` — leftovers from the Dusky clone work. **Do not run
  `tools/build-clone.cjs`** — it rebuilds `site/index.html` from Dusky's captured SSR markup
  and would overwrite the Tallied page. `tools/shot-clone.cjs <url> <prefix>` still works for
  screenshots. The old Dusky `index.html` remains in git history (commit `5fac195`).

## Distribution state (contract)

`unreleased` — no App Store URL exists yet. When the app ships: replace the reserved CTA with
the official Apple badge + product URL. Privacy/Terms pages are written and submission-ready
except for the two owner-supplied slots (developer legal name, support email); App Store
Connect requires them at a **publicly reachable URL** (GitHub Pages or similar), and the
App Privacy "nutrition labels" should be declared to match the policy (candidate: Data Not
Collected — verify against Apple's current questionnaire at submission). Decide the Plus
pricing question before publishing any price.
## Assets (2026-12-18)

All videos and mockups come from AwesomePost; full-resolution originals live in `/Volumes/XcodeSSD/Projects/Tallied-Marketing` (`final/`, `mockups/`, `images/`). The pre-change site is backed up at `Tallied-Marketing/website-backup-2026-12-18/`. No baby or toilet examples anywhere (Leo, 2026-12-18).
