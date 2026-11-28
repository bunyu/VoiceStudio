"""Story writer and "Cast with AI" for the Stories workspace.

Both emit the tagged script the Stories editor already auto-casts
(``electron/src/shared/utils/parseScript.js``): one ``[Name] text`` line per
utterance, ``# Title`` chapter headings, inline ``[pause]`` / ``[emotion:…]``.

* :func:`write_story` turns an idea into a new story (JSON reply, validated,
  one retry with the problems listed).
* :func:`cast_story` tags an existing story chunk by chunk and keeps a chunk
  only when every word survives (:func:`words_unchanged`); a rewritten chunk
  falls back to Narrator lines with the original words.

The LLM comes from the ``story_writer`` skill (Settings → LLM Skills), so it
follows the active provider or a per-skill override. Text is sent only when the
user clicks Write or Cast.
"""
from __future__ import annotations

import json
import logging
import re
from typing import Literal, Optional

from pydantic import BaseModel, Field

logger = logging.getLogger("omnivoice.story_writer")

SKILL_ID = "story_writer"
WORDS_PER_MINUTE = 140
#: Cast with AI sends at most this many characters per request.
CAST_CHUNK_CHARS = 6000
#: A whole story can take a while to write.
_WRITE_TIMEOUT_S = 180.0
_CAST_TIMEOUT_S = 120.0

_LANGUAGE_NAMES = {"en": "English", "fr": "French"}

# Inline markers that look like `[x]` but are not speakers (mirrors
# _RESERVED_MARKERS in parseScript.js).
_RESERVED = {"pause", "voice", "fast", "slow", "spell", "laughter", "sigh", "breath",
             "whisper", "emphasis", "em", "break", "emotion"}
_TAG_LINE = re.compile(r"^\[([^\]\[:\n]+)\][ \t]*(.*)$")
_HEADING = re.compile(r"^#[ \t]+\S")
_ANY_TAG = re.compile(r"\[[^\]\[\n]*\]")
_WORD = re.compile(r"[\w'’]+")
_FENCE = re.compile(r"^```[a-zA-Z]*[ \t]*\n|\n?```[ \t]*$")
_CHAPTER_SPLIT = re.compile(r"^(#[ \t]+\S.*)$", re.MULTILINE)


class StoryRequest(BaseModel):
    idea: str = Field(min_length=1, max_length=2000)
    language: Literal["en", "fr"]
    minutes: int = Field(5, ge=1, le=15)
    listener_age: int = Field(6, ge=2, le=16)
    tone: str = Field("", max_length=200)


class CastRequest(BaseModel):
    text: str = Field(min_length=1, max_length=400_000)
    language: Literal["en", "fr"] = "en"


class StoryCharacter(BaseModel):
    name: str
    description: str = ""
    suggested_voice: str = ""


class StoryResult(BaseModel):
    title: str
    script: str
    characters: list[StoryCharacter]


class StoryWriteError(RuntimeError):
    """The LLM did not produce a usable story after the retry."""


def story_llm():
    """The LLM backend for the story_writer skill (OffBackend when unavailable)."""
    from services import llm_skills
    return llm_skills.skill_backend(SKILL_ID)


def is_off(llm) -> bool:
    return getattr(llm, "id", None) == "off"


# ── Validation ──────────────────────────────────────────────────────────────

def _speaker(name: str) -> Optional[str]:
    """The speaker in a `[name]` tag, or None for an inline marker."""
    first = name.strip().lstrip("/").split()[0].lower() if name.strip() else ""
    return None if not first or first in _RESERVED else name.strip()


