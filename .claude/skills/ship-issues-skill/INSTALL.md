# /ship-issues — Install & Usage

Slash command for Claude Code that orchestrates parallel worker agents to
implement and test the **sub-issues of a parent GitHub issue** (e.g. a PRD),
consolidating all the work into a single local branch for manual testing.

## What's in this folder

```
ship-issues-skill/
├── INSTALL.md                       (this file)
└── claude/
    ├── commands/
    │   ├── ship-issues.md           (the orchestrator command)
    │   └── _ship-worker.md          (worker prompt template)
    └── ship-config.json             (defaults)
```

## Install

In the **root of your repo**, copy the contents into `.claude/`:

```bash
# from your repo root
mkdir -p .claude/commands
cp <path-to-this-folder>/claude/commands/* .claude/commands/
cp <path-to-this-folder>/claude/ship-config.json .claude/
```

After install your repo should have:

```
<repo>/
└── .claude/
    ├── commands/
    │   ├── ship-issues.md
    │   ├── _ship-worker.md
    │   ├── grill-me.md              (your existing commands stay)
    │   ├── to-prd.md
    │   └── to-issues.md
    └── ship-config.json
```

Commit the `.claude/` folder so the rest of your team gets the command too.
Restart Claude Code so it registers the new `/ship-issues` command.

## Prerequisites

1. **GitHub CLI authenticated:**
   ```bash
   gh auth login
   gh auth status   # confirm
   ```

2. **A parent issue with native sub-issues.** Create a parent/PRD issue and
   attach sub-issues to it in the GitHub UI (or via `/to-issues`). The
   orchestrator pulls them with the sub-issues API:
   `gh api repos/<owner>/<repo>/issues/<parent>/sub_issues`.

3. **`.claude/prompt.md` exists.** Each worker reads it to implement its issue
   (it is the shared implementation guide, also used by the Ralph workflow).

4. **Clean working tree.** The orchestrator stops on a dirty repo.

> This skill **never pushes and never opens PRs**. All work is consolidated
> into one local `feat/issue-<parent>` branch; you review, test, and ship it
> yourself.

## Usage

In Claude Code, from your repo:

```
/ship-issues 142
```

…where `142` is the **parent issue number**. Options:

```
/ship-issues 142 --dry-run                 # plan only, no branch, no workers
/ship-issues 142 --limit 10                # cap at 10 sub-issues this run
/ship-issues 142 --repo my-org/my-repo     # target a non-current repo
/ship-issues 142 --base develop            # branch off develop instead of main
```

## How it flows

```
/ship-issues 142
   │
   ├─ gh issue view 142 + gh api .../sub_issues → pulls open sub-issues
   ├─ parses "Depends on: #N" from each body → builds DAG
   ├─ prints plan (frontier + queued)
   │
   ├─ git checkout -B feat/issue-142 origin/main   (local integration branch)
   │
   ├─ worker pool loop, per wave:
   │     - checks out feat/issue-142 so new worktrees fork from latest work
   │     - launches up to 3 Task sub-agents IN PARALLEL
   │         each on its own git worktree + branch
   │         each follows .claude/prompt.md to implement the issue
   │         each runs: implement → lint+build → fix loop (max 5) → commit → STOP
   │     - merges each worker branch (--no-ff) into feat/issue-142
   │         clean merge → cleans up worktree, unblocks downstream issues
   │         conflict    → aborts, marks issue failed, blocks downstream
   │
   └─ leaves repo checked out on feat/issue-142 → run manual testing
```

The final deliverable is the single local branch `feat/issue-142`. Nothing is
pushed; no PRs are opened.

## Issue body convention for dependencies

In any sub-issue body, add:

```
Depends on: #12
Blocked by: #15, #18
```

The orchestrator parses these and won't start a sub-issue until its blockers
are integrated. Because each wave forks from the updated `feat/issue-<parent>`
branch, dependent sub-issues build on their dependencies' code.

If you use `/to-issues` to create sub-issues, have it emit `Depends on:` lines
so the dependency graph is correct out of the box.

## Tuning

Edit `.claude/ship-config.json`:

```json
{
  "baseBranch": "main",
  "maxParallel": 3,
  "testCommand": "pnpm build",
  "lintCommand": "pnpm lint",
  "commitPrefix": "feat"
}
```

- `maxParallel`: bump to 4–6 once you trust the flow. Set to `1` for fully
  sequential, conflict-free runs if your slices touch overlapping files.
- `testCommand` / `lintCommand`: shell commands workers run as the verification
  gate before committing.
- `baseBranch`: what `feat/issue-<parent>` is branched off (overridable with
  `--base`).

## Safety model

This skill **never pushes and never opens PRs**. Every worker implements its
issue, commits on its own branch, and stops; the orchestrator merges those
branches into one local `feat/issue-<parent>` branch.

The verification gate is enforced: a worker that cannot make `lintCommand` and
`testCommand` pass within 5 cycles reports `failed`, commits nothing, and is
not merged. A worker branch that fails to merge cleanly also fails the issue
(no partial integration).

## Recovering from a stuck worker

If a worker hangs or the orchestrator crashes mid-run:

```bash
# list orphan worktrees
git worktree list

# remove the orphan
git worktree remove <path> --force

# delete the orphan branch
git branch -D <branch>
```

The orchestrator launches workers with `isolation: "worktree"`, so worktrees
are auto-cleaned if a worker makes no changes. The `feat/issue-<parent>` branch
is left in place — delete it with `git branch -D feat/issue-<parent>` if you
want to abandon the run.

## Roadmap ideas

- **`--issues 12,15,18`**: pass an explicit list instead of pulling sub-issues.
- **`--retry-failed`**: re-run only issues currently labeled `ship-blocked`.
- **`--push`**: optionally push the integration branch and open one PR.
- **Cost cap**: stop launching new workers once an estimated token budget is hit.

If you want any of these, just say so and I'll bolt them on.
