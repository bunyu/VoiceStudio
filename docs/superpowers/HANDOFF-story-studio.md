# Handoff — Story Studio (PC)

Read this first in a new session, then the plan. Update it after every task.

- Spec: `docs/superpowers/specs/2026-11-28-story-studio-design.md` (approved)
- Plan: `docs/superpowers/plans/2026-11-28-story-studio.md`
- User guide: `docs/stories-ai.md`; sample stories: `samples/stories/`
- Branch: `feat/story-studio`
- Owner rules for this work: personal fork, ignore upstream iOS/Android parity;
  if the owner doesn't answer a question, continue with the proposal.
- **Push target:** `origin` is the UPSTREAM repo (github.com/debpalash/VoiceStudio).
  Never push there. Push only to the owner's own fork; its URL is not known yet
  (no `gh` CLI on this machine). Ask the owner for it.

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
| Push | blocked | needs the owner's fork URL |

## Next steps

1. Owner: give the fork URL → `git remote add fork <url>` → `git push -u fork feat/story-studio`.
2. Owner: kid-voice test (Task 0), then record the chosen voice here.
3. Try it in the app (`bun run dev` in `electron/`, backend via the usual launcher):
   import `samples/stories/girl-8/*.md`, Auto-cast, add music, export MP3.
4. Possible follow-ups: shift the synced-text highlight by the music intro; longer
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
