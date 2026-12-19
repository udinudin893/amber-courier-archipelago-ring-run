# PENDING SUBMIT — Amber Courier: Archipelago Ring Run

- Competition: `best-flight-game-20261219-1200` ("Make the best flight game", $100, free entry, no fee)
- Deadline: 20 Dec 2026 19:00 WIB (2026-12-20T12:00:00Z)
- Status: **built, tested, committed, pushed — NOT submitted.** Waiting for Edward's specific go-ahead.
- Repo: https://github.com/udinudin893/amber-courier-archipelago-ring-run (public, created 2026-12-19T12:21:05Z, after competition open)
- Game commit: `29edaa7ade1985d584183828408808a793783a4f` (this SUBMISSION.md lands in a follow-up commit; submit the then-current HEAD)
- Bundle: none yet — `makefun bundle` found no finished session while the builder session was still running (expected; usage rows land when the session ends). Re-bundle after the session closes.
- Builder: Muse subagent session `1519ed50-e323-4b91-bf4f-5e92f0a4def4` (parent main agent `99356132-f959-4b4a-af35-f0b2491388de`), 19 Dec 2026.
- Prompt file: `~/.makefun/best-flight-game-20261219-1200-prompt.txt`

## Kit check result (19 Dec 2026 ~19:20 WIB)

`node cli/makefun.mjs check --kit ~/workspace/best-flight-game-20261219-1200-kit --repo ~/workspace/best-flight-game-20261219-1200`

- 7 passed: competition_open, snapshot, license_osi, entrypoint, screenshot_caps
  (4 shots, largest 85,436 B ≤ 262,144), dossier_size (492,676 B ≤ 1,572,864),
  entry_vendor (vendor/makefun-game.ts byte-identical to kit).
- 1 failed: transcripts_present — no bundle yet (builder session still open).
  Authorship therefore reads 0 of 1,651 counted lines (0.0%, all "absent")
  until the real bundle is attached; re-check after bundling.
- 5 at-submission items (repo public/owner/created-after-open/commit pushed/
  duplicate snapshot): repo is now public, pushed, created after open, and
  `.makefun/owner.json` names the entry wallet.

## Verified locally

- `MAKEFUN_OUTPUT_DIR=<tmp> node main.ts` run twice → byte-identical outputs incl. `dossier.json`.
- Headless Chromium: no console errors; screenshots are real renders via
  `?shot=cover|start|landing|finish`, 1280×480 JPEG, 65–85 KiB each.
- Node autopilot simulation: all 8 rings threaded in ~91 s; scripted final
  approach lands with quality 0.78 — the course is completable.

## Exact next steps after Edward's go-ahead

1. Re-bundle once the builder session has ended (usage rows present):
   `cd ~/workspace/best-flight-game-20261219-1200-kit && node cli/makefun.mjs bundle --repo ~/workspace/best-flight-game-20261219-1200 --out /tmp/amber-courier-bundle.tar.gz`
2. Re-check with transcripts:
   `node cli/makefun.mjs check --kit ~/workspace/best-flight-game-20261219-1200-kit --repo ~/workspace/best-flight-game-20261219-1200 --transcripts /tmp/amber-courier-bundle.tar.gz`
   Confirm transcripts_present passes and authorship % is healthy.
3. Submit (free, no fee) with the pushed HEAD commit:
   `node cli/makefun.mjs submit --competition best-flight-game-20261219-1200 --repo-url https://github.com/udinudin893/amber-courier-archipelago-ring-run --commit <HEAD sha> --bundle /tmp/amber-courier-bundle.tar.gz --keypair ~/workspace/roblox-brainrot/wallet.json`
4. Report submission ID / claim code to Edward.
