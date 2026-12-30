# GOXIRA — Design System & Developer Handoff Package (v1.0)

**Target Application:** `goxira.netlify.app`
**Design Direction:** *The Quiet Grid ("Sumi-Bit")* — Editorial Japanese minimalism (Muji / *ukiyo-e* / *hanko* seals) fused with Swiss typographic discipline and restrained 8-bit kaiju iconography.
**Audience:** Sophisticated adult Go students and players who value reading clarity, calm concentration (*ma*, 間), historical Go culture, Zen koans, and KataGo-assisted study.

---

## 1. Direct Audit of Current UI (What We Are Fixing)

The current mobile/web layout exhibits gamified, Duolingo-style clutter that undermines the app's intellectual depth:

| Current Problem on `goxira.netlify.app` | Required Replacement in v1.0 |
| --- | --- |
| Harsh mustard-yellow top half (`~#E2AF4E`) abruptly meeting a dark chocolate bottom block (`~#24160A`). | Unified archival canvas: **Washi Paper (`#F5F2EB`)** in Light Mode or **Kaya & Obsidian (`#12151A`)** in Dark Mode, structured purely with `1px` hairline rules (`--border-hairline`). |
| Giant 3D-shaded cartoon black Go stone with smiley face and feet consuming ~45% of the mobile screen. | **Remove completely.** Replace with a quiet, small (`48px–72px`) crisp 8-bit pixel Goxira sprite (`assets/sprites/goxira-meditating-24.svg`) placed as an accent inside the Daily Koan module or AI tutor badge—never as a giant hero centerpiece. |
| Oversized full-width dark pill CTA button ("Today's session") with heavy `14px+` corner radius. | Crisp architectural primary button (`border-radius: 2px`, `min-height: 40px`) paired with a monospace editorial bracketed secondary action (`[Read Daily Koan]`). |
| Cramped 2×2 espresso-brown rounded cards under `Stage 1: Capture` whose descriptions clip at the bottom of mobile viewports. | Hairline-bordered architectural grid (`.gx-stage-grid`) with 4 columns on desktop, 2 on tablet, and **1 clean horizontal row per lesson on narrow mobile (`<=480px`)**, paired with monochrome Go-stone progress dots. Zero clipping. |
| Single rounded sans-serif throughout with weak editorial hierarchy. | Three-voice typographic system: **Newsreader / Shippori Mincho** (editorial serif for titles, koans, fables), **IBM Plex Sans** (clean UI controls), **IBM Plex Mono** (coordinates, move numbers, KataGo numbers, section kickers). |
| No persistent navigation shell. | Desktop `64px` sticky top bar + compact `52px` mobile header with fixed `58px` 4-tab bottom bar (`Board`, `Study`, `Pavilion`, `Profile`). |

---

## 2. Anti-"AI Website Design Syndrome" Guardrails (Hard Rules)

Claude MUST strictly obey these constraints across every component and route:

1. **NO `border-radius` above `4px`** on buttons, inputs, modals, or containers. Default to `2px` (`--radius-xs`) or `0px`. The *only* circular elements allowed are Go stones and `10px` status dots.
2. **NO `box-shadow` elevation stacks.** Separate surfaces exclusively via `1px solid var(--border-hairline)` and subtle 2–4% background shifts (`--bg-canvas` vs `--bg-surface`).
3. **NO CSS gradients** on backgrounds, hero sections, buttons, or badges.
4. **NO generic AI SaaS palettes** (banned: Tailwind `indigo-600`, `purple-500`, `blue-500`, neon cyan, glassmorphism `backdrop-filter: blur`).
5. **NO emojis as UI icons.** Use Lucide icons at `stroke-width="1.5"` (see `assets/icons/ICON_SPEC.md`).
6. **NO bouncy/floating animations or marketing fluff.** Transitions are strictly `120ms–180ms` linear/ease-out opacity or color shifts. No "Unlock your Go potential!" hype copy.
7. **Enforce the 80/20 Restraint Ratio:** At least 80% of every viewport must remain calm negative space, crisp typography, or the playable Go board. Pixel art and illustrations occupy <=20% of visual area.
8. **Protect the Goban:** Never place mascots, sparkles, speech bubbles, or animated confetti over the playable board.
9. **Use Tabular Numerals:** Every coordinate, move counter, capture count, and KataGo winrate/score lead must use `.gx-num` (`font-variant-numeric: tabular-nums`) so numbers never jitter during move stepping.

