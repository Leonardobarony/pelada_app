---
name: deploy
description: Publish the Sorteio da Pelada app. Runs the tests, bumps the service-worker cache version, shows the diff, and only after the user confirms commits and pushes to main (GitHub Pages) and, if firestore.rules changed, redeploys the Firestore rules. Use when the user types /deploy or asks to publish, ship or "subir" the app.
disable-model-invocation: true
---

# Deploy

Publishing this app has three parts: push to `main` (GitHub Pages serves the repo root), bump the service-worker cache so phones pick up the new version, and push the Firestore rules when they changed. Talk to the user in Portuguese.

The repository is **public**. The admin email lives only in `firestore.local.rules`, which is gitignored. Never write it into a tracked file, a commit message or this skill.

## 1. Tests: stop on failure

```bash
node tests/run.js
```

If anything fails, stop. Show the failing output and don't change any files. Publishing a broken draw to the group is worse than not publishing.

## 2. Check whether the rules changed

`firestore.rules` (tracked) has the `SEU_EMAIL@gmail.com` placeholder. `firestore.local.rules` is the copy with the real email that was last deployed. Rebuild the copy from the tracked file and compare it with what was deployed:

```bash
EMAIL=$(grep -oE "[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+" firestore.local.rules | head -1)
sed "s/SEU_EMAIL@gmail.com/$EMAIL/" firestore.rules > /tmp/firestore.rules.novo
cmp -s /tmp/firestore.rules.novo firestore.local.rules && echo "regras iguais" || echo "regras mudaram"
```

- If `firestore.local.rules` doesn't exist or has no email, ask the user for the admin email. Don't guess.
- If the rules list more than one admin, the line above only sees the first one. In that case, compare the tracked file with the local one by hand and ask before overwriting.

## 3. Bump the cache version

In `sw.js`, replace `const VERSAO = 'pelada-vN';` with `pelada-v(N+1)`. Without this, installed phones keep serving the old cached app.

## 4. Show the changes and ask

Show `git status --short` and `git diff --stat`, plus the full diff when it's small. Then summarize in Portuguese what will happen:

- commit message (in Portuguese, describing the change)
- push to `origin main`
- whether the Firestore rules will be redeployed (from step 2)

Wait for an explicit "sim". If the user says no or wants changes, stop. Leave the bumped `sw.js` in place and tell them it's bumped.

## 5. Publish (only after confirmation)

1. Safety check: the admin email must not be staged.
   ```bash
   git add -A
   git grep --cached -n "$EMAIL" && echo "ABORTAR: e-mail em arquivo versionado"
   ```
   If it's found, unstage it (`git reset`) and stop.
2. Commit, with the attribution trailer the session asks for, and push:
   ```bash
   git commit -m "<mensagem>" && git push origin main
   ```
3. If the rules changed:
   ```bash
   cp /tmp/firestore.rules.novo firestore.local.rules
   npx -y firebase-tools@latest deploy --only firestore:rules
   ```
   If the CLI says it isn't logged in, ask the user to run `! npx -y firebase-tools@latest login --no-localhost` and finish with `! npx -y firebase-tools@latest login <código>`.

## 6. Check it's live

GitHub Pages takes a minute or two. Poll until the new version is served:

```bash
curl -s "https://leonardobarony.github.io/pelada_app/sw.js?x=$RANDOM" | grep VERSAO
```

Report to the user: commit hash, the new cache version, whether the rules were deployed, and that phones get the update after closing and reopening the app once or twice.
