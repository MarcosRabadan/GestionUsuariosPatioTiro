# ISSUES

The open issues from the GitHub issue tracker are provided at the start of
context as a JSON list (number, title, body, labels). Parse them to understand
the open work.

Work on `[ISSUE]`-prefixed issues only — these are the implementation slices
produced by the `to-issues` workflow. Ignore `[PRD]`-prefixed issues; those are
parent context, not executable tasks.

Each issue body has a `## Type` section marked `AFK` or `HITL`. Work on **AFK**
issues only — never on HITL issues, which need human interaction.

Respect the `## Blocked by` section — do not start an issue whose blockers are
still open.

You've also been passed a file containing the last few commits. Review these to
understand what work has been done.

If there are no eligible AFK issues, output <promise>NO MORE TASKS</promise>.

# TASK SELECTION

Pick the next task. Prioritize tasks in this order:

1. Critical bugfixes
2. Development infrastructure

Getting development infrastructure like tests, types, and dev scripts ready is
an important precursor to building features.

3. Tracer bullets for new features

Tracer bullets are small slices of functionality that go through all layers of
the system, allowing you to test and validate your approach early. Build a
tiny, end-to-end slice of the feature first, then expand it out.

4. Polish and quick wins
5. Refactors

# EXPLORATION

Explore the repo.

# IMPLEMENTATION

Use /tdd to complete the task.

# FEEDBACK LOOPS

This is a pnpm + Turborepo monorepo. Before committing, run the feedback loops
from the repo root:

- `pnpm lint` — lints all apps
- `pnpm build` — builds all apps; this also type-checks (each app runs `tsc`)
- `pnpm --filter <app> test` — run the test suite for the app you changed
  (e.g. `pnpm --filter @estudioresto/web-qr test`)

# COMMIT

Make a git commit. The commit message must:

1. Include key decisions made
2. Include files changed
3. Blockers or notes for next iteration

# THE ISSUE

If the task is complete, close the GitHub issue with `gh issue close <number>`
and a comment summarizing what was done and the commit SHA.

If the task is not complete, add a comment to the issue with `gh issue comment
<number>` describing what was done, what is blocked, and what the next iteration
should pick up.
