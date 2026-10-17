# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

ALEMBEX Simulator: a single-page React app (Create React App + Tailwind + Recharts) that simulates the ALEMBEX trading money-management strategy and shows capital/drawdown curves and a trade history table. UI text, variable names and comments are in French; keep it that way.

## Commands

```bash
npm install        # install deps
npm start          # dev server on http://localhost:3000
npm run build      # production build into build/
npm test           # react-scripts (Jest) in watch mode; no tests exist yet
npm test -- --watchAll=false -t "<name>"   # run a single test non-interactively
```

Linting is CRA's built-in ESLint (`react-app` config), surfaced during `npm start` / `npm run build`. There is no separate lint script.

## Architecture

- `src/index.js` mounts `AlembexSimulator` directly (there is no `App.jsx`, despite what the README says).
- `src/simulation.js` is the simulation engine (`simulerAlembex`, `genererTrades`, seeded PRNG `creerRandomSeede`, `PARAMS_DEFAUT`). It is shared by the UI and the MCP server, so betting-rule changes go there only. Keep it dependency-free plain ESM: it is bundled both by CRA and by Netlify's esbuild.
- `src/AlembexSimulator.jsx` is the UI: parameter state, stats, the Recharts chart, the history table and the footer. It formats the engine's numeric rows with `toFixed(2)` for display. All styling is Tailwind utility classes inline; `src/index.css` only contains the Tailwind directives.
- `netlify/functions/mcp.mjs` is a hand-written, stateless MCP server (Streamable HTTP, JSON-RPC over `POST /mcp`, JSON responses, no SSE, no SDK dependency) exposing one tool, `simuler_alembex`. Input validation and the tool's JSON schema live there; keep them in sync with `PARAMS_DEFAUT`. Test it locally by importing the default export and calling it with a `Request` (or with `netlify dev`).
- Access to `/mcp` requires `Authorization: Bearer <key>` with a key from the `MCP_API_KEYS` env var (comma-separated). It fails closed: with the variable unset, every call gets a 503. Netlify rate limiting is declared in the function's exported `config`. These limits exist to cap the Netlify bill, so don't loosen them casually.
- No routing, no backend, no persistence. "Conserver les données" just reuses the previously generated `Gain`/`Perte` sequence held in React state so different parameters can be compared on the same random draws.

### ALEMBEX betting rules (as implemented in `runSimulation`)

1. A new sequence starts with a stake of one base unit (`uniteBase`).
2. After a win, stake = `|cumulSeq of the trade before the previous one| + uniteBase` (it reads `historique[len - 2].cumulSeq`).
3. After a loss, stake goes back to one base unit.
4. Two consecutive wins close the sequence: `cumulSeq` resets to 0 and the next trade starts a new sequence (`seqNum++`).
5. If `resetSeqApres` > 0 and the current sequence reaches that many trades without closing, it is abandoned the same way (`cumulSeq` = 0, new sequence). 0/empty disables it.
6. Win P&L = `mise * ratioGainPerte`; loss P&L = `-mise`.

History rows are rounded to 2 decimals (`parseFloat(x.toFixed(2))`), and the stake after a win re-reads that rounded `cumulSeq`, so the rounding is part of the computation.

## Deployment

The app and the MCP function are deployed on Netlify (`netlify.toml` only configures functions; build settings live in the Netlify UI).

Legacy Hostinger setup, still in the repo: `public/.htaccess` forces HTTPS and rewrites unknown paths to `index.html`.

- `.github/workflows/deploy.yml` builds with Node 18 (`CI=false` so warnings don't fail the build) and FTP-uploads `build/` to `/public_html/` using `FTP_SERVER`/`FTP_USERNAME`/`FTP_PASSWORD` secrets. It triggers on pushes to `main` or manually, but the repo's branch is `master`, so pushes don't trigger it automatically.
- Manual fallback: `deploy.sh` (bash) or `deploy.bash` (actually a Windows batch script despite the extension) build and zip `build/` for upload through the Hostinger File Manager.
