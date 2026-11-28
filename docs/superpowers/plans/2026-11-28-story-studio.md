# Story Studio (PC) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** In the desktop Stories workspace: import AI-written Markdown stories (many at once), write a story from an idea with an API key, cast it to preset/designed/cloned voices, put a ducked music bed under it, export MP3.

**Architecture:** Stories already auto-casts `[Name] line` / `NAME: line` / quoted prose (`electron/src/shared/utils/parseScript.js` → `autoCast.js`) and renders through `/longform/render` → `build_render_cmd` (`backend/services/longform_render.py`). We add: Markdown cleanup + French dialogue to the client import path; a `story_writer` LLM skill + `/stories/write` and `/stories/cast` endpoints that emit the existing tagged-script format; a music input in the final ffmpeg mux, uploaded like the cover image.

**Tech Stack:** FastAPI/Pydantic, pytest (`uv run pytest`), ffmpeg; Electron renderer React/TS, Vitest via `vp test`.

**Spec:** `docs/superpowers/specs/2026-11-28-story-studio-design.md`

**Handoff:** `docs/superpowers/HANDOFF-story-studio.md` — update after every task.

## Global Constraints

- Personal fork: work on branch `feat/story-studio`, commit locally, never push without the owner asking.
- Commits carry only the git identity (no agent co-author trailer — repo rule).
- Writing languages: `en`, `fr` only.
- Script grammar: the existing tagged script (`[Name] text`, `# Chapter`, `[pause]`, `[emotion:…]`). No new markup.
- Every new UI string goes through i18n with keys in all 22 locale files (`tests/test_locale_parity.py`, `bun run locale:check`); French gets a real translation, other locales English text.
- Music defaults: gain −18 dB, ducking on, intro 4 s, outro 5 s, fade-in 1.5 s, fade-out = outro.
- Music upload: `.mp3 .wav .m4a .ogg .flac`, ≤ 50 MB, stored under `OUTPUTS_DIR/story_music/`.
- Story text is sent to the LLM only on an explicit Write / Cast click.

## Review Focus

1. A Markdown story with French dialogue (« … » and lines starting with "— ") must cast speakers, not read everything as Narrator → Task 2 tests.
2. Music with intro must shift chapter markers by the intro length, or M4B chapters land early → Task 4 test.
3. Music shorter than the story must loop; longer must be cut at story end + outro → Task 4 integration test.
4. LLM returns fenced/markdown-wrapped or partly-tagged script → stripped or rejected, never half-cast → Task 6 tests.
5. "Cast with AI" on a long story that the LLM shortens/rewrites → rejected per chapter, original kept → Task 8 tests.

---

### Task 1: Markdown cleanup on import

**Files:**
- Modify: `electron/src/shared/utils/importStory.js` (+ `importStory.d.ts`)
- Test: `electron/src/shared/utils/importStory.test.js`

**Interfaces:**
- Produces: `cleanMarkdown(text: string): string`; `importToText(name, content)` calls it for `.md`/`.markdown`.

- [ ] Step 1: tests `cleanMarkdown`:
  - front matter `---\ntitle: x\n---\nHi` → `Hi`
  - `**Bold** and _it_ and [link](http://x)` → `Bold and it and link`
  - `![img](a.png)` line removed; ```` ``` ```` fenced block removed; `---`/`***` rules removed
  - `- item` / `1. item` → `item`; `> quote` → `quote`
  - `# Title` kept; `## Part` → `Part` (plain paragraph); paragraphs separated by one blank line; no `\r`
  - `importToText('a.md', '**x**')` → `x`; `.txt` unchanged.
- [ ] Step 2: run `cd electron && bunx vp test --run --config vite.shared.config.ts src/shared/utils/importStory.test.js` → FAIL.
- [ ] Step 3: implement with line-based linear regexes (no nested quantifiers — CodeQL/ReDoS).
- [ ] Step 4: rerun → PASS. Step 5: commit `feat(stories): clean Markdown on import`.

