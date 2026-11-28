# Handoff — Story Studio (PC)

Read this first in a new session, then the plan. Update it after every task.

- Spec: `docs/superpowers/specs/2026-11-28-story-studio-design.md` (approved)
- Plan: `docs/superpowers/plans/2026-11-28-story-studio.md`
- Branch: `feat/story-studio` (local only, never pushed)
- Owner rules for this work: personal fork, ignore upstream iOS/Android parity;
  if the owner doesn't answer a question, continue with the proposal.

## Status

| Task | State | Notes |
|---|---|---|
| 0 Kid-voice test | waiting on owner | needs a 10–20 s recording of the child |
| 1 Markdown cleanup | done 9140120ae | `cleanMarkdown` in `electron/src/shared/utils/importStory.js` |
| 2 French dialogue | done 9bb9b1ddb | `parseScript.js`: « », dash lines, French verbs, accented names |
| 3 Batch import | todo | |
| 4 Music backend | done 3e698fc4b | `MusicBed`/`pad_chapters` in `longform_render.py`; `/stories/music`, `music_*` request fields in `audiobook.py` |
| 5 Music UI | todo | |
| 6 Writer backend | done 3e776934f | `backend/services/story_writer.py`, `/stories/write` (503 `story_writer_unavailable`, 502 unusable) |
| 7 Writer UI | todo | |
| 8 Cast with AI | backend done 3e776934f; UI todo | `/stories/cast` → `{script, rejected_chunks}` |
| 9 Docs + verify | todo | |

## Open questions for the owner (proceed with the default if unanswered)

- How is dialogue written in their existing AI stories? Default: support both
  quotes/dashes (Task 2) and `Name: line` (already supported).
- Kid voice choice (Task 0). Default until then: Voice Design, Age child.

## How to run tests (this machine)

- Python: `uv run pytest tests/test_story_writer.py tests/test_story_music.py -q`
- Frontend: bun was installed with `npm i -g bun`; in PowerShell prepend
  `$env:Path = "$env:APPDATA\npm;$env:Path"` (that is APPDATA backslash npm). Then in `electron/`:
  `bunx vp test --run --config vite.shared.config.ts --pool=threads <files>` for
  `src/shared/**`, and `bunx vp test --run --pool=threads <files>` for renderer tests.
  The default forks pool timed out under load.
- Locale keys: `python docs/superpowers/tools/add_locale_keys.py electron/src/renderer/src/i18n/locales <spec.json>`; all 22 locales
  must get every key (`uv run pytest tests/test_locale_parity.py`).

## Known limits / decisions made without the owner

- Story length capped at 15 minutes: no max_tokens is sent to the provider, and
  Claude's default output limit (~4k tokens) would cut longer stories.
- With music, the synced text highlight in the player is not shifted by the intro.
- Loudness two-pass measures the narration alone, then applies to the mix.

## Log

- 2026-11-28: studied VieNeu-TTS android + VoiceStudio; owner chose PC-first
  (Option C), API-key writer, Markdown batch import, music bed. Spec + plan written.
- 2026-11-28: tasks 1, 2, 4, 6 and the Cast-with-AI backend done; 188 backend
  tests + 65 parser tests green. Next: Task 3 batch import, 5 music UI, 7 writer UI, 8 cast UI.