def validate_tagged_script(script: str, names: Optional[set[str]]) -> list[str]:
    """Problems with a tagged script; empty when Stories can cast it as is.

    Every non-blank line must be a ``# Title`` heading or start with a
    ``[Name]`` tag. With ``names`` given, each Name must be one of them or
    ``Narrator`` (case-insensitive); ``None`` accepts any name.
    """
    lines = [ln.strip() for ln in (script or "").replace("\r\n", "\n").split("\n")]
    lines = [ln for ln in lines if ln]
    if not lines:
        return ["the script is empty"]
    allowed = None if names is None else {n.casefold() for n in names} | {"narrator"}
    errors: list[str] = []
    spoken = False
    for n, line in enumerate(lines, 1):
        if _HEADING.match(line):
            continue
        m = _TAG_LINE.match(line)
        speaker = _speaker(m.group(1)) if m else None
        if speaker is None and not _ANY_TAG.sub("", line).strip():
            continue  # a marker-only line ("[pause]") belongs to the line before
        if speaker is None:
            errors.append(f"line {n} does not start with a [Name] tag: {line[:60]!r}")
            continue
        if allowed is not None and speaker.casefold() not in allowed:
            errors.append(f"line {n} uses [{speaker}], who is not in the characters list")
        if m.group(2).strip():
            spoken = True
    if not spoken and not errors:
        errors.append("the script has no spoken lines")
    return errors


def words_unchanged(original: str, tagged: str) -> bool:
    """True when ``tagged`` has exactly the words of ``original`` in order,
    ignoring ``[…]`` tags, punctuation, case and spacing."""
    def words(text: str) -> list[str]:
        return _WORD.findall(_ANY_TAG.sub(" ", text or "").casefold())
    return words(original) == words(tagged)


def _strip_fences(reply: str) -> str:
    return _FENCE.sub("", (reply or "").strip()).strip()


# ── Writing ─────────────────────────────────────────────────────────────────

_WRITE_SYSTEM = """You write children's stories that will be read aloud by text-to-speech, one voice per character.

Reply with JSON only, no other text:
{"title": "...", "characters": [{"name": "...", "description": "...", "suggested_voice": "..."}], "script": "..."}

Rules for "script":
- Start each chapter with a line "# Chapter title" (one chapter is fine for a short story).
- Every other line starts with a speaker tag: "[Narrator] ..." for narration, "[Name] ..." for a character's spoken words.
- Use only names from "characters" (plus Narrator). Do not list Narrator in "characters".
- Short sentences, vivid and gentle, suited to the listener's age. No emojis, no Markdown besides chapter headings.
- You may add [pause] between moments and [emotion:happy] (or sad, scared, excited, whispering...) before a line.
"suggested_voice" describes the voice to cast, e.g. "child girl", "old man", "deep monster voice"."""


def _write_prompt(req: StoryRequest) -> str:
    words = req.minutes * WORDS_PER_MINUTE
    tone = f"\nTone: {req.tone.strip()}" if req.tone.strip() else ""
    return (f"Story idea: {req.idea.strip()}\n"
            f"Language: write the whole story in {_LANGUAGE_NAMES[req.language]}.\n"
            f"Listener age: {req.listener_age} years old.\n"
            f"Length: about {words} words (about {req.minutes} minutes read aloud).{tone}")


def _parse_story(reply: str) -> tuple[Optional[StoryResult], list[str]]:
    raw = _strip_fences(reply)
    start, end = raw.find("{"), raw.rfind("}")
    if start < 0 or end <= start:
        return None, ["the reply was not JSON"]
    try:
        data = json.loads(raw[start:end + 1])
        result = StoryResult(
            title=str(data.get("title") or "").strip() or "Story",
            script=str(data.get("script") or "").strip(),
            characters=[StoryCharacter(**c) for c in (data.get("characters") or [])
                        if isinstance(c, dict) and str(c.get("name") or "").strip()],
        )
    except (ValueError, TypeError) as exc:
        return None, [f"the reply was not valid story JSON ({exc.__class__.__name__})"]
    errors = validate_tagged_script(result.script, {c.name for c in result.characters})
    return (None, errors) if errors else (result, [])


