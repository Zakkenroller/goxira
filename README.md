# Goxira

A Go tutor for people who know the rules but rarely play. One short session a day: review, one new idea, one game, and one mistake worth keeping.

**Live at** [goxira.netlify.app](https://goxira.netlify.app)

Everything runs in the browser. There is no engine server, database, login or paid AI. The only server code is one small function that syncs progress between a person's own devices.

## What is in it

- **Stage 1, Capture:** six ideas and 148 practice problems whose answers are checked by a capture solver
- **Stage 2, Survive:** connecting, cutting, two eyes, false eyes and vital points, with 110 problems checked by a life-and-death solver
- **Stage 3, Territory:** whose points are whose, dead stones, counting, reading the board and when to stop, with 99 questions
- **Puzzles:** mixed sets that lean toward your weak topics, or one topic at a time
- **Atari Go:** first to capture wins, against nine opponent levels
- **Capture Five:** first to capture five stones wins, a step between Atari Go and a full game
- **Full 9×9 games:** a small KataGo network running in the page, nine levels, a counted score, and a coach that warns about bad moves, gives hints and shows who controls what
- **Key moments:** up to three mistakes from each game are replayed, explained and brought back for review
- **Replays:** anything the app plays out runs slowly, and can be paused or stepped back and forth, with a comment on each move

## Run it on your computer

Needs Node 22.12 or later.

```bash
npm install
node tools/serve.mjs   # http://localhost:8888
npm test
```

## Where things are

| Path | What it is |
|---|---|
| `site/` | The whole site, served as it is. No build step |
| `site/go.js` | Rules, capture solver, Atari Go opponent, key moments |
| `site/full.js` | Full games: engine, opponent levels, scoring |
| `site/app.js` | Lessons, sessions, screens, saved progress |
| `site/engine/` | KataGo network and engine, built by `tools/build-engine.mjs` |
| `functions/sync.mjs` | Sync between devices |
| `tools/` | Local server and the scripts that made the problems, levels and engine |
| `CLAUDE.md` | Project rules, things that break easily, and what comes next |
| `docs/2026-first-version/` | Plan and requirements of the first version |

## Syncing

A person can create a private code and enter it on another device. Progress is stored in Netlify Blobs under a hash of that code. Anyone holding the code can read and change that progress. Without a code, progress stays in the browser.

## Credits

The engine is bundled from [Web KaTrain](https://github.com/Sir-Teo/web-katrain) (MIT), with [KataGo](https://github.com/lightvector/KataGo) and TensorFlow.js. See `site/engine/LICENSES.txt`. The typeface is Zen Kaku Gothic New (SIL Open Font License). Goxira itself is MIT.
