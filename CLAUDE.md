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
- `src/AlembexSimulator.jsx` holds everything: parameter state, the simulation engine (`runSimulation`), stats, the Recharts chart, the history table and the footer. All styling is Tailwind utility classes inline; `src/index.css` only contains the Tailwind directives.
- No routing, no backend, no persistence. "Conserver les données" just reuses the previously generated `Gain`/`Perte` sequence held in React state so different parameters can be compared on the same random draws.

### ALEMBEX betting rules (as implemented in `runSimulation`)

1. A new sequence starts with a stake of one base unit (`uniteBase`).
2. After a win, stake = `|cumulSeq of the trade before the previous one| + uniteBase` (it reads `historique[len - 2].cumulSeq`).
3. After a loss, stake goes back to one base unit.
4. Two consecutive wins close the sequence: `cumulSeq` resets to 0 and the next trade starts a new sequence (`seqNum++`).
5. If `resetSeqApres` > 0 and the current sequence reaches that many trades without closing, it is abandoned the same way (`cumulSeq` = 0, new sequence). 0/empty disables it.
6. Win P&L = `mise * ratioGainPerte`; loss P&L = `-mise`.

History rows store numeric values as `toFixed(2)` strings and are re-parsed with `parseFloat` where needed (chart data, colouring), so keep that in mind when changing the data shape.

## Deployment

The app is hosted on Hostinger as static files (`public/.htaccess` forces HTTPS and rewrites unknown paths to `index.html`).

- `.github/workflows/deploy.yml` builds with Node 18 (`CI=false` so warnings don't fail the build) and FTP-uploads `build/` to `/public_html/` using `FTP_SERVER`/`FTP_USERNAME`/`FTP_PASSWORD` secrets. It triggers on pushes to `main` or manually, but the repo's branch is `master`, so pushes don't trigger it automatically.
- Manual fallback: `deploy.sh` (bash) or `deploy.bash` (actually a Windows batch script despite the extension) build and zip `build/` for upload through the Hostinger File Manager.
