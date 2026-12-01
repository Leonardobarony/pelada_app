---
name: deploy
description: Publish the Sorteio da Pelada app. Runs the tests, bumps the service-worker cache version, shows the diff, and only after the user confirms commits and pushes to main (GitHub Pages) and, if firestore.rules changed, redeploys the Firestore rules. Use when the user types /deploy or asks to publish, ship or "subir" the app.
disable-model-invocation: true
---

# Deploy

Publishing this app has three parts: push to `main` (GitHub Pages serves the repo root), bump the service-worker cache so phones pick up the new version, and push the Firestore rules when they changed. Talk to the user in Portuguese.

The repository is **public**. The admin emails live only in `firestore.local.rules`, which is gitignored. Never write them into a tracked file, a commit message or this skill.

## 1. Tests: stop on failure

```bash
node tests/run.js
```

If anything fails, stop. Show the failing output and don't change any files. Publishing a broken draw to the group is worse than not publishing.

## 2. Check whether the rules changed

`firestore.rules` (tracked) has the `'SEU_EMAIL@gmail.com'` placeholder, with quotes, as the admin list in `isAdmin()`. `firestore.local.rules` is the copy with the real admin list that was last deployed, and it's the only place that list exists. Rebuild the copy from the tracked file, keeping the current list, and compare it with what was deployed:

```bash
mkdir -p .firebase   # gitignored
ADMINS=$(grep -oE "token\.email in \[[^]]*\]" firestore.local.rules | sed -E 's/.*\[//; s/\]$//')
[ -n "$ADMINS" ] || { echo "ADMINS vazio: parar e perguntar os e-mails"; exit 1; }
sed "s/'SEU_EMAIL@gmail.com'/$ADMINS/" firestore.rules > .firebase/firestore.rules.novo
cmp -s .firebase/firestore.rules.novo firestore.local.rules && echo "regras iguais" || echo "regras mudaram"
```

Each Bash call starts a fresh shell, so every block below that needs `ADMINS` recomputes it the same way. Never rely on a variable from an earlier block.

- If `firestore.local.rules` doesn't exist or `ADMINS` comes out empty, stop and ask the user for the admin emails (lowercase). Don't guess, and never deploy rules with an empty list or the placeholder: either one locks everyone out.

## 3. Bump the cache version

In `sw.js`, replace `const VERSAO = 'pelada-vN';` with `pelada-v(N+1)`. Without this, installed phones keep serving the old cached app. Read N from the `VERSAO` line itself (a comment above it also mentions `pelada-v1`):

```bash
N=$(grep -oE "const VERSAO = 'pelada-v[0-9]+'" sw.js | grep -oE "[0-9]+")
sed -i "s/const VERSAO = 'pelada-v$N';/const VERSAO = 'pelada-v$((N+1))';/" sw.js
```

## 4. Show the changes and ask

Show `git status --short` and `git diff --stat`, plus the full diff when it's small. Then summarize in Portuguese what will happen:

- commit message (in Portuguese, describing the change)
- push to `origin main`
- whether the Firestore rules will be redeployed (from step 2)

Wait for an explicit "sim". If the user says no or wants changes, stop. Leave the bumped `sw.js` in place and tell them it's bumped.

## 5. Publish (only after confirmation)

1. Safety check: no admin email may be staged.
   ```bash
   ADMINS=$(grep -oE "token\.email in \[[^]]*\]" firestore.local.rules | sed -E 's/.*\[//; s/\]$//')
   [ -n "$ADMINS" ] || { echo "ADMINS vazio: não dá para checar, parar"; exit 1; }
   git add -A
   for e in $(echo "$ADMINS" | tr -d "' " | tr ',' ' '); do git grep --cached -q -F "$e" && { echo "ABORTAR: e-mail em arquivo versionado"; git reset -q; exit 1; }; done
   echo "ok: nenhum e-mail de admin versionado"
   ```
   If it aborts, stop and tell the user which file has the email (without printing the email).
2. Commit, with the attribution trailer the session asks for, and push:
   ```bash
   git commit -m "<mensagem>" && git push origin main
   ```
3. If the rules changed:
   ```bash
   cp .firebase/firestore.rules.novo firestore.local.rules
   npx -y firebase-tools@latest deploy --only firestore:rules
   ```
   If the CLI says it isn't logged in, ask the user to run `! npx -y firebase-tools@latest login --no-localhost` and finish with `! npx -y firebase-tools@latest login <código>`.

## 6. Check it's live

GitHub Pages takes a minute or two. Poll until the new version is served:

```bash
curl -s "https://leonardobarony.github.io/pelada_app/sw.js?x=$RANDOM" | grep VERSAO
```

Report to the user: commit hash, the new cache version, whether the rules were deployed, and that phones get the update after closing and reopening the app once or twice.
