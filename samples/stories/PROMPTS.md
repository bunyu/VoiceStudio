# Prompts for new stories and music

Two copy-paste prompts: one for ChatGPT (or any chat AI) that writes stories in
the format the Stories workspace imports and casts automatically, and one for
Suno that makes matching background music.

## 1. Stories: prompt for ChatGPT

Copy the whole block, then edit the **SETTINGS** at the top.

````text
You are a children's author writing stories that will be read aloud by a text-to-speech app, with a different voice for each character.

SETTINGS (edit these)
- Listener: a boy, 11 years old            ← or: a girl, 8 years old
- Language: English                        ← or: French (write everything in French)
- Number of stories: 3
- Length of each story: about 5 minutes read aloud (≈ 700 words in English, ≈ 650 words in French)
- Themes I like: space, robots, mysteries, friendship   ← change freely
- Tone: adventurous and funny, gentle ending suitable for bedtime

AGE GUIDELINES
- For an 8-year-old: simple sentences, warm and safe, a small problem solved with kindness or cleverness, gentle humour, one clear lesson shown, not preached. No real danger, no scary villains.
- For an 11-year-old: real stakes, mystery or adventure, clever kids who solve the problem themselves, smart humour, some suspense, but no violence, no romance, no death.
- Original characters and worlds only: no famous characters, brands or existing stories.

OUTPUT FORMAT (follow exactly, the app parses it)
1. Each story is ONE separate Markdown file. If you can create downloadable files, give me one .md file per story. Otherwise put each story in its own ```markdown code block, with the filename (lowercase-with-dashes.md) on the line above the block.
2. The first line of each file is the story title as a chapter heading: # Title
3. Split the story into 2 to 4 chapters. Each chapter starts with its own line: # Chapter title
4. EVERY other line starts with a speaker tag in square brackets:
   [Narrator] for narration
   [Name] for words a character says out loud, e.g. [Léa] or [Grandpa]
   One utterance per line. When the speaker changes, start a new line.
5. Speaker names: one word if possible, spelled EXACTLY the same every time, at most 5 characters per story plus the Narrator. Do not use "Narrator" for a character.
6. Do not put quotation marks or "he said" inside dialogue lines. The tag already says who speaks. Write the speech-verb part as a separate [Narrator] line only when it adds something ("[Narrator] Tom whispered, looking at the door.").
7. Optional delivery tags, right after the speaker tag: [emotion:happy] [emotion:sad] [emotion:scared] [emotion:excited] [emotion:whispering] [emotion:angry] [emotion:surprised] [emotion:sleepy]. Use them at most once every 4 or 5 lines.
8. Use a line containing only [pause] for a dramatic beat or a scene change (2 to 4 per story).
9. Write for the ear: write numbers, times and symbols as words ("three o'clock", "fifty metres"), avoid abbreviations, avoid very long sentences (keep each line under 40 words), and avoid sound effects written as text like *BANG*. Put sounds in narration instead ("[Narrator] Something banged against the door.").
10. No other Markdown: no bold, italics, lists, emojis, tables, notes or explanations inside the files.

Example of the exact format:
# The Lighthouse Signal
[Narrator] Every summer, Noah stayed at his grandfather's cabin by the lake.
[Noah] [emotion:excited] Grandpa! The old radio just made a sound!
[Grandpa] At this hour? Let me hear it.
[pause]
# The Island
[Narrator] At sunrise, they pushed the little boat into the water.

AFTER the files (outside them), give me:
A) A casting table with one row per character: name | who they are | suggested voice (gender, age, pitch, style, e.g. "girl, 8, high pitch, cheerful").
B) For each story, one music prompt for Suno (instrumental background music), using this template:
   Style: "instrumental, [genre], [2-3 instruments], [mood], soft and steady dynamics, slow tempo [60-90] BPM, no vocals, background music for children's audiobook narration"
   Exclude: "vocals, choir, singing, heavy drums, bass drop, distorted guitar"
   Title: [story title] (theme)
````

**Tips**

- Ask for at most 3 stories per message; long answers get cut off. Say
  "continue" if one stops halfway.
- Save each story as its own `.md` file, then in Stories click **Import** and
  select them all at once: each becomes its own project.
- A story that comes back as prose with quotes still works: **Auto-cast**
  recognises English quotes and French dialogue, or use **Cast with AI**.
- The casting table maps to VoiceStudio voices: a preset voice, **Voice design**
  (gender, age, pitch, style) or a cloned voice.

## 2. Background music: prompt for Suno

Use **Custom** mode, switch **Instrumental** on, and leave Lyrics empty. The
app plays one music file under the whole story, loops it if it is shorter, and
lowers it when someone speaks. So you want calm, steady music with no singing,
leaving room for the voice.

**Template**

```text
Style of Music:
instrumental, [genre], [lead instrument] and [second instrument], [mood] mood, soft and steady dynamics, slow tempo [70] BPM, sparse arrangement, warm low pads and high bells leaving room for a speaking voice, no sudden changes, seamless loop, gentle ending, background music for a children's audiobook

Exclude Styles:
vocals, choir, singing, humming, rap, heavy drums, drum solo, bass drop, EDM build-up, distorted guitar, loud brass

Title:
[Story title] (theme)
```

**Ready-made prompts for the sample stories** (Exclude Styles as above)

| Story | Style of Music |
|---|---|
| The Signal from Crater Lake (boy, 11, mystery) | instrumental, cinematic ambient mystery, soft synth pads and plucked electric piano, curious and slightly suspenseful mood, steady and quiet dynamics, slow tempo 75 BPM, light ticking percussion, no vocals, background music for a children's adventure audiobook |
| The Robot Who Forgot the Rules (boy, 11, funny sci-fi) | instrumental, playful chiptune and lo-fi, soft 8-bit arpeggios and warm bass, curious and funny mood, gentle steady dynamics, 90 BPM, light brushed beat, no vocals, background music for a children's science audiobook |
| Le gardien de la forêt noire (boy, 11, enchanted forest) | instrumental, folk fantasy ambient, fingerpicked acoustic guitar and soft flute, mysterious then warm mood, quiet steady dynamics, slow tempo 70 BPM, forest atmosphere, no vocals, background music for a children's fairy tale |
| Pip, the Cloud Who Could Not Rain (girl, 8, gentle) | instrumental, gentle lullaby pop, celesta and soft ukulele, light pizzicato strings, sunny and tender mood, soft dynamics, slow tempo 80 BPM, no vocals, background music for a bedtime story for young children |
| Lila et le renard des neiges (girl, 8, winter) | instrumental, winter fairy tale, music box and soft piano, sleigh bells very quiet, cozy and magical snowy mood, soft steady dynamics, slow tempo 72 BPM, no vocals, background music for a children's bedtime story |
| La licorne qui avait peur du noir (girl, 8, night) | instrumental, dreamy night lullaby, harp and glockenspiel over warm string pads, calm reassuring starry-night mood, very soft dynamics, slow tempo 65 BPM, no vocals, background music for a bedtime story |

**Tips**

- Generate 2 or 3 versions and keep the calmest: no big build-up, no sudden
  loud part.
- If "ooh" vocals still appear, add `wordless vocals, vocal chops` to Exclude
  Styles and keep Instrumental on.
- For one sound across a series, reuse the same prompt and change only the mood
  words.
- In VoiceStudio: **Music → Add music**. Keep the volume around −18 dB with
  "Lower the music under speech" on. Use about −14 dB for very soft lullabies,
  −22 dB for busy tracks.
- Suno's free plan allows personal, non-commercial use only. Check its terms
  before publishing.
