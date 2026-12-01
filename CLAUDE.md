# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project state

There is no code yet. The only source of truth is `sorteio-pelada.md`, a PRD in Portuguese where every decision is already made (section 7). Read the relevant PRD section before you implement anything, and don't reopen settled decisions. UI text, domain terms and the DB schema are all in Portuguese (`jogadores`, `estrelas`, `mensalista`, `avulso`, `goleiro`). Keep them that way.

## What it is

This is a PWA that splits a weekly futsal pickup game ("pelada") into balanced teams using star ratings from 1 to 5. The organizer uses it on a phone at the side of the court, often with no signal, and shares the result in a WhatsApp group.

## Stack and constraints

- Plain HTML, CSS and JS. There's no build step, no framework and no bundler. The whole app lives in `index.html`, with CSS and JS inline.
- The only dependency is `supabase-js` v2. It's vendored at `vendor/supabase.js` (no CDN) so it works offline.
- Hosting is GitHub Pages (repo `pelada_app`, URL `https://leonardobarony.github.io/pelada_app/`, branch `main`, root folder). **Every deploy must bump the cache version in `sw.js`** (for example `pelada-v1` → `pelada-v2`). Otherwise users keep the old app.
- Planned files: `index.html`, `manifest.json`, `sw.js`, `config.js` (Supabase URL + anon key only, never the service key), `vendor/supabase.js`, `sql/schema.sql`, `icons/icon-{192,512}.png`.
- Run it locally over HTTP, not `file://`, because the service worker needs localhost or HTTPS. Any static server works, for example `python3 -m http.server`.

## Architecture (spread across the PRD)

**Data split:**
- Supabase table `jogadores` holds the persistent roster: name, `apelidos text[]`, stars, `mensalista`, `ativo`. Players are never deleted; they're set to `ativo = false`.
- `localStorage` holds a cached copy of the roster plus the day's state: the pasted list, attendance and the draw result. The day's state is never written to the DB.
- "Avulsos" (walk-ins who aren't registered) get a fixed 3 stars and are **never saved**.

**Offline model:** the app downloads the roster when it's online and caches it in `localStorage` (wrap access in try/catch). Parsing and the draw run 100% on the device. Editing the roster needs a connection; there's no offline queue in v1. The service worker uses cache-first for static assets only. Supabase API calls must **not** go through the SW cache.

**Auth/RLS:** login is a Supabase magic link, and only roster editing requires it. Authenticated users can read. Insert and update are limited to an admin email list checked via `auth.email()`. Delete isn't allowed.

**Pipeline:** paste the WhatsApp list → parse → review and match names → attendance → draw → result and copy to WhatsApp.

1. **Parser** (PRD §4.2.1, rules R1–R11, with a real sample and its expected output):
   - Only lines that start with a number count. The separator can be space, `-`, `.`, `)` or `–`.
   - Skip numbered lines with no name.
   - Stop at a `*...*` line once players have been read. This skips the "lista da carne".
   - **Only 🥅 marks a goalkeeper.** All other emoji (flags, variation selectors) are stripped, and the person stays a field player.
   - Deduplicate names and warn about duplicates.
2. **Matching:** compare against each player's name **and** aliases, ignoring case and accents. Normalize on the client; the DB has no extension for this. Unmatched names become avulsos, with the options "É apelido de..." (link to a registered player) or "Cadastrar".
3. **Priority bands** (§4.4): (1) present and marked mensalista, (2) present but not mensalista, (3) late, meaning not marked present. A late mensalista loses priority. The ⭐ priority toggle on the attendance screen is what counts. The DB `mensalista` flag only pre-fills it.
4. **Draw** (§4.5): pick the best of about 5,000 random tries.
   - Main goal: smallest gap in star totals between teams.
   - Tiebreak: similar star distribution across teams.
   - Stage A chooses the 8 starting players band by band, using balance *within* a band when it has too many candidates, then splits them into Team 1 and Team 2.
   - Stage B fills the waiting teams in blocks of 4 following band order, and balances only within the same band.
   - **Balance never overrides priority.**
   - Fewer than 8 present: refuse to draw.
   - If the last team is incomplete, flag it as "+ N do time que perder 🎲".

## Key test case

The PRD §4.2.1 sample list should yield 2 goalkeepers (Marcelo, Joanito) and 13 field players. With all 13 present, the result is Team 1 and Team 2 with 4 each, Team 3 with 4, and Team 4 with 1 player + 3 from the losing team.
