# Story Studio (PC) — design

Date: 2026-11-28 · Status: approved 2026-11-28 (owner: "continue with your proposition") · Scope: personal fork, desktop (Electron + backend) only

## Intent

Turn an idea into a narrated children's-style story, in English or French, on the PC:
type an idea (or bring stories already written with another AI as Markdown), get a
cast script, voice it with preset, designed or cloned voices — including a cloned
kid's voice — put music under it, and export an audio file to copy to the phone.

PC first because it is the simplest path with the best quality: everything below
the "writer" already exists in the Stories workspace. The phone only plays the
exported file for now.

## Goals

1. **Idea → story** with an API key (Claude by default; any provider in
   `backend/services/llm_providers.py` works).
2. **Import Markdown stories** written elsewhere — one file or many at once.
3. **Cast** each character to a voice: Supertonic-3 presets, a Voice Design voice
   (Age: child), or a cloned voice.
4. **Clone a kid's voice** that works in English and French.
5. **Music bed** under the narration, ducked under speech, with optional
   intro/outro.
6. **Export** MP3 (phone-friendly) or M4B with chapters.

## Non-goals

- Phone-side writing or rendering (later: Option A).
- iOS parity, upstream VoiceStudio rules about mobile/contract (personal fork).
- Music generation. The user supplies the music file.
- Local LLMs (Ollama/LM Studio) — the existing registry supports them, so they
  come for free later, but they are not tested in this round.

## Anti-goals

- The writer silently changing the words of an imported story.
- A story that can't be rendered because the AI produced broken markup.
- Music that drowns the voice.

## Constraints

- English and French only for writing; rendering uses engines that speak French
  (Supertonic-3 presets, OmniVoice clone/design).
- The API key stays in the existing Settings → providers store; the story text is
  the only thing sent, only when the user clicks Write or Cast.
- Script grammar is what Stories already reads: the tagged script `[Name] line`
  (`electron/src/shared/utils/parseScript.js`, auto-cast by `autoCast.js`), plus
  `# Chapter`, `[pause …]`, `[emotion:TEXT]`. No new markup. (Found during
  planning: Stories casts `[Name] line`, `NAME: line` and quoted English prose
  on its own, so the writer emits `[Name]` lines instead of `[voice:]` tags.)

## Approaches considered

| | What | Trade-off |
|---|---|---|
| A | Phone app (VoiceStudio Android) writes and renders | Works offline away from the PC; weaker writer (Qwen3-1.7B) and only OmniVoice for French cloning; most work |
| B | Fork VieNeu Reader | Nice player, but engine, casting, writer and export all rebuilt |
| **C (chosen)** | **PC writes and renders, phone plays the file** | **Simplest, best quality; needs the PC to make a story** |

Owner picked C (2026-11-28) and an API key for the writer.

## Design

### Step 0 — kid-voice test (before any UI work)

Record 10–20 s of the child talking naturally, in a quiet room. On the PC, generate
the same four lines (two EN, two FR) with:

1. OmniVoice clone of the recording,
2. the other installed clone engines that speak the language,
3. Voice Design: Age child, Pitch high, both genders.

Owner listens and picks. Outcome decides the default "kid" voice; if no clone is
good enough, Voice Design child is the fallback. No code.

### 1. Story writer (new LLM skill)

- Add `story_writer` to `backend/services/llm_skills.py` (same pattern as
  `dub_translation`), so it inherits provider choice, key resolution and the
  per-skill provider override.
- New endpoint `POST /api/stories/write` in `backend/api/routers/stories.py`:
  input `{idea, language: "en"|"fr", minutes, listener_age, characters_hint?,
  tone?}` → output `{title, script, characters: [{name, description, suggested_voice}]}`.
- Prompt asks for: one `# Title` per chapter, every line tagged `[Name] text`
  with the narrator as `[Narrator]`, occasional `[pause]` and `[emotion:…]`. Length target ≈ 140 words per
  minute.
- **Validation:** the backend parses the reply with `parse_script_to_spans`; every
  `[voice:]` name must be in `characters`. Invalid → one automatic retry with the
  parser's error; still invalid → return the text with a clear error, never a
  half-tagged script.
- `suggested_voice` is a hint ("child girl", "old man", "narrator") the cast screen
  uses to pre-fill voices.

### 2. Markdown import (new)

- Desktop: "Import stories" accepts several `.md`/`.txt` files (or a folder). Each
  file becomes one story project; `#` headings become chapters (existing
  `chapterize_plaintext` behaviour).
- **Markdown cleanup** (pure function, both parser twins not needed — backend only):
  strip YAML front matter, `**`/`_` emphasis, links (keep text), images, code
  fences, horizontal rules, list bullets; keep paragraphs and `#` headings;
  `##`+ headings become plain paragraphs.
- **French dialogue** for the existing prose caster: « … » quotes, lines starting
  with "— ", and French speech verbs (dit, demanda, répondit…). Today it only
  knows English quotes and verbs.
- **Optional "Cast with AI"** (same `story_writer` skill, a cast-only prompt):
  rewrites the prose as `[Name] line` lines **without changing any word**.
  Guard: after removing all tags and normalising whitespace, the result must equal
  the cleaned input exactly; otherwise reject and keep the untagged story. Long
  stories are cast chapter by chapter.
- Without "Cast with AI", the story is narrated by one voice and the user can tag
  lines by hand in the existing editor (`[voice:]` toolbar already exists).

### 3. Cast (existing, small additions)

Existing `story-cast.tsx` / `cast-map` maps each `[voice:NAME]` to a voice profile.
Additions: pre-fill from `suggested_voice`, and a "kid voice" shortcut to the
voice chosen in Step 0. Language of the story is passed to the engine.

### 4. Music bed (new)

- Story settings get: music file (mp3/wav/m4a/ogg), music volume (default −18 dB
  under voice), ducking on/off (default on), optional intro (music alone, default
  4 s) and outro (default 5 s), fade in/out.
- Uploaded like the cover image; mixed at the final mux (`build_render_cmd` in
  `backend/services/longform_render.py`, called from `backend/api/routers/audiobook.py`): loop the
  music to length, `sidechaincompress` keyed on the narration for ducking, fades,
  then `amix`. Chapter WAVs and their cache stay music-free, so changing the music
  never re-renders speech.
- Music file is copied into the project so the project stays self-contained.

### 5. Export (existing)

MP3 (default for phone) or M4B with chapters. Copy to the phone by any means;
nothing new.

## Order of work

1. Step 0 kid-voice test (owner + agent, no code).
2. Markdown import + cleanup (useful immediately with the owner's existing stories).
3. Music bed.
4. Story writer + validation.
5. Cast with AI for imported stories; cast pre-fill.

Each step ships with tests: Markdown cleanup golden cases, writer validation with a
fake LLM reply (valid, broken markup, unknown character), cast-guard (word change
rejected), music mix length/levels on short synthetic audio.

## Left to the builder

- Exact prompt wording and the default model per provider.
- UI placement of "Write a story" and "Import stories" inside the Stories page.
- ffmpeg filter parameters beyond the defaults above.
