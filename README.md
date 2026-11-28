# VoiceStudio — Story Studio fork

A personal fork of [VoiceStudio](https://github.com/debpalash/VoiceStudio) (fully
local voice cloning, voice design, dubbing and dictation) that turns its
**Stories** workspace into a small studio for **children's stories in English
and French**:

1. write a story from an idea, or import stories you already wrote with an AI;
2. give every character its own voice, including a cloned child's voice;
3. put music under it;
4. export an MP3 and listen on the phone.

Everything runs on your computer. The only thing sent out is the idea or story
text, to the AI provider you configure, and only when you click **Write with AI**
or **Cast with AI**.

The work lives on the branch **`feat/story-studio`** of
[github.com/bunyu/VoiceStudio](https://github.com/bunyu/VoiceStudio).

---

## Contents

- [What this fork adds](#what-this-fork-adds)
- [Get started](#get-started)
- [Keep downloads off drive C:](#keep-downloads-off-drive-c)
- [Older NVIDIA GPUs (GTX 900/1000)](#older-nvidia-gpus-gtx-9001000)
- [Make a story, step by step](#make-a-story-step-by-step)
- [Story format](#story-format)
- [Prompts for ChatGPT and Suno](#prompts-for-chatgpt-and-suno)
- [Troubleshooting](#troubleshooting)
- [Platforms](#platforms)
- [Limits](#limits)
- [For developers](#for-developers)
- [License & responsible use](#license--responsible-use)

---

## What this fork adds

### Story features

| Feature | What it does |
|---|---|
| **Write with AI** | Type an idea, pick English or French, 1–15 minutes, the listener's age and a tone. You get a finished story with one `[Speaker] line` per utterance, ready to cast. Uses your own API key (Claude, OpenAI, Gemini, OpenRouter or any OpenAI-compatible host). |
| **Bulk Markdown import** | Select several `.md`/`.txt` files at once; each becomes its own saved Stories project. Markdown formatting (bold, links, lists, images, front matter) is removed and `#` headings become chapters. |
| **French dialogue** | Automatic casting understands « guillemets », dialogue lines starting with "—", French speech verbs (*dit, demanda, répondit, murmura…*) and accented names (Léa, Zoé). |
| **Cast with AI** | Marks who says each line of an existing prose story. A part where the AI changed any word is kept exactly as you wrote it. |
| **Music bed** | One music file under the narration: volume, automatic lowering under speech, intro and outro with fades, looping. Chapter markers move with the intro; changing the music never re-generates speech. |
| **Sample stories** | Six ready-to-narrate stories in [`samples/stories/`](samples/stories/README.md): three for an 11-year-old boy, three for an 8-year-old girl, in English and French. |
| **Prompts** | [`samples/stories/PROMPTS.md`](samples/stories/PROMPTS.md): a ChatGPT prompt that writes stories in the importable format, and Suno prompts for matching background music. |

### Fixes for Windows and slower PCs

| Problem | Fix in this fork |
|---|---|
| `bun run dev` stopped with `spawnSync bun ENOENT` when bun was installed through npm | The setup runs the same bun that launched it. |
| "Something went wrong, try again" on start: the window reloaded a page that was only slow to load (hard disk, 8 GB RAM) | The window now waits up to 5 minutes while the page is loading, and only reloads a page that finished but stayed blank. |
| Older NVIDIA cards (GTX 900/1000) ran on the CPU: "no kernel image is available" | Source setup installs the CUDA 12.6 PyTorch build these cards need, like the installed app already did. |
| An installer built from the fork would update itself to upstream releases | The fork's Windows installer is built without an update feed. |

Full user guide: **[docs/stories-ai.md](docs/stories-ai.md)**.

---

## Get started

There are two ways to run the app: the Windows installer (simplest), or from the
source code (needed to change the code).

### Option A: Windows installer

1. Open the [Windows installer workflow](https://github.com/bunyu/VoiceStudio/actions/workflows/fork-windows-installer.yml)
   (you must be signed in to GitHub to download).
2. Click the newest run with a green check mark, then under **Artifacts** download
   **VoiceStudio-StoryStudio-windows-x64** and unzip it.
3. Run `VoiceStudio-…-x64.exe`. The installer is not code-signed, so Windows
   SmartScreen may warn: click **More info → Run anyway**.
4. On first launch the app downloads its Python runtime and libraries (several GB)
   and asks before downloading each voice model.

A new installer is built automatically every time the branch is pushed. It never
updates itself to an upstream release; install a newer build from the same page.

### Option B: from source

**Prerequisites** (Windows; macOS and Linux are similar):

| Tool | Install |
|---|---|
| Git | <https://git-scm.com/download/win> |
| Node.js 22 or newer | <https://nodejs.org> |
| Bun | `powershell -c "irm bun.sh/install.ps1 \| iex"` (or `npm install -g bun`) |
| uv (manages Python) | `powershell -c "irm https://astral.sh/uv/install.ps1 \| iex"` |
| NVIDIA driver (optional) | Only for GPU acceleration; recent Game Ready or Studio driver |

**First time**

```powershell
git clone https://github.com/bunyu/VoiceStudio.git D:\work\VoiceStudio
cd D:\work\VoiceStudio
git switch feat/story-studio
bun run dev
```

`bun run dev` installs the JavaScript and Python dependencies (several GB, put the
checkout on a drive with space), picks the right PyTorch for your GPU, then opens
the app with a live compiler, which is useful while editing code.

**Every day after that** (faster, recommended on a slower PC):

```powershell
cd D:\work\VoiceStudio
bun run build    # only after pulling new code; about 4 minutes on a hard disk
bun run start
```

`bun run start` opens the already-built app. The first start can take a few
minutes while the backend loads its libraries; the window stays dark until then.

**Update to the latest version**

```powershell
cd D:\work\VoiceStudio
git pull
bun run setup:api   # refreshes Python packages (and the GPU build)
bun run build
bun run start
```

---

## Keep downloads off drive C:

By default on Windows, VoiceStudio and its tools store models and caches under
`C:\Users\<you>\AppData`, which can fill a small system drive. Point them at
another drive with these **user environment variables** (one-time setup):

| Variable | Example value | What goes there |
|---|---|---|
| `OMNIVOICE_DATA_DIR` | `D:\VoiceStudioData\data` | your voices, projects, settings |
| `OMNIVOICE_CACHE_DIR` | `D:\VoiceStudioData\models` | downloaded models (Whisper, voice engines) |
| `UV_CACHE_DIR` | `D:\cache\uv` | Python package cache |
| `BUN_INSTALL_CACHE_DIR` | `D:\cache\bun` | Bun package cache |
| `npm_config_cache` | `D:\cache\npm` | npm cache |
| `PIP_CACHE_DIR` | `D:\cache\pip` | pip cache |
| `GRADLE_USER_HOME` | `D:\cache\gradle` | Gradle (Android builds) |

Set them all from PowerShell:

```powershell
$vars = @{
  OMNIVOICE_DATA_DIR = 'D:\VoiceStudioData\data'; OMNIVOICE_CACHE_DIR = 'D:\VoiceStudioData\models'
  UV_CACHE_DIR = 'D:\cache\uv'; BUN_INSTALL_CACHE_DIR = 'D:\cache\bun'
  npm_config_cache = 'D:\cache\npm'; PIP_CACHE_DIR = 'D:\cache\pip'; GRADLE_USER_HOME = 'D:\cache\gradle'
}
foreach ($k in $vars.Keys) {
  New-Item -ItemType Directory -Force $vars[$k] | Out-Null
  [Environment]::SetEnvironmentVariable($k, $vars[$k], 'User')
}
```

Then **open a new terminal**: only terminals opened afterwards see the new paths.
Old caches can be cleared with `uv cache clean` (run it before the new
`UV_CACHE_DIR` applies) and by deleting `%LOCALAPPDATA%\npm-cache`,
`%USERPROFILE%\.bun\install\cache` and `%LOCALAPPDATA%\pip\cache`.

To speed up a hard-disk PC, you can also exclude the project's `.venv`,
`D:\cache` and `D:\VoiceStudioData` from Windows Defender real-time scanning
(admin PowerShell, your security decision):

```powershell
Add-MpPreference -ExclusionPath "D:\work\VoiceStudio\.venv","D:\cache","D:\VoiceStudioData"
```

---

## Older NVIDIA GPUs (GTX 900/1000)

PyTorch's default CUDA 12.8 build no longer includes kernels for Maxwell and
Pascal cards (compute capability 5.0–6.1, e.g. GTX 960, GTX 1060, GTX 1080). The
app's System check then shows *"no kernel image is available for execution on the
device"* and runs PyTorch engines on the CPU.

- **Installer (Option A):** handled automatically during runtime setup.
- **Source (Option B):** `bun run setup:api` (also run by `bun run dev`) detects
  such a card with `nvidia-smi` and installs the **CUDA 12.6** PyTorch build on
  top of the locked one. You will see
  `[setup] PyTorch: cuda (CUDA 12.6 build for an older NVIDIA GPU)`.
- Check it worked:

  ```powershell
  .venv\Scripts\python.exe -c "import torch; print(torch.__version__, torch.cuda.is_available(), torch.cuda.get_arch_list())"
  ```

  Expected: `2.10.0+cu126 True [..., 'sm_61', ...]`.
- To keep the default build on purpose, set `OMNIVOICE_TORCH_VARIANT=cuda`; to
  force the CPU, set `OMNIVOICE_TORCH_VARIANT=cpu`.
- Engines that run on Vulkan (OmniVoice GGUF, CosyVoice GGUF, audio.cpp) can also
  use these cards.
- A 6 GB card runs most voice engines; the largest models may still fall back to
  the CPU.

---

## Make a story, step by step

1. **Connect an AI (once).** Settings → **LLM providers**: add an API key (for
   example Anthropic Claude) and make it active. Settings → **LLM Skills**: check
   that **Story writer** is on. Import, casting by hand, voices and music all work
   without an AI.
2. **Install a voice engine.** Models: **Supertonic-3** (7 preset voices that speak
   English and French) and/or **OmniVoice** (voice cloning and voice design, many
   languages, including French).
3. **Get a story.**
   - **Stories → Write with AI**: idea, language, length (1–15 minutes), listener
     age, optional tone.
   - **Stories → Import**: select one or more `.md`/`.txt` files. Several files
     become separate projects (open them from **Projects**). Try `samples/stories/`.
   - Prose with quotes? Click **Cast with AI** to tag who says each line.
4. **Cast the voices.** Click **Auto-cast**, then choose a voice for each character:
   - a **preset** voice;
   - a **designed** voice: **Voice design** → Age: *child*, Pitch: *high*, a style;
   - a **cloned** voice: **Voice cloning** with 10–20 seconds of natural, clean
     speech recorded in a quiet room (only with the speaker's or a parent's
     permission). Children's voices are hard for cloning models: compare a clone
     with a designed child voice and keep the better one.
   For French stories, choose an engine that speaks French (Supertonic-3 or OmniVoice).
5. **Add music.** Side panel → **Music → Add music** (mp3, wav, m4a, ogg or flac,
   up to 50 MB):

   | Setting | Default | Effect |
   |---|---|---|
   | Volume | −18 dB | level of the music under the voice |
   | Lower the music under speech | on | music dips while someone speaks |
   | Intro | 4 s | music alone before the story, fading in |
   | Outro | 5 s | music alone after the story, fading out |

6. **Export.** Choose **MP3** (for a phone) or **M4B** (audiobook players, with
   chapters), then generate. Copy the file to the phone by USB, cloud drive or
   messaging app.

---

## Story format

Stories are plain text, one utterance per line:

```text
# Pip, the Cloud Who Could Not Rain
[Narrator] High above the hills lived a little cloud called Pip.
[Pip] [emotion:sad] I try and try, but nothing comes out.
[pause]
[Thunder] Don't worry, Pip. Every cloud has its own gift.
# The Dry Garden
[Narrator] One hot afternoon, Pip floated over a little garden.
```

| Element | Meaning |
|---|---|
| `# Title` | starts a chapter (M4B chapter marker) |
| `[Name] text` | `Name` says `text`; `[Narrator]` for narration |
| `[pause]` | a pause (alone on its line, or inside a line) |
| `[emotion:sad]` | delivery direction for engines that support emotion |

Also cast automatically: `NAME: line` scripts, English prose with quotes
(`"Run!" shouted Milo.`) and French dialogue (`« Bonjour », dit Léa.`,
`— Où vas-tu ? demanda Tom.`).

---

## Prompts for ChatGPT and Suno

[`samples/stories/PROMPTS.md`](samples/stories/PROMPTS.md) holds two copy-paste
prompts:

- **ChatGPT**: writes several stories at once (boy 11 / girl 8, English or French,
  length, themes) as Markdown files in the format above, plus a casting table
  with a suggested voice for each character and a Suno prompt for each story.
- **Suno**: instrumental background music that leaves room for a speaking voice
  (soft, steady, no vocals), with ready-made prompts for the six sample stories.

---

## Troubleshooting

| Symptom | What to do |
|---|---|
| `spawnSync bun ENOENT` on `bun run dev` | Fixed in this fork; update with `git pull`. Or install bun with the official installer. |
| Window stays dark for a long time on first start | Normal on a hard disk: the backend is loading. Wait a few minutes. |
| "Something went wrong, try again" | Fixed in this fork (the window no longer reloads a slow page). Update, run `bun run build`, then `bun run start`. If it still appears, click **Try again** once the backend has started. |
| System check: *no kernel image is available* (older NVIDIA GPU) | Close the app, run `bun run setup:api` in a new terminal, start again. See [Older NVIDIA GPUs](#older-nvidia-gpus-gtx-9001000). |
| Drive C: full | See [Keep downloads off drive C:](#keep-downloads-off-drive-c). |
| Models download to `C:\…\AppData\Local\OmniVoice` | The terminal was opened before the environment variables were set. Open a new one. |
| **Write with AI** says no AI is set up | Settings → LLM providers (add a key, make it active) and Settings → LLM Skills (Story writer on). |
| A French story reads everything with the narrator's voice | Use `[Name] line` format (see the ChatGPT prompt) or click **Cast with AI**. |
| Logs | Settings → Logs, or `%APPDATA%\OmniVoice\omnivoice.log` (or `OMNIVOICE_DATA_DIR`). |

More: [upstream troubleshooting](docs/install/troubleshooting.md).

---

## Platforms

Same as upstream: Windows x64, macOS on Apple Silicon and Linux, with CUDA, Apple
MPS, ROCm or CPU detected automatically. Install guides:
[Windows](docs/install/windows.md) · [macOS](docs/install/macos.md) ·
[Linux](docs/install/linux.md) · [Docker](docs/install/docker.md).
This fork is tested on Windows 10 (i7-6700, 8 GB RAM, GTX 1060 6 GB, hard disk).

---

## Limits

- **Write with AI** makes stories of up to 15 minutes in one request.
- With music, the highlighted text in the built-in player ignores the intro offset.
- Children's voices are the hardest case for voice cloning.
- The fork's Windows installer is unsigned and does not update itself.

---

## For developers

- **Branch and remotes:** work on `feat/story-studio`. Remote `fork` is
  `github.com/bunyu/VoiceStudio`; `origin` is upstream `debpalash/VoiceStudio`.
  Never push to `origin`.
- **Start here:** [`HANDOFF.md`](HANDOFF.md) (current state, machine notes, next
  steps), then the
  [design](docs/superpowers/specs/2026-11-28-story-studio-design.md) and
  [plan](docs/superpowers/plans/2026-11-28-story-studio.md). Agent rules for the
  fork are at the top of [`CLAUDE.md`](CLAUDE.md) and [`AGENTS.md`](AGENTS.md).
- **Main code**

  | Area | Files |
  |---|---|
  | Story writer, Cast with AI | `backend/services/story_writer.py`, `backend/api/routers/stories.py` (`/stories/write`, `/stories/cast`), skill `story_writer` in `backend/services/llm_skills.py` |
  | Music bed | `MusicBed`, `pad_chapters` in `backend/services/longform_render.py`; `/stories/music` and `music_*` fields in `backend/api/routers/audiobook.py` |
  | Stories UI | `electron/src/renderer/src/features/longform/` (`story-ai-tools.tsx`, `music-settings.tsx`, `story-batch-import.ts`, `book-options.ts`) |
  | Import and casting | `electron/src/shared/utils/importStory.js` (`cleanMarkdown`), `parseScript.js` (French dialogue) |
  | Slow-window fix | `electron/src/main/blank-window-guard.ts` |
  | Older-GPU setup | `scripts/setup-api.mjs`, `legacyCudaOverlayArgs` in `electron/scripts/torch-variant.mjs` |
  | Windows installer | `.github/workflows/fork-windows-installer.yml` (`VOICESTUDIO_NO_UPDATES=1`) |

- **Tests**

  ```powershell
  uv run --no-sync pytest tests/test_story_writer.py tests/test_story_music.py tests/test_llm_skills.py -q
  node --test tests/frontend/setupApi.test.mjs
  cd electron
  bunx vp test --run --pool=threads src/renderer/src/features/longform/ src/main/blank-window-guard.test.ts
  bunx vp test --run --config vite.shared.config.ts --pool=threads src/shared/utils/
  bun run typecheck
  ```

  Always use `uv run --no-sync`: a plain `uv run` re-syncs the environment to
  the lock file and replaces the CUDA 12.6 PyTorch of older GPUs with the default
  build. On a slow disk use `--pool=threads` (the default worker pool can time
  out). README and docs changes need no test run (owner rule).
  Locale strings must exist in all 22 files under
  `electron/src/renderer/src/i18n/locales/`; `docs/superpowers/tools/add_locale_keys.py`
  adds them.

Everything else (dubbing, dictation, local API, model manager) works as in
upstream VoiceStudio; see [all guides](docs/README.md).

---

## License & responsible use

Built on [VoiceStudio](https://github.com/debpalash/VoiceStudio) by its
maintainers and contributors (upstream community:
[Discord](https://discord.gg/bzQavDfVV9)). Voices and models come from their own
authors; see [model credits](docs/model-credits.md). Licensed under the
[GNU AGPL-3.0](LICENSE), like upstream.

Only clone a voice you have permission to use; for a child's voice, that means a
parent's permission. Music you generate with Suno or other services follows their
terms (Suno's free plan is for personal, non-commercial use).