def write_story(req: StoryRequest, llm) -> StoryResult:
    """Write a story for ``req``; one retry that lists what was wrong."""
    user = _write_prompt(req)
    errors: list[str] = []
    for attempt in range(2):
        prompt = user if not errors else (
            user + "\n\nYour previous reply had these problems:\n- "
            + "\n- ".join(errors[:10]) + "\nReply again with the corrected JSON only.")
        try:
            reply = llm.chat(system=_WRITE_SYSTEM, user=prompt, timeout=_WRITE_TIMEOUT_S)
        except Exception as exc:  # noqa: BLE001 — provider errors become one message
            logger.warning("story writer call failed: %s", exc.__class__.__name__)
            errors = [f"the AI provider failed ({exc.__class__.__name__})"]
            continue
        result, errors = _parse_story(reply)
        if result is not None:
            return result
        logger.info("story writer attempt %d unusable: %s", attempt + 1, errors[:3])
    raise StoryWriteError("; ".join(errors[:3]) or "the AI did not return a story")


# ── Cast with AI ────────────────────────────────────────────────────────────

_CAST_SYSTEM = """You prepare a story to be read aloud with one voice per character.
Rewrite the text as lines that each start with a speaker tag: "[Narrator] ..." for narration and "[Name] ..." for words a character says aloud.
Split a paragraph wherever the speaker changes. Name characters as the story does.
Do NOT add, remove, reorder or change any word. Keep the punctuation. Reply with the tagged lines only."""


def _chunks(body: str, limit: int = CAST_CHUNK_CHARS) -> list[str]:
    """Paragraph-aligned pieces of at most ``limit`` chars (a longer single
    paragraph stays whole)."""
    paras = [p.strip() for p in re.split(r"\n[ \t]*\n", body) if p.strip()]
    out: list[str] = []
    cur = ""
    for para in paras:
        if cur and len(cur) + 2 + len(para) > limit:
            out.append(cur)
            cur = para
        else:
            cur = f"{cur}\n\n{para}" if cur else para
    if cur:
        out.append(cur)
    return out


def _narrated(chunk: str) -> str:
    return "\n".join(f"[Narrator] {' '.join(p.split())}"
                     for p in re.split(r"\n[ \t]*\n", chunk) if p.strip())


def cast_story(text: str, language: str, llm) -> tuple[str, int]:
    """Tag an existing story; returns ``(script, rejected_chunks)``.

    Chapter headings are kept as they are. A chunk the AI changed (or a failed
    call) is kept word for word as Narrator lines and counted as rejected.
    """
    parts = _CHAPTER_SPLIT.split((text or "").replace("\r\n", "\n"))
    # split() with a capture group alternates [body, heading, body, heading, body…]
    sections: list[tuple[Optional[str], str]] = []
    if parts[0].strip():
        sections.append((None, parts[0]))
    for i in range(1, len(parts), 2):
        sections.append((parts[i].strip(), parts[i + 1] if i + 1 < len(parts) else ""))
    lang = _LANGUAGE_NAMES.get(language, "English")
    rejected = 0
    blocks: list[str] = []
    for heading, body in sections:
        lines = [heading] if heading else []
        for chunk in _chunks(body):
            tagged = None
            try:
                # The user turn is the story text alone, so the guard compares like with like.
                reply = _strip_fences(llm.chat(system=f"{_CAST_SYSTEM}\nThe story is in {lang}.",
                                               user=chunk, timeout=_CAST_TIMEOUT_S))
                if not validate_tagged_script(reply, None) and words_unchanged(chunk, reply):
                    tagged = "\n".join(ln.strip() for ln in reply.split("\n") if ln.strip())
            except Exception as exc:  # noqa: BLE001 — keep the original words
                logger.warning("cast with AI call failed: %s", exc.__class__.__name__)
            if tagged is None:
                rejected += 1
                tagged = _narrated(chunk)
            lines.append(tagged)
        if lines:
            blocks.append("\n".join(lines))
    return "\n\n".join(blocks), rejected
