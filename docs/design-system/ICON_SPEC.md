# Goxira Iconography & Pixel Asset Specification

## 1. Standard UI Icons (Lucide Icons)
Do not mix icon packs and **never use raw Unicode emojis** (`🔥`, `🎯`, `⚡`, `🧠`) in the UI.
Use **Lucide** (`lucide-react` or inline SVGs from `lucide.dev`) with strict uniform stroke parameters:
- `size`: `18px` (buttons / inline controls) or `20px` (mobile bottom tab bar)
- `strokeWidth`: `1.5` (never `2.5` or filled solid styles)
- `color`: `currentColor`

### Recommended Icon Mapping
| Action / Route | Lucide Icon Name | Notes |
| --- | --- | --- |
| Board / Play | `grid-3x3` | Clean architectural board reference |
| Tsumego / Study | `compass` or `layers` | Avoid cartoon puzzle pieces or trophies |
| Pavilion (Koans & Stories) | `book-open` | Editorial reading section |
| Profile / Progress | `user` | Minimal line mark |
| Undo Move | `undo-2` | Board control bar |
| Pass Turn | `skip-forward` | Board control bar |
| KataGo Analysis / Ownership | `activity` or `eye` | Toggle analysis overlay |
| Theme Toggle (Washi / Obsidian) | `sun` / `moon` | Header utility control |
| Sound Toggle (Stone Clack) | `volume-2` / `volume-x` | Optional audio feedback |

## 2. Custom Brand & Pixel Assets (Included in `/assets`)
- `assets/brand/hanko-seal.svg` — Primary `24px–32px` vermilion brand emblem next to `GOXIRA`. Never apply drop shadows.
- `assets/sprites/goxira-meditating-24.svg` — Original 24x24 pixel-grid seated kaiju holding a white Go stone (copyright-differentiated from Toho's Godzilla: swept horns + rounded Go-stone dorsal ridge). Render strictly at integer multiples (`48px`, `72px`, `96px`).
- `assets/sprites/goxira-mark-16.svg` — Monochrome 16x16 pixel emblem with single vermilion eye for favicons, bot persona badges, and small empty states (`16px`, `32px`).
- `assets/sprites/vignette-teacup-16.svg` — 16x16 pixel ceramic *yunomi* teacup for the Daily Koan box (`32px` or `48px`).
- `assets/sprites/vignette-mountain-32.svg` — 32x16 dithered sumi-ink mountain vignette for Japanese Fables (`64x32` or `96x48`).
- `assets/textures/washi-noise.svg` — Optional 3% opacity paper grain overlay for archival light mode.

## 3. Mandatory Rendering Rules for Pixel Sprites
1. Always apply `.gx-pixel` (`image-rendering: pixelated; image-rendering: crisp-edges;`).
2. Never stretch non-proportionally or render at fractional scales (e.g., do not size a 24px sprite to `53px`).
3. Never place the mascot on top of the active playable *goban* canvas.
