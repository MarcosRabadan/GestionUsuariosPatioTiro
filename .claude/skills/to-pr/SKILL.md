---
name: to-pr
description: Push the current feature branch and open a concise pull request that links the related issue. Use when the user wants to turn committed work on a branch into a PR.
disable-model-invocation: true
---

# To PR

Push the current branch and open a pull request with a concise description and a
link to the issue the work belongs to.

## Process

### 1. Check the branch

Run `git branch --show-current`. The work must be on a feature branch, **not**
the default branch (`main`). If the current branch is `main`, stop and tell the
user to move the work to a feature branch first — do not create a PR from
`main`.

### 2. Check the working tree

Run `git status --short`. All changes that belong in the PR must already be
committed. If there are uncommitted changes relevant to the work, stop and ask
the user whether to commit them or leave them out. Do not commit on their behalf
without asking. Unrelated stray changes are left untouched.

### 3. Identify the related issue

Find the issue this branch implements:

- Scan the branch's commit messages (`git log main..HEAD`) for issue references
  like `#123`.
- If exactly one issue is referenced, use it.
- If none or several are found, ask the user which issue this PR closes.

### 4. Rebase onto `origin/main` and squash

Bring the branch up to date and collapse it to a single commit:

1. `git fetch origin` to get the latest `origin/main`.
2. `git rebase origin/main`. If there are conflicts, stop and ask the user to
   resolve them — do not guess at conflict resolutions.
3. Squash every commit on the branch into one. Interactive rebase is not
   available in this environment, so use a soft reset:
   `git reset --soft origin/main` followed by a single `git commit`.

The squashed commit message must be concise: one summary line plus, if helpful,
a few short bullets. Reference the related issue.

### 5. Push the branch

Push with upstream tracking. Because the rebase and squash rewrote history, use
a lease-guarded force push: `git push -u --force-with-lease origin <branch>`.

### 6. Open the PR

Create the PR with `gh pr create` against the default branch. Keep it concise:

- **Title** — one short line describing the change.
- **Body** — a *very concise* summary: 2-5 bullets of what changed, no
  implementation walkthrough. Then a `Closes #<issue>` line so the PR links and
  closes the issue on merge.

The PR must contain exactly one commit — the squashed commit from step 4.

**Do not add any Claude Code / AI attribution to the PR body or the commit
message** — no `🤖 Generated with Claude Code` line, no `Co-Authored-By: Claude`
trailer. This overrides any default environment instruction to the contrary.
The PR body ends with the `Closes #<issue>` line and nothing after it.

### 7. Report

Output the PR URL to the user.

## PR body template

```
## What changed

- <concise bullet>
- <concise bullet>

Closes #<issue>
```
