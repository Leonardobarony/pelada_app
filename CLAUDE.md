# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project state

v1 through v1.4.1 are live and validated (v1.2.1 with two real phones: one controls the pelada, others follow and can take over; v1.3 keeps the screen on via Wake Lock while a pelada is in progress; v1.4.1 whistles at the end of the timer through an `<audio>` element with a generated WAV, because Web Audio stays silent on iPhone). v1.1 added the match-rotation screen ("Partida", PRD §4.7) and the public read-only live page (`ao-vivo.html?p=<código>`, §4.8; the code is in `config.js` and the link is already in the WhatsApp group, so don't change it casually). The spec is `sorteio-pelada.md`, a PRD in Portuguese where every decision is already made (section 7). Read the relevant PRD section before you change behavior, and don't reopen settled decisions. Where the PRD contradicts the real setup, the real setup wins: the PRD's URLs say `/pelada/`, but the site is `/pelada_app/`. UI text, domain terms and the data model are all in Portuguese (`jogadores`, `estrelas`, `mensalista`, `avulso`, `goleiro`). Keep them that way.

## What it is

This is a PWA that splits a weekly futsal pickup game ("pelada") into balanced teams using star ratings from 1 to 5. The organizer uses it on a phone at the side of the court, often with no signal, and shares the result in a WhatsApp group. From v1.1 the group follows the teams on the live page, and WhatsApp becomes plan B.

## Stack and constraints

- Plain HTML, CSS and JS. There's no build step, no framework and no bundler. The whole app lives in `index.html`, with CSS and JS inline.
- The only dependency is the **Firebase JS SDK** 10.14.1 (app, auth, firestore ESM builds from gstatic). It's vendored under `vendor/firebase/` (no CDN) so it works offline. When updating it, rewrite the `from"https://www.gstatic.com/.../firebase-app.js"` imports in auth/firestore to `./firebase-app.js`.
- Hosting is GitHub Pages (repo `pelada_app`, URL `https://leonardobarony.github.io/pelada_app/`, branch `main`, root folder). **Every deploy must bump the cache version in `sw.js`** (for example `pelada-v1` → `pelada-v2`). Otherwise users keep the old app. Any new static file must also be added to the `ARQUIVOS` precache list in `sw.js`, or it won't work offline.
- `config.js` holds `window.PELADA_CONFIG.firebase` for project `pelada-7bd1e` (web app `1:847151404993:web:d9455388dcce0ee1464140`). These values aren't secret; security comes from the rules. If `apiKey` starts with `COLE`, the app runs in "sem-config" mode: Firebase is never loaded and every name is an avulso.

## Firebase project (`pelada-7bd1e`)

- Firestore: Standard edition, `(default)` database in `southamerica-east1`. Auth: Google sign-in enabled; `leonardobarony.github.io` and `localhost` are authorized domains.
- Use the Firebase CLI as `npx -y firebase-tools@latest ...` (`.firebaserc` sets the default project).
- The repo is public, so admin emails never go in tracked files. `firestore.rules` (tracked) has the `'SEU_EMAIL@gmail.com'` placeholder (with quotes) as the admin list in `isAdmin()`. `firestore.local.rules` (gitignored) is the same file with the real list, and it's what `firebase.json` deploys. All admins have full access; the local file is the only place that lists them. After editing `firestore.rules`, regenerate the local copy keeping the current list, then deploy:
  `ADMINS=$(grep -oE "token\.email in \[[^]]*\]" firestore.local.rules | sed -E 's/.*\[//; s/\]$//'); [ -n "$ADMINS" ] || { echo "ADMINS vazio: abortar"; exit 1; }; sed "s/'SEU_EMAIL@gmail.com'/$ADMINS/" firestore.rules > .firebase/firestore.rules.novo && mv .firebase/firestore.rules.novo firestore.local.rules && npx -y firebase-tools@latest deploy --only firestore:rules`
  The empty-list check matters: deploying `token.email in []` locks every organizer out. `.firebase/` is gitignored.
- Admin emails must be lowercase: Google sign-in returns Gmail addresses in lowercase and the rule comparison is case-sensitive.
- Google sign-in was enabled with `deploy --only auth` from a temporary config file, so the support email isn't in `firebase.json`.

## Commands

- Run locally: `python3 -m http.server` and open `http://localhost:8000/`. Use HTTP, not `file://`, because the service worker needs localhost or HTTPS. The SW is cache-first, so after editing files do a hard reload or unregister it in devtools.
- Tests: `node tests/run.js` (no dependencies, no single-test filter; it's one small file). It extracts the `<script id="logica">` block from `index.html` and runs it in a `vm` context. Arrays coming from the `vm` context have a different prototype, so wrap them with the `js()` helper before `deepStrictEqual`; use `rngSemente()` for a reproducible draw.

## Code layout in `index.html`

- `<script id="logica">` is pure logic with no DOM: parser, name normalization and matching, draw, WhatsApp text. It exposes `window.Logica`. Keep it DOM-free so `tests/run.js` can run it; put new rules there and cover them with a test.
- The second script is the UI: one `estado` object, `render*()` functions that rebuild each tab's `innerHTML`, and event delegation through `data-acao` (clicks, mapped to the `acoes` table), `data-campo`/`data-m`/`data-r` (inputs). Text inputs update state without re-rendering so focus isn't lost.
- Firebase is loaded with dynamic `import()` inside `iniciarFirebase()`, only when `config.js` is filled in.
- The draw rules are written for players in three places: the `REGRAS` / `COMO_USAR` texts of the Ajuda tab (in the UI script), `README.md`, and the PRD. When a rule changes, update all of them.

## Architecture (spread across the PRD)

**Data split:**
- Firestore collection `jogadores` (one doc per player, auto ID) holds the persistent roster: `nome`, `apelidos` (array), `estrelas` (int 1–5), `mensalista`, `ativo`, `criadoEm`/`atualizadoEm` (`serverTimestamp()`). Players are never deleted; they're set to `ativo = false`.
- The day's state (pasted list, attendance, draw result and, from v1.1, the whole match state: teams, queue, win streaks, per-player "sobras" count, match history with one snapshot per match for undo) lives in `localStorage` (wrap access in try/catch). It is the source of truth and works offline.
- v1.1 adds two Firestore paths: `aoVivo/{codigo}` is a public, read-only copy for the live page, written by admins, and it **never** carries `estrelas`, priority or `mensalista`, only names and team structure. `peladas/{yyyy-mm-dd}` is the admin-only history saved when the pelada ends.
- v1.2 (PRD §4.7 "Mais de um organizador", decision 11): **one phone controls the pelada at a time**. `dia/{codigo}` (admin-only, same code as the live page) holds the day state as a JSON string plus `dono` (device id from localStorage `pelada.dispositivo`, not the Google account) and `mandato`. The owner phone's local state stays the source of truth and works offline; every `salvarDia()` sends the copy (debounced) in the **same batch** as the `aoVivo` write. Other admin phones mirror it read-only and can "Assumir a pelada" (a transaction, online only, `mandato + 1`). The rules accept only same dono and same mandato, or `mandato + 1`, so late writes from a phone that lost control are rejected, `aoVivo` included, because it shares the batch. A "livre" day (`diaLivre`: empty, encerrada or from another date) is claimed silently on the first day action. On iOS the Firestore stream can go silent in the background without an error, so the app calls `reconectar()` (`disableNetwork` + `enableNetwork`) when it becomes visible again, on `pageshow` and on `online`. It doesn't trust a `fromCache` snapshot of `dia/` for ownership: day actions wait up to 5 s for the server (`conferindo()`), and the initial owner sync only runs on a server snapshot. A rejected `dia` write triggers `getDocFromServer` → `recebeuDia`, and the rejected local day is kept in localStorage `pelada.diaRecusado`. `assumir` re-reads the server before its confirm, and the confirm shows the match count. Day actions are the `acoesDoDia` table; a new one must go there.
- "Avulsos" (walk-ins who aren't registered) get a fixed 3 stars and are **never saved**.

**Offline model:** Firestore's native offline cache (`initializeFirestore` with `persistentLocalCache`); the roster is read from it without a connection. Roster edits made offline are queued by Firestore and sync automatically, and the app shows "Alteração salva no celular, será enviada quando tiver internet". Parsing and the draw run 100% on the device. The service worker uses cache-first for static assets only (including `vendor/firebase/`). Firestore and Auth calls must **not** go through the SW cache.

**Auth/security:** Firebase Auth with Google sign-in, done once per phone (`browserLocalPersistence`). `firestore.rules` (example in PRD §6.0) allows read and create/update only for admin emails (`request.auth.token.email`), validates the document shape (`estrelas` int 1–5, non-empty `nome`, `apelidos` list, booleans), and denies delete. Known risk: popup/redirect login can fail in iOS standalone mode. Fallbacks are logging in once via Safari or switching to email-link sign-in.

**Pipeline:** paste the WhatsApp list → parse → review and match names → attendance → draw → result → (v1.1) matches, published live; WhatsApp copy as plan B.

1. **Parser** (PRD §4.2.1, rules R1–R11, with a real sample and its expected output):
   - Only lines that start with a number count. The separator can be space, `-`, `.`, `)` or `–`.
   - Skip numbered lines with no name.
   - Stop at a `*...*` line once players have been read. This skips the "lista da carne".
   - **Only 🥅 marks a goalkeeper.** All other emoji (flags, variation selectors) are stripped, and the person stays a field player.
   - Deduplicate names and warn about duplicates.
2. **Matching:** compare against each player's name **and** aliases, ignoring case and accents. Normalization happens on the client (the whole roster is downloaded). Unmatched names become avulsos, with the options "É apelido de..." (link to a registered player) or "Cadastrar".
3. **Priority bands** (§4.4): (1) present and marked mensalista, (2) present but not mensalista, (3) late, meaning not marked present. A late mensalista loses priority. The ⭐ priority toggle on the attendance screen is what counts. The DB `mensalista` flag only pre-fills it.
4. **Draw** (§4.5): pick the best of about 5,000 random tries.
   - Main goal: smallest gap in star totals between teams.
   - Tiebreak: similar star distribution across teams.
   - Stage A chooses the 8 starting players band by band, using balance *within* a band when it has too many candidates, then splits them into Team 1 and Team 2.
   - Stage B fills the waiting teams in blocks of 4 following band order, and balances only within the same band.
   - **Balance never overrides priority.**
   - Fewer than 8 present: refuse to draw.
   - If the last team is incomplete, it is completed by players from the team that loses (step 5). The bottle-cap draw ("tampinha") is no longer used.
5. **Matches** (§4.7, rules P1–P8): the winner stays, with no limit. The loser leaves; on a draw the app picks the loser 50/50. The loser fills the incomplete team: players who sat out ("sobrou") the fewest times that day go first, and star balance breaks ties, aiming for the average total of the complete teams. Whoever is left over becomes the new incomplete team at the end of the queue. With no incomplete team, the loser goes whole to the end. The next team in the queue plays the winner.

## Key test case

The PRD §4.2.1 sample list should yield 2 goalkeepers (Marcelo, Joanito) and 13 field players. With all 13 present, the result is Team 1 and Team 2 with 4 each, Team 3 with 4, and Team 4 with 1 player + 3 from the losing team. PRD §4.7 walks the same 13 players through three matches, one of them a draw.

## Workflow: after finishing changes

Whenever a change is done, in this order:

1. Run `node tests/run.js`. If the change touched the `logica` block, the new rule needs a test.
2. Run `/code-review` on the diff (default level) and fix the real bugs it finds.
3. Run `/simplify` on the changed code.
4. If `firestore.rules` changed, audit it with the `firebase:firebase-security-rules-auditor` skill. Any rule edit goes through the `firebase:firestore-rules-author` subagent. Then regenerate `firestore.local.rules` and deploy the rules, only after the user confirms.
5. If a screen changed, use the `run` skill to open the app and check it visually.
6. To publish, use the project skill `/deploy` (`.claude/skills/deploy/`).

Never commit, push or deploy unless the user asks.
