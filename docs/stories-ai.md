# Stories with AI: write, import, cast, add music

The **Stories** workspace turns a story into multi-voice audio, one voice per
character. These additions make it a small story studio for children's stories
in English and French:

- **Write with AI**: type an idea, get a finished story.
- **Import** stories you already wrote with another AI, several Markdown files at once.
- **Cast with AI**: mark who says each line of an existing story, without changing a word.
- **Music** under the narration, quieter whenever someone speaks.

Everything except the two AI buttons runs on your computer. The AI buttons send
only the idea or the story text, and only when you click them.

## 1. Set up an AI provider (once)

1. Settings → **LLM providers**: add an API key (Anthropic Claude, OpenAI,
   Gemini, OpenRouter or any OpenAI-compatible host) and make it active.
2. Settings → **LLM Skills**: check that **Story writer** is on. You can route it
   to a different provider than the rest of the app.

Without a provider, the AI buttons say how to add one. Import, casting by hand,
voices and music all work without one.

## 2. Get a story

**Write with AI**: Stories → **Write with AI**. Enter the idea, the language
(English or French), the length (1–15 minutes), the listener's age and an
optional tone ("funny", "calm for bedtime"). The story appears in the script box
as lines such as:

```text
# The Brave Dragon
[Narrator] Once upon a time...
[Léa] Hello! [pause]
```

**Import**: Stories → **Import**, then select one or more `.md`/`.txt` files.

- One file opens in the editor.
- Several files each become their own saved project (open them from Projects).
- Markdown formatting is removed (bold, links, lists, images, front matter);
  `# ` headings become chapters.
- Dialogue is recognised in `[Name] line`, `NAME: line`, English quotes
  (`"Run!" shouted Milo.`) and French dialogue (`« Bonjour », dit Léa.`,
  `— Où vas-tu ? demanda Tom.`).

Six ready-made stories are in [`samples/stories/`](../samples/stories/README.md)
(an 11-year-old boy and an 8-year-old girl, English and French).

**Cast with AI** (for prose stories where automatic casting misses speakers):
click it with the story in the script box. The AI tags every line with its
speaker. A part where the AI changed any word is kept exactly as you wrote it,
read by the Narrator, and the app tells you how many parts that was.

## 3. Cast the voices

Click **Auto-cast**, then give each character a voice in the cast panel:

- a **preset** voice (Supertonic-3 has 7 voices that speak English and French);
- a **designed** voice (Voice Design → Age: child, Pitch: high, for a child character);
- a **cloned** voice from a recording, including a child's voice. Record 10–20
  seconds of natural speech in a quiet room, with permission.

For French stories, use an engine that speaks French: Supertonic-3 or OmniVoice.

## 4. Add music

In the side panel, **Music → Add music** (mp3, wav, m4a, ogg or flac, up to 50 MB):

| Setting | Default | What it does |
|---|---|---|
| Volume | −18 dB | Level of the music under the voice |
| Lower the music under speech | on | Music dips while someone speaks |
| Intro | 4 s | Music alone before the story, fading in |
| Outro | 5 s | Music alone after the story, fading out |

The music loops if it is shorter than the story. Chapter markers move with the
intro. Changing the music does not re-generate any speech.

## 5. Export

Choose **MP3** for a phone, or **M4B** for an audiobook player with chapters,
then generate. Copy the file to the phone however you like.

## Limits

- Write with AI makes stories of up to 15 minutes in one go.
- With music, the highlighted text in the built-in player does not account for the intro.
