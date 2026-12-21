# Nightly development run

Rules for the scheduled task "lobby-nightly" in the Claude desktop app (daily, 20:00 Helsinki time).
The scheduled task's prompt only says "follow qa/NIGHTLY.md", so change the rules here.

## Hard limits

- Never merge, push, deploy, delete branches, or run `push.sh` / `netlify`. Work stays on a local branch until Captain J approves it.
- Exactly one item per run. If an item is unclear, needs a choice Captain J should make, or needs something outside this folder (Netlify, GitHub settings, the live site), stop and ask in the report instead of guessing.
- Follow the behavior rules in `CLAUDE.md`.
- Don't break existing features. A run is only "done" if `npm run qa` has no failures that weren't already failing on the starting commit.
- Never touch the person's uncommitted work. If the main working copy has uncommitted changes, leave them alone (the task runs in its own worktree).
- Routine commands (git, npm, npx, node, editing and deleting files in this folder) are pre-approved in `.claude/settings.json`. Pushes to `main`, force pushes, `push.sh`, `netlify ... --prod` and deleting outside the folder still ask. If a run hits one of those prompts, it is doing something it shouldn't: stop and say so in the report.
- If it's later than 23:00 when the run starts (a catch-up run after sleep), don't start new work: write a one-line report saying the run was skipped.

## Steps

1. **Start point.** Base branch is the newest `origin/main` (`git fetch origin` first). Create `nightly/YYYY-MM-DD-<short-slug>` from it.
2. **Setup.** `npm install` if `node_modules` is missing or lacks `playwright`. If no Chrome is found, run `npx playwright install chromium`.
3. **Before.** Run `npm run qa -- --update-baseline` on the untouched branch. This records tonight's FPS on this machine and the list of checks that already fail. Commit `qa/baseline.json` as the first commit on the branch.
4. **Pick the work.**
   - **Sunday: performance scan.** Look for one or two safe wins in FPS, memory, startup time or smoothness (profile with the QA FPS numbers, look for per-frame allocations, redundant uniform updates, oversized render targets, needless re-renders). Never lower visual quality or change how a mode looks without asking.
   - **Other days:** take the first item in **Up next** in `IMPROVEMENTS.md` that can be done inside this folder and has no `nightly/*` or `claude/*` branch yet and isn't marked *in progress*. Skip items that are merges, deploys or live-site checks, and say in the report that they need Captain J.
5. **Do it** in small commits with clear messages. Update the item's status and notes in `IMPROVEMENTS.md` on the branch.
6. **After.** Run `npm run qa`. Compare with step 3: no new failures, no shader more than 20% slower. If something broke and can't be fixed in the run, say so plainly in the report and leave the branch as it is.
7. **Finish.** Leave the branch committed and unpushed.

## Report (the last message of the run)

Short, plain words:

- What was done, which item, branch name.
- QA result: pass/fail counts, anything new that failed, FPS before → after for any shader that changed more than 10%.
- Path to the screenshots folder (`qa-output/<time>/screenshots/`).
- How to try it: `git checkout <branch> && npm run dev`.
- Questions, if the run stopped to ask.
- End with: "Approve or reject this branch."