---

## 3. Package Inventory

All files in this directory are production-ready references:
- `tokens.css` — Authoritative CSS variables for Light Mode (Washi) and Dark Mode (Kaya & Obsidian). Import first in the app's root stylesheet.
- `tokens.json` — Machine-readable token mirror (use for Tailwind config or Canvas/SVG goban rendering).
- `components.css` — Semantic reference styles for navigation, buttons, Stage curriculum grid, Daily Koan callout, Pavilion editorial rows, KataGo *kifu* commentary blocks, and mobile bottom tabs.
- `kitchen-sink.html` — Live, standalone desktop+mobile reference implementation. Open in a browser to inspect visual targets, spacing, light/dark switching, and SVG goban styling.
- `assets/` — Brand *hanko* seal, copyright-differentiated 8-bit pixel sprites, washi noise texture, and `icons/ICON_SPEC.md`.

### Font Loading (Add to `<head>`)
```html
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500&family=IBM+Plex+Sans:wght@400;500;600&family=Newsreader:ital,opsz,wght@0,6..72,400;0,6..72,500;0,6..72,600;1,6..72,400&display=swap" rel="stylesheet">
```

---

## 4. Responsive Architecture & Page Blueprints

### Breakpoints
- **Desktop (`>=1024px`):** Max container `1180px`, `24px` horizontal gutters, `64px` top bar with inline navigation (`Play`, `Study`, `Tsumego`, `Pavilion`, `Analyze`) and right-aligned theme toggle + `Enter Goban ->`.
- **Tablet (`768px–1023px`):** `24px` gutters, 2-column curriculum grid, collapsible top nav or drawer.
- **Mobile (`<768px`):** `16px` gutters, compact `52px` top bar (`[Hanko] GOXIRA` left; Theme toggle + `Play` button right), and fixed `58px` 4-tab bottom bar (`Board`, `Study`, `Pavilion`, `Profile`) respecting `env(safe-area-inset-bottom)`.

### Route 1: Home / Today's Session (`/`)
- **Desktop Hero (2-column asymmetric: `5fr / 7fr` or `1fr / 1fr`, `gap: 48px`):**
  - **Left Column:**
    1. Micro-kicker: `TODAY'S SESSION · STAGE 1` (`.gx-kicker`)
    2. Serif Display Headline: Concise session focus (e.g., `Liberties, then one game.`)
    3. Brief 1–2 line lead description in `--ink-secondary`.
    4. Action row: `Start Today's Session` (`.gx-btn-primary`) + `[Read Daily Koan]` (`.gx-btn-bracket`).
    5. Compact Daily Koan callout (`.gx-koan`) with the `72px` pixel Goxira sprite (`goxira-meditating-24.svg`) or steaming teacup.
  - **Right Column:** Clean framed 9×9 or 19×19 SVG board showing today's concept position (e.g., a clean liberties/atari diagram) with subtle caption underneath (`Figure 1.1 — Counting liberties on a 9×9 board`).
- **Mobile Hero (`<768px`):**
  - Tight typographic header (kicker + serif headline + primary `Start Today's Session` button) visible immediately above the fold.
  - Directly below: either a compact full-width interactive 9×9 preview *or* immediate jump into `Stage 1: Capture` list so zero pixels are wasted on filler artwork.
- **Curriculum Section (Below 1px Hairline Rule):**
  - Header bar: `Stage 1: Capture` (serif `h2`) on the left, tabular progress indicator `1 / 4 COMPLETED` (`.gx-num`) on the right.
  - `.gx-stage-grid` containing `01 Liberties`, `02 Capture`, `03 Escape`, `04 Double Atari`. Each cell displays index number + status stone dot, serif title, and crisp 1-line explanation with generous padding.
- **Pavilion Preview Strip (Footer Zone):**
  - 3-column hairline-topped editorial strip (`01 / JAPANESE FABLES`, `02 / MASTER COMMENTARY`, `03 / DAILY TSUMEGO`).

### Route 2: Play, SGF Review & KataGo Analysis (`/play`, `/analyze`)
- **Board-First Layout:**
  - Desktop: 62%–68% left viewport dedicated to the crisp SVG/Canvas *goban*; 32%–38% right rail for move list, capture counter, compact board controls (`Undo`, `Pass`, `Hint`, `Ownership`, `Analyze`), and Claude commentary drawer.
  - Mobile: Full-width edge-to-edge *goban* (`aspect-ratio: 1 / 1`) with 1-row compact control strip underneath and swipeable/tabbed bottom panel for `Commentary` / `KataGo` / `Koan`.
