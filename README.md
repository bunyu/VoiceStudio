# VoiceStudio — Story Studio fork

A personal fork of [VoiceStudio](https://github.com/debpalash/VoiceStudio) (fully
local voice cloning, voice design, dubbing and dictation) that turns its
**Stories** workspace into a small studio for **children's stories in English
and French**: write a story from an idea, import stories you already wrote with
an AI, give every character a voice (including a cloned child's voice), put
music under it and export an MP3 for the phone.

Everything runs on your computer. The only things sent out are the idea or story
text, to the AI provider you configure, and only when you click **Write with AI**
or **Cast with AI**.

## What this fork adds

| Feature | What it does |
|---|---|
| **Write with AI** | Type an idea, pick English or French, 1–15 minutes, the listener's age and a tone. You get a finished story with one `[Speaker] line` per utterance, ready to cast. Uses your own API key (Claude, OpenAI, Gemini, OpenRouter or any OpenAI-compatible host). |
| **Bulk Markdown import** | Select several `.md`/`.txt` files at once; each becomes its own saved Stories project. Markdown formatting is removed and `#` headings become chapters. |
| **French dialogue** | Automatic casting now understands « guillemets », dialogue lines starting with "—", French speech verbs (*dit, demanda, répondit…*) and accented names. |
| **Cast with AI** | Marks who says each line of an existing story. Any part where the AI changed a word is kept exactly as written. |
| **Music bed** | One music file under the narration: volume, automatic lowering under speech, intro and outro with fades, looping. Chapter markers move with the intro; changing music never re-generates speech. |
| **Sample stories** | Six ready-to-narrate stories in [`samples/stories/`](samples/stories/README.md): three for an 11-year-old boy, three for an 8-year-old girl, in English and French. |

Full guide: **[docs/stories-ai.md](docs/stories-ai.md)**.

## Get started

```bash
git clone https://github.com/bunyu/VoiceStudio.git
cd VoiceStudio
git switch feat/story-studio
bun run dev
```

`bun run dev` installs the JavaScript and Python dependencies, then opens the
desktop app. On a slow PC (hard disk, 8 GB RAM), build once with `bun run build`
and then start with **`bun run start`**: it skips the live compiler and opens
faster. The first start can take a few minutes while the backend loads.
Prebuilt Windows installers of this fork are produced by the
[Windows installer workflow](https://github.com/bunyu/VoiceStudio/actions/workflows/fork-windows-installer.yml)
(open the latest run → Artifacts). See [Electron setup](electron/README.md) and
[troubleshooting](docs/install/troubleshooting.md) if something goes wrong.

Then:

1. **Settings → LLM providers**: add an API key and make it active
   (Settings → LLM Skills → **Story writer** must be on).
2. **Models**: install a voice engine that speaks your story's language.
   **Supertonic-3** (7 preset voices, English and French) or **OmniVoice**
   (cloning and voice design, many languages).
3. **Stories → Write with AI**, or **Import** the files in `samples/stories/`.
4. Click **Auto-cast** and choose a voice for each character:
   - a preset voice;
   - a designed voice (**Voice design** → Age: child, Pitch: high);
   - a cloned voice (**Voice cloning**, 10–20 s of clean speech, with permission).
5. Side panel → **Music → Add music**, choose **MP3**, and generate.
6. Copy the MP3 to your phone.

## Platforms

Same as upstream: Windows x64, macOS on Apple Silicon and Linux, with CUDA, Apple
MPS, ROCm or CPU detected automatically. Install guides:
[Windows](docs/install/windows.md) · [macOS](docs/install/macos.md) ·
[Linux](docs/install/linux.md) · [Docker](docs/install/docker.md).
This fork is tested on Windows.

## Story format

Stories are plain text, one utterance per line:

```text
# Pip, the Cloud Who Could Not Rain
[Narrator] High above the hills lived a little cloud called Pip.
[Pip] [emotion:sad] I try and try, but nothing comes out.
[pause]
[Thunder] Don't worry, Pip. Every cloud has its own gift.
```

`# Title` starts a chapter, `[Name]` names the speaker, `[pause]` adds a pause
and `[emotion:…]` directs engines that support emotion. Prose with quotes
(`"Run!" shouted Milo.`, `« Bonjour », dit Léa.`) and `NAME: line` scripts also
cast automatically.

## Limits

- **Write with AI** makes stories of up to 15 minutes in one request.
- With music, the highlighted text in the built-in player ignores the intro offset.
- Children's voices are the hardest case for voice cloning. Try a clone and a
  designed child voice and keep the one that sounds right.

## For developers

- Design: [`docs/superpowers/specs/2026-11-28-story-studio-design.md`](docs/superpowers/specs/2026-11-28-story-studio-design.md)
- Plan: [`docs/superpowers/plans/2026-11-28-story-studio.md`](docs/superpowers/plans/2026-11-28-story-studio.md)
- Current state and next steps: [`HANDOFF.md`](HANDOFF.md)
- Main code: `backend/services/story_writer.py`, `backend/services/longform_render.py`
  (`MusicBed`), `backend/api/routers/stories.py`, `electron/src/renderer/src/features/longform/`
  (`story-ai-tools.tsx`, `music-settings.tsx`, `story-batch-import.ts`),
  `electron/src/shared/utils/` (`importStory.js`, `parseScript.js`).
- Tests: `uv run pytest tests/test_story_writer.py tests/test_story_music.py -q`;
  frontend in `electron/`: `bunx vp test --run --pool=threads src/renderer/src/features/longform/`.

Everything else (dubbing, dictation, local API, model manager, platforms) works as
in upstream VoiceStudio; see [all guides](docs/README.md).

## License & responsible use

Built on [VoiceStudio](https://github.com/debpalash/VoiceStudio) by its
maintainers and contributors (upstream community:
[Discord](https://discord.gg/bzQavDfVV9)). Voices and models come from their own authors; see
[model credits](docs/model-credits.md). Licensed under the
[GNU AGPL-3.0](LICENSE), like upstream. Only clone a voice you have permission
to use.
