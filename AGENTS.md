# AGENTS.md — Zombineer

## Start in the vault

This repo's rules, decisions and current work live in **The Vault** (`McCabeAI/The-Vault`, private), not here.

1. Read the vault's `AGENTS.md`.
2. Read `projects/zombineer/contract.md`, then only the design page your job needs.
3. Find the active work order in `projects/zombineer/work-orders/` (the one with `status: active` for your job), or use the one Kevin handed you.

Do the code work in this repo. Write progress, the log and the checkpoint back to the work order in the vault, and commit there too. If you can't reach the vault, stop and say so. Don't guess the rules.

## This repo is public

Anyone can read it. Keep the vault's private notes, links and artwork out of code, comments, commits and pull requests. If you aren't sure something is public, leave it out and ask.

## About this code

- **Stack:** plain JavaScript modules, Three.js for drawing, Planck.js for the port bulldozer's physics, esbuild for the build. Everything ships as one offline file.
- **Install:** `npm ci`
- **Build:** `npm run build` writes `index.html` from `src/` and `style.css`
- **Test:** `npm test`, or `node --test tests/<name>.test.js` for one file
- **Play it:** open `index.html` in a browser. What each part does is in the [README](README.md).
- **Layout:** `src/` is the game, starting at `src/main.js` with the page in `src/shell.html`. `tests/` holds the tests. `build.mjs` makes the single file.
- **Conventions:** work on a branch and open a pull request. Commit the rebuilt `index.html` with the source change.
- **Don't touch:** never edit `index.html` by hand. If it conflicts in a merge, take either side and rebuild.