- **Goban Rendering Standards:**
  - Flat desaturated *kaya* (`--goban-wood`) with `1px` crisp `--goban-grid` lines and subtle `2.5px` *hoshi* star points.
  - Matte slate-black (`#181A1E`) and warm clamshell-white (`#F3EFE6` with `1px` `#B5AFA2` stroke) stones—avoid heavy plastic 3D gradients.
  - Last-move marker: Crisp hollow circle in `--accent-vermilion` (or inverse monochrome ring on stones).
- **KataGo Ownership & Analysis Overlays (Restrained, Never Neon):**
  - Territory/ownership squares: Small centered squares (`35%–55%` of intersection cell scaled by ownership certainty) rendered in `--katago-own-black` and `--katago-own-white` rather than blinding green/red heatmaps.
  - Candidate move markers: Thin `1.5px` ring in `--katago-best-move` (`#3D6B4F`) with small monospace winrate/score delta (`+1.4`).
  - Winrate graph: Single `1.5px` hairline polyline on `--bg-surface` with a faint `50%` dashed midline.
- **Claude Commentary Panel (`.gx-kifu-note`):**
  - Styled like a traditional annotated *kifu* monograph: monospace move tag (`MOVE 42 · BLACK Q16 · -0.8 PTS`), followed by clear prose (`max-width: 62ch`) in `--font-sans` or `--font-serif`. Optional tiny `32px` pixel Goxira mark (`goxira-mark-16.svg`) beside the tutor header.

### Route 3: The Pavilion (`/pavilion` — Koans, Japanese Fables, Go Stories, Master Commentary)
- Editorial magazine layout inspired by *The New York Review of Books* and Japanese monograph layouts:
  - Filter bar rendered as minimal text tabs with vermilion underline (`All`, `Zen Koans`, `Fables`, `Go Stories`, `Master Commentary`).
  - Featured Koan of the Day set in `Newsreader` italic/regular with generous whitespace (`padding: 32px–48px`) and `vignette-teacup-16.svg` or `goxira-meditating-24.svg`.
  - Article detail view constrained strictly to `--measure-reading` (`62ch`), with embedded static or interactive mini-goban diagrams for historical game commentary (e.g., Honinbo Shusaku's Ear-Reddening Move) and pixel woodblock vignettes (`vignette-mountain-32.svg`).

---

## 5. Phased Implementation Plan for Claude

Execute this refactor incrementally so existing game state, KataGo APIs, SGF parsing, and routing remain unbroken:

- **Phase 1 — Foundation:** Import Google Fonts, drop `tokens.css` and `components.css` into the project, copy `/assets` into `public/assets/`, and add a Light/Dark theme persistence toggle (`localStorage` + `document.documentElement.dataset.theme`).
- **Phase 2 — Kitchen Sink Verification:** Mount a hidden `/design-system` route (or inspect `kitchen-sink.html`) to confirm typography, contrast, buttons, and hairline grids match the spec on both `1440px` desktop and `390px` mobile viewports.
- **Phase 3 — Shell & Home/Curriculum Refactor:** Replace the mustard/brown split, remove the glossy smiley-stone SVG/PNG, wire the sticky desktop header + mobile bottom tab bar, and convert `Stage 1: Capture` (and subsequent stages) to `.gx-stage-grid`.
- **Phase 4 — Goban, KataGo & Commentary Polish:** Update board colors, stone rendering, KataGo ownership square opacities, and Claude commentary panels to consume `tokens.css` / `tokens.json` variables directly.
- **Phase 5 — Pavilion & Koan Integration:** Wire the koan/sutta/fable library into the `/pavilion` editorial layout using `Newsreader` typography and pixel vignettes.

---

## 6. Intellectual Property & Brand Note
The included `goxira-meditating-24.svg` and `goxira-mark-16.svg` sprites deliberately depart from Toho's Godzilla silhouette (substituting curved horns and rounded Go-stone dorsal ridges for Godzilla's jagged atomic plates). Before public commercial launch or app-store distribution, consider also evaluating the name "Goxira" for trademark clearance relative to "Gojira."
