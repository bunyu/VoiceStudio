# Handoff — Story Studio (PC)

Read this first in a new session (it lives at the repo top level), then the plan. Update it after every task.

- Spec: `docs/superpowers/specs/2026-11-28-story-studio-design.md` (approved)
- Plan: `docs/superpowers/plans/2026-11-28-story-studio.md`
- User guide: `docs/stories-ai.md`; sample stories: `samples/stories/`
- Branch: `feat/story-studio`
- Owner rules for this work: personal fork, ignore upstream iOS/Android parity;
  if the owner doesn't answer a question, continue with the proposal.
- **Push target:** remote `fork` = https://github.com/bunyu/VoiceStudio (the owner's fork).
  `origin` is the UPSTREAM repo (github.com/debpalash/VoiceStudio): never push there.

## Status

| Task | State | Notes |
|---|---|---|
| 0 Kid-voice test | waiting on owner | needs a 10–20 s recording of the child |
| 1 Markdown cleanup | done | `cleanMarkdown` in `electron/src/shared/utils/importStory.js` |
| 2 French dialogue | done | `parseScript.js`: « », dash lines, French verbs, accented names; headings stay separate in tagged scripts |
| 3 Batch import | done | `story-batch-import.ts`; Stories import input is `multiple`, >1 file → one saved project each |
| 4 Music backend | done | `MusicBed`/`pad_chapters` in `longform_render.py`; `/stories/music`, `music_*` request fields in `audiobook.py` |
| 5 Music UI | done | `music-settings.tsx` inside `BookSettings`; `BookOptions.music` + `musicRequest()` |
| 6 Writer backend | done | `backend/services/story_writer.py`, `/stories/write` (503 `story_writer_unavailable`, 502 unusable) |
| 7 Writer UI | done | `story-ai-tools.tsx` (Write with AI dialog) |
| 8 Cast with AI | done | `/stories/cast` → `{script, rejected_chunks}`; button in `story-ai-tools.tsx` |
| 9 Docs + verify | done | README feature line + Documentation row, `docs/stories-ai.md`, docs index |
| Samples | done | 3 stories for a boy of 11 (2 EN, 1 FR), 3 for a girl of 8 (1 EN, 2 FR) |
| Push | done | `git push -u fork feat/story-studio` |
| README / CLAUDE.md | done | README rewritten for the fork; fork section at the top of CLAUDE.md and AGENTS.md; handoff moved to `HANDOFF.md` |

## Next steps

1. Owner: kid-voice test (Task 0), then record the chosen voice here.
2. Try it in the app (`bun run dev` in `electron/`, backend via the usual launcher):
   import `samples/stories/girl-8/*.md`, Auto-cast, add music, export MP3.
3. Possible follow-ups: shift the synced-text highlight by the music intro; longer
   AI stories (outline first, then one call per chapter, or send max_tokens).

## Open questions for the owner (proceed with the default if unanswered)

- How is dialogue written in their existing AI stories? Default: all of
  `[Name] line`, `NAME: line`, quotes and French dashes are supported.
- Kid voice choice (Task 0). Default until then: Voice Design, Age child.

## How to run tests (this machine)

- Python: `uv run pytest tests/test_story_writer.py tests/test_story_music.py tests/test_llm_skills.py tests/test_longform_render.py tests/test_locale_parity.py -q`
- Frontend: bun was installed with `npm i -g bun`; in PowerShell prepend
  `$env:Path = "$env:APPDATA\npm;$env:Path"` (that is APPDATA backslash npm). Then in `electron/`:
  `bunx vp test --run --config vite.shared.config.ts --pool=threads src/shared/utils/` and
  `bunx vp test --run --pool=threads src/renderer/src/features/longform/`.
  The default forks pool timed out under load. Also `bun run typecheck`, `bun run locale:check`,
  `bunx vp fmt <files>`.
- Locale keys: `python docs/superpowers/tools/add_locale_keys.py electron/src/renderer/src/i18n/locales <spec.json>`;
  all 22 locales must get every key (French translated, others English).
- `ruff` is not installed in the venv; Python lint was not run.

## This PC (owner's machine)

