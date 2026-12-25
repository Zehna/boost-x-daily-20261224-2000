# AGENT.md — boost-x-daily-20261224-2000

- Runtime: Node.js 22.18+ stdlib only (no external packages, no network, no env secrets).
- `main.ts` validates `MAKEFUN_BOT_DIR/POSTS.json` (`{"posts": [...]}` with 1–4 valid X/Twitter status URLs, digits-only IDs, never `@makefunai`) and writes byte-identical bytes to `MAKEFUN_OUTPUT_DIR/POSTS.json`.
- Run `npm test` after every edit to verify schema guards and byte-identical determinism across two runs.