### Task 2: French dialogue in prose casting

**Files:**
- Modify: `electron/src/shared/utils/parseScript.js`
- Test: `electron/src/shared/utils/parseScript.test.js`

**Interfaces:**
- Produces: `parseScript` unchanged signature; also recognises French.

- [ ] Step 1: tests:
  - `« Bonjour », dit Léa.` → `[{speaker:'Léa', text:'Bonjour'}]` (narration remainder to Narrator as today's English behaviour does)
  - `— Où vas-tu ? demanda Tom.` → speaker `Tom`, text `Où vas-tu ?`
  - French verbs: dit, demanda, répondit, murmura, chuchota, cria, s'exclama, ajouta, reprit, lança, souffla, hurla.
  - Accented names keep accents (`Léa`, `Zoé`); `normalizeSpeaker('élodie')` → `Élodie`.
  - Existing English tests still pass.
- [ ] Step 2: run `bunx vp test --run --config vite.shared.config.ts src/shared/utils/parseScript.test.js` → FAIL.
- [ ] Step 3: extend `TAG_VERBS`, quote matching (`«…»`, `“…”`), dash-led dialogue lines, and name class `[\p{L}][\p{L}'-]*` with the `u` flag.
- [ ] Step 4: PASS. Step 5: commit `feat(stories): cast French dialogue`.

### Task 3: Import many stories at once

**Files:**
- Create: `electron/src/renderer/src/features/longform/story-batch-import.ts`
- Modify: `electron/src/renderer/src/features/longform/longform-page.tsx` (input `multiple` in Stories mode; >1 file → batch)
- Test: `electron/src/renderer/src/features/longform/story-batch-import.test.ts`
- Locales: `stories.batchImported` ("Imported {{n}} stories to Projects")

**Interfaces:**
- Consumes: `importToText` (Task 1), `blankLongformDraft()`, `projectLibrary.save(name, 'stories', draft)`.
- Produces: `storyDraftsFromFiles(files: {name: string; text: string}[]): {name: string; draft: Draft}[]` — name = file stem; draft = blank + `importText` = cleaned text + `title` = first `# ` heading or stem. Empty files skipped.

- [ ] Step 1: tests: two files → two drafts with names `dragon`, `foret` from `dragon.md`, `foret.md`; title from heading; empty file skipped.
- [ ] Step 2: FAIL (`bunx vp test --run src/renderer/src/features/longform/story-batch-import.test.ts`).
- [ ] Step 3: implement; page saves each via `projectLibrary.save` and shows the count; one file keeps today's path.
- [ ] Step 4: PASS + `bun run --cwd electron locale:check`. Step 5: commit.

### Task 4: Music bed in the mux (backend)

**Files:**
- Modify: `backend/services/longform_render.py` (`MusicBed`, `build_render_cmd(..., music=None)`, chapter shift helper)
- Modify: `backend/api/routers/audiobook.py` (`POST /stories/music`, `_safe_music_path`, request fields, manifest + resume carry them, shift chapters_meta)
- Test: `tests/test_story_music.py`

**Interfaces:**
- Produces:
  - `@dataclass(frozen=True) class MusicBed: path: str; total_s: float; gain_db: float = -18.0; duck: bool = True; intro_s: float = 4.0; outro_s: float = 5.0`
  - `build_render_cmd(..., music: MusicBed | None = None)` — `None` ⇒ argv byte-identical to today.
  - `shift_chapters(chapters_meta, offset_s) -> list` (same shape, start/end + offset).
  - Request fields on `LongformRenderRequest` and `AudiobookRequest`: `music_path: str|None`, `music_gain_db: float = -18`, `music_duck: bool = True`, `music_intro_s: float = 4`, `music_outro_s: float = 5` (clamped 0–30 s, gain −40…0).
  - `POST /stories/music` (multipart `music`) → `{"path": str}`.
- [ ] Step 1: tests:
  - `build_render_cmd(... music=None)` equals the current argv (snapshot existing call).
  - with music: argv contains `-stream_loop -1 -i <music>`, a `-filter_complex` with `sidechaincompress` (duck) / without it (`duck=False`), `adelay=4000|4000`, `afade=t=out:st=<total+4>`, `-map [out]`, and loudnorm folded into the graph when a preset is set.
  - `shift_chapters([{start:0,end:10}], 4)` → `[{start:4,end:14}]` (use the real key names of `chapters_meta`).
  - upload rejects `.exe` and >50 MB; `_safe_music_path` rejects paths outside `story_music/`.
  - integration (skip if no ffmpeg): 3 s sine speech + 1 s music, intro 1, outro 1 → output duration 5.0 ± 0.15 s.
- [ ] Step 2: `uv run pytest tests/test_story_music.py -q` → FAIL.
- [ ] Step 3: graph (music input index after metadata/cover):
  `[0:a]aformat=sample_rates=48000:channel_layouts=stereo,adelay=I|I,apad=pad_dur=O,asplit=2[sp][key]`;
  `[M:a]aformat=…,volume=GdB,atrim=0:T,afade=t=in:d=1.5,afade=t=out:st=T-O:d=O[bed]` with `T = total+intro+outro`;
  duck: `[bed][key]sidechaincompress=threshold=0.02:ratio=8:attack=20:release=400[bd]`;
  `[sp][bd]amix=inputs=2:duration=first:normalize=0[mx]`, then optional loudnorm → `[out]`.
  `total_s` = sum of chapter durations the renderer already has for `chapters_meta`.
- [ ] Step 4: PASS + `uv run pytest tests/test_longform_render.py tests/test_audiobook_resume_api.py tests/test_audiobook_cover.py -q`. Step 5: commit.

### Task 5: Music bed UI

**Files:**
- Modify: `electron/src/renderer/src/features/longform/longform-session.ts` (Draft fields `musicPath, musicName, musicGainDb, musicDuck, musicIntroS, musicOutroS`; restore + request body)
- Create: `electron/src/renderer/src/features/longform/music-settings.tsx` (+ test)
- Modify: the Stories settings panel that hosts `ProductionSettings` to include it
- Locales: `stories.music.*` (title, choose, remove, volume, duck, intro, outro)

**Interfaces:**
- Consumes: `POST /stories/music`, request fields from Task 4.
- [ ] Step 1: tests: choosing a file uploads and stores `musicPath`/`musicName`; remove clears; render body includes `music_*` only when `musicPath` set; restored draft without fields gets defaults.
- [ ] Step 2: FAIL. Step 3: implement. Step 4: PASS + `bun run --cwd electron typecheck` + `locale:check`. Step 5: commit.

### Task 6: Story writer (backend)

**Files:**
- Modify: `backend/services/llm_skills.py` (add `_skill("story_writer")`, docstring list)
- Create: `backend/services/story_writer.py`
- Modify: `backend/api/routers/stories.py` (`POST /stories/write`)
- Locales: `settings.llmskills_story_writer_name` / `_desc` (22 files)
- Test: `tests/test_story_writer.py`

**Interfaces:**
- Produces:
  - `class StoryRequest(BaseModel): idea: str (1–2000 chars); language: Literal["en","fr"]; minutes: int = 5 (1–30); listener_age: int = 6 (2–16); tone: str = ""`
  - `class StoryCharacter(BaseModel): name: str; description: str; suggested_voice: str`
  - `class StoryResult(BaseModel): title: str; script: str; characters: list[StoryCharacter]`
  - `validate_tagged_script(script: str, names: set[str]) -> list[str]` — errors; every non-blank line is `# Title` or `[Name] text` with `Name` in `names ∪ {"Narrator"}`; inline `[pause…]`/`[emotion:…]` allowed.
  - `write_story(req: StoryRequest, llm) -> StoryResult` — LLM must reply JSON `{title, characters, script}`; strip ``` fences; one retry with the errors appended; still invalid → `StoryWriteError`.
  - Endpoint: skill not ready → 503 `{"detail": "story_writer_unavailable"}`; `StoryWriteError` → 502.
- [ ] Step 1: tests with a fake backend (`chat()` returning canned strings): valid JSON → result; fenced JSON → parsed; unknown speaker then valid on retry → result, 2 calls; invalid twice → error; prompt contains target words `minutes*140` and the language; skill listed in `all_skills()`.
- [ ] Step 2: `uv run pytest tests/test_story_writer.py tests/test_llm_skills.py -q` → FAIL.
- [ ] Step 3: implement using `llm_skills.skill_backend("story_writer")`; `OffBackend` ⇒ not ready. Prompt: children's story for age N, in the language, `# Title` per chapter, every line tagged, narrator as `[Narrator]`, short sentences, occasional `[pause]`.
- [ ] Step 4: PASS + `uv run pytest tests/test_locale_parity.py -q`. Step 5: commit.

### Task 7: Story writer UI

**Files:**
- Create: `electron/src/renderer/src/features/longform/story-writer-dialog.tsx` (+ test)
- Modify: `longform-page.tsx` (Stories header button "Write with AI")
- Locales: `stories.writer.*`

**Interfaces:**
- Consumes: `POST /stories/write` (Task 6).
- Produces: on success `set({ importText: result.script, title: result.title })`; 503 → message with a link to Settings → LLM providers.
- [ ] Step 1: tests: submit sends `{idea, language, minutes, listener_age, tone}`; success fills importText; 503 shows the settings hint; button disabled while running.
- [ ] Step 2: FAIL. Step 3: implement. Step 4: PASS + typecheck + locale:check. Step 5: commit.

### Task 8: Cast with AI (imported prose → tagged script)

**Files:**
- Modify: `backend/services/story_writer.py` (`cast_story`, `words_unchanged`)
- Modify: `backend/api/routers/stories.py` (`POST /stories/cast`)
- Modify: `story-editor.tsx` or page header: "Cast with AI" when `importText` is non-empty
- Test: `tests/test_story_writer.py` (cast cases), renderer test for the button

**Interfaces:**
- Produces:
  - `words_unchanged(original: str, tagged: str) -> bool` — remove `[…]` tags at line start and inline markers, collapse whitespace, compare casefold-equal word sequences.
  - `cast_story(text: str, language: str, llm) -> str` — split on `# ` headings into chunks ≤ 6000 chars; each chunk: LLM returns tagged script; chunk accepted only if `validate_tagged_script` passes and `words_unchanged`; otherwise that chunk stays untagged (as `[Narrator] …` lines). Returns joined script.
  - Endpoint body `{text, language}` → `{script, rejected_chunks: int}`.
- [ ] Step 1: tests: faithful tagging accepted; a chunk that drops a word → rejected and original kept; two chapters → two LLM calls; `rejected_chunks` counted.
- [ ] Step 2: FAIL. Step 3: implement. Step 4: PASS. Step 5: commit.

### Task 9: Docs + final verification

- [ ] Add `docs/stories-ai.md` (user guide: import Markdown, write with AI, voices incl. kid voice, music, export to phone) and link it from `docs/` index if one lists guides.
- [ ] Run: `uv run pytest tests/test_story_music.py tests/test_story_writer.py tests/test_llm_skills.py tests/test_longform_render.py tests/test_locale_parity.py tests/test_no_hardcoded_cjk.py -q` and `bun run --cwd electron test` and `bun run --cwd electron typecheck`. All green.
- [ ] Commit; update handoff.

### Task 0 (owner, any time): kid-voice test

Needs a 10–20 s recording of the child. Generate the same 4 lines (2 EN, 2 FR) with OmniVoice clone, other installed French-capable clone engines, and Voice Design (Age child, Pitch high). Owner picks; record the choice in the handoff.