- C: is a 119 GB SSD that was full; D: is a 1 TB **HDD** (slow). 8 GB RAM, i7-6700, CPU backend
  (`CUDA probe failed`). Defender real-time scanning is on.
- User env vars (set 2026-11-28) move data and caches to D:: `OMNIVOICE_DATA_DIR=D:\VoiceStudioData\data`,
  `OMNIVOICE_CACHE_DIR=D:\VoiceStudioData\models`, `UV_CACHE_DIR=D:\cache\uv`, `BUN_INSTALL_CACHE_DIR=D:\cache\bun`,
  `npm_config_cache=D:\cache\npm`, `PIP_CACHE_DIR=D:\cache\pip`, `GRADLE_USER_HOME=D:\cache\gradle`.
  Only terminals opened after that see them. Freed 16 GB on C: (uv/npm/bun/pip caches cleared, ~/.gradle moved).
- `bun run dev` failed with `spawnSync bun ENOENT` (npm-installed bun has only .cmd/.ps1 shims);
  fixed in `scripts/prepare-dev.mjs` (`bunCommand` uses `npm_execpath`).
- GPU: GTX 1060 6GB (Pascal, sm_61). The locked cu128 PyTorch has no kernels for it. The
  packaged app already installs a CUDA 12.6 overlay for such cards; source setup did not.
  Fixed: `scripts/setup-api.mjs` now adds `uv pip install torch/torchaudio/torchvision==<pyproject
  pin>+cu126` after the sync when `legacyNvidiaCard()` says so (`legacyCudaOverlayArgs` in
  `electron/scripts/torch-variant.mjs`). Each `bun run setup:api` / `bun run dev` re-syncs then
  re-applies the overlay (slow on the HDD); `bun run start` does not touch it.
- "Something went wrong" on launch was the blank-window guard reloading a page that was simply
  slow to load (HDD + backend reading PyTorch at the same time). Fixed in
  `electron/src/main/blank-window-guard.ts`: wait up to 5 min while loading/busy; reload only a
  finished-but-empty page. Verified with `bun run start`: the setup wizard renders.
- Daily use on this PC: `bun run build` once (≈4 min), then `bun run start`.
- **Never plain `uv run`**: it re-syncs `.venv` to the lock and swaps the cu126 PyTorch back to
  cu128 (almost happened 2026-11-28). Use `uv run --no-sync ...`; `bun run setup:api` restores it.
- Owner rule: no test runs for README or docs-only changes.
- Windows installer: `.github/workflows/fork-windows-installer.yml` builds on every push to
  `feat/story-studio` (artifact `VoiceStudio-StoryStudio-windows-x64`), no update feed.
- Backend startup takes ~4 min on the HDD. Suggested to the owner: Defender exclusions for `.venv`,
  `D:\cache`, `D:\VoiceStudioData` (admin, owner's decision). Owner asked about a single .exe:
  offered to build a Windows installer from the fork; not done yet.

## Known limits / decisions made without the owner

- Story length capped at 15 minutes: no max_tokens is sent to the provider, and
  Claude's default output limit (~4k tokens) would cut longer stories.
- With music, the synced text highlight in the player is not shifted by the intro.
- Loudness two-pass measures the narration alone, then applies to the mix.
- No `changelog.d` fragment (it needs a PR number; this is a private fork).

## Log

- 2026-11-28: studied VieNeu-TTS android + VoiceStudio; owner chose PC-first
  (Option C), API-key writer, Markdown batch import, music bed. Spec + plan written.
- 2026-11-28: tasks 1, 2, 4, 6 and the Cast-with-AI backend done.
- 2026-11-28: tasks 3, 5, 7, 8, 9 done; six sample stories; README updated.
  Green: backend story/music/skills/longform/locale tests, 765 shared + 306 longform
  renderer tests, typecheck, locale:check. Push blocked on the fork URL.
  A one-shot resume job was scheduled for 14:40 (session-only).
- 2026-11-28: README replaced with a fork README; handoff moved to `HANDOFF.md`;
  fork section added to CLAUDE.md/AGENTS.md; pushed to `fork` (bunyu/VoiceStudio).
