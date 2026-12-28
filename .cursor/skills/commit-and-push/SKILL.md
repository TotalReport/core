---
name: commit-and-push
description: >-
  Commit and/or push Total Report changes with the repo's Windows PowerShell,
  lint-staged, and GitHub remote constraints. Use when the user asks to commit,
  push, commit and push, or create a git commit in this repository.
---

# Commit and push

Follow the user's git safety rules. This skill only records repo/OS facts that otherwise cause extra retries.

## Gather (one Shell call)

PowerShell 5 does not support `&&`. Use `;`. Do not query Origin: `origin` is `https://github.com/TotalReport/core.git`.

```powershell
git status
git diff
git diff --cached
git log -8 --oneline
git status -sb
```

Skip `git remote -v` unless the remote is unknown. Skip docker, plugin zips, and browser checks.

## Commit message

Match recent history: one sentence, why over what. On PowerShell use a here-string, not bash `<<'EOF'`:

```powershell
git add <paths>
git commit -m @'
Sentence describing why the change exists.
'@
```

Stage only the intended files. Do not commit `plugins/*/release`, `dist`, or `.env*`.

## Pre-commit hook

The hook runs the local `lint-staged` from `apps/core-ui`. `apps/core-ui/lint-staged.config.mjs` runs Biome in `apps/core-ui`, regardless of the directory Git starts the hook in.

Do not skip hooks (`--no-verify`). If the hook fails, fix the reported files and commit again.

## Push

Only when asked. After a successful commit:

```powershell
git push origin HEAD
git status -sb
```

No force push. No amend unless the user's amend rules all hold.
