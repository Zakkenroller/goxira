# Developer notes

These describe the rebuilt site. The `CLAUDE.md` in the repository root still describes the first version.

Goxira teaches Go to people who know the rules but rarely play. The goal is that they learn, so finishing games and understanding mistakes matter more than features.

## Rules that stay fixed

- **Few outside services.** GitHub and Netlify only. No engine server, database, login, paid AI calls, or fonts and scripts from other hosts. The security header in `netlify.toml` blocks them.
- **Never praise or criticise without proof.** Feedback comes from the solver in `go.js` or the engine through `full.js`. AI-written text may explain, but never judge a position or invent a variation.
- **Atari Go is judged by its own rules,** never by KataGo.
- **Equal on phone and desktop.** Check every change at about 384px and 1200px wide.
- **Plain HTML, CSS and JavaScript.** No framework and no build step for `site/`.

## Design system

"The Quiet Grid" is being brought in over five phases. The spec is `docs/design-system/CLAUDE_HANDOFF.md`, and `/design-system/` on the site shows it live. Phases 1 to 4 are done. Phase 5, the Pavilion, waits for real texts with checked rights.

- `site/tokens.css` and `site/components.css` are the handoff's files. The only change is `--ink-muted`, darkened in light mode and lightened in dark mode so small text reaches 4.5:1. Page-specific overrides are in `index.html`.
- Study, Board and Profile are views of one page, chosen by the `#` in the address.
- Fonts are served from `site/fonts/`, not Google, because of the outside-services rule above.
- Text on the reference page is sample text. Do not copy its koan, problem number or engine figures into the app.

- On the board, a ring in the stone's opposite colour marks the stones being discussed. Vermilion marks the last move and atari.

## Writing

Write like a person at a Go club: short, plain sentences, contractions, and the Go word once it has been taught. Avoid slogans, "not X, but Y" contrasts, tidy lists of three, and dramatic colons. Say what happened, then what to do.

## The coach

`site/coach.js` writes what Goxira says about moves in full games. Every sentence has to rest on the rules, a solver in `go.js` or the engine's before and after views. A warning needs two searches to agree (64, then 160 visits). When checked on 92 self-played positions, all 29 moves over the easy-level limit were real mistakes in a 500-visit search, and it missed 3 of 51 others. If you change the limits or the search, measure again.

The engine runs with `ownershipMode: 'tree'`. With `'root'` the ownership numbers ignore the search and never improve with more visits.

## Things that are easy to break

- Saved progress lives in localStorage under `goxira-1`, and in people's sync stores. Keep the shape of `fresh()` in `app.js`, or convert old data. `merge()` must give the same result on every device.
- If anything in `site/engine/` changes, raise `V` in `site/sw.js`, or returning visitors keep the old engine.
- The small network's own score estimate drifts in finished positions. `score()` counts the board instead.
- `app.js` also runs as a private Claude artifact, where `window.claude` exists and syncing uses that account.
- Never renumber or change the problems already in `problems.json`. People's saved reviews refer to them by id. `tools/make-survive.cjs` made stage 2, and `tools/make-territory.cjs` made stage 3 from the games in `tools/data/`. Do not rerun them over the live file, because they renumber their own stage.
- A cancelled sync code leaves a marker in the store. Do not delete it, or a device that still has the code will start it up again.
- Problem answers are checked by `npm test`. Run it after touching `go.js` or `problems.json`.

## Deploying

Work on a branch and open a pull request, so Netlify can build a preview. On the free plan, previews cost nothing and each live deploy uses 15 of 300 monthly credits, so batch changes before merging to `main`.

## Next

1. 13×13
2. Importing games from OGS, then 19×19
3. Remember which kinds of mistakes a person makes across games, and choose practice from them
4. More problems, and opponents that make human mistakes (test KataGo's human-style network first)
5. Redesign phase 5, the Pavilion, once real texts are chosen and their rights checked
