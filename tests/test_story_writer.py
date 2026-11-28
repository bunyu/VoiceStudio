"""Story writer + Cast with AI: prompt, JSON parsing, script validation, retry,
and the words-unchanged guard. A fake LLM backend replays canned replies."""
from __future__ import annotations

import asyncio
import json
import os

import pytest
from fastapi import HTTPException

from services import story_writer as sw


class FakeLLM:
    id = "fake"

    def __init__(self, *replies):
        self.replies = list(replies)
        self.calls: list[dict] = []

    def chat(self, *, system, user, timeout=None, temperature=None, reasoning_effort=None):
        self.calls.append({"system": system, "user": user})
        reply = self.replies.pop(0)
        if isinstance(reply, Exception):
            raise reply
        return reply(user) if callable(reply) else reply


def _story(script, characters=None, title="The Brave Dragon"):
    return json.dumps({
        "title": title,
        "characters": characters if characters is not None else [
            {"name": "Léa", "description": "a girl of 7", "suggested_voice": "child girl"}],
        "script": script,
    })


GOOD = "# The Brave Dragon\n[Narrator] Once upon a time...\n[Léa] Hello! [pause]\n"


def _req(**kw):
    return sw.StoryRequest(**{"idea": "a dragon afraid of the dark", "language": "en", **kw})


# ── validate_tagged_script ──────────────────────────────────────────────────

def test_valid_script_has_no_errors():
    assert sw.validate_tagged_script(GOOD, {"Léa"}) == []


def test_untagged_and_unknown_lines_are_errors():
    errors = sw.validate_tagged_script("[Narrator] ok\nloose line\n[Bob] hi", {"Léa"})
    assert len(errors) == 2
    assert any("Bob" in e for e in errors)


def test_inline_markers_are_not_speakers():
    assert sw.validate_tagged_script("[Narrator] Wait [pause 500ms] [emotion:sad] now", set()) == []


def test_a_marker_only_line_is_allowed():
    assert sw.validate_tagged_script("[Narrator] One.\n[pause]\n[Narrator] Two.", set()) == []
    assert sw.validate_tagged_script("[pause]", set()) == ["the script has no spoken lines"]


def test_sample_stories_are_valid_scripts():
    import glob
    paths = glob.glob(os.path.join(os.path.dirname(__file__), "..", "samples", "stories", "*", "*.md"))
    assert len(paths) >= 6
    for path in paths:
        with open(path, encoding="utf-8") as fh:
            assert sw.validate_tagged_script(fh.read(), None) == [], path


def test_empty_script_is_an_error():
    assert sw.validate_tagged_script("  \n", set())


# ── write_story ─────────────────────────────────────────────────────────────

def test_write_story_returns_the_parsed_story():
    llm = FakeLLM(_story(GOOD))
    result = sw.write_story(_req(), llm)
    assert result.title == "The Brave Dragon"
    assert result.script == GOOD.strip()
    assert result.characters[0].suggested_voice == "child girl"
    assert len(llm.calls) == 1


def test_write_story_strips_code_fences():
    llm = FakeLLM("```json\n" + _story(GOOD) + "\n```")
    assert sw.write_story(_req(), llm).title == "The Brave Dragon"


def test_write_story_retries_once_with_the_errors():
    llm = FakeLLM(_story("[Bob] who am I?"), _story(GOOD))
    assert sw.write_story(_req(), llm).script == GOOD.strip()
    assert len(llm.calls) == 2
    assert "Bob" in llm.calls[1]["user"]


def test_write_story_gives_up_after_two_bad_replies():
    llm = FakeLLM("not json", _story("untagged"))
    with pytest.raises(sw.StoryWriteError):
        sw.write_story(_req(), llm)


def test_prompt_carries_length_age_and_language():
    llm = FakeLLM(_story(GOOD))
    sw.write_story(_req(language="fr", minutes=3, listener_age=5, tone="funny"), llm)
    prompt = llm.calls[0]["system"] + llm.calls[0]["user"]
    assert "420" in prompt          # 3 minutes * 140 words
    assert "French" in prompt
    assert "5" in prompt and "funny" in prompt


def test_request_limits():
    with pytest.raises(ValueError):
        sw.StoryRequest(idea="x", language="de")
    with pytest.raises(ValueError):
        sw.StoryRequest(idea="x", language="en", minutes=16)
    with pytest.raises(ValueError):
        sw.StoryRequest(idea="", language="en")


def test_skill_is_registered():
    from services import llm_skills
    assert llm_skills.get_skill("story_writer") is not None


# ── cast_story ──────────────────────────────────────────────────────────────

PROSE = "# One\nThe fox ran. \"Wait!\" said Léa.\n\n# Two\nThey slept."


def test_words_unchanged_ignores_tags_case_and_spacing():
    assert sw.words_unchanged("The fox ran. \"Wait!\" said Léa.",
                              "[Narrator] The fox ran.\n[Léa] \"Wait!\"\n[Narrator] said  léa.")
    assert not sw.words_unchanged("The fox ran away.", "[Narrator] The fox ran.")


def test_cast_story_tags_each_chapter_and_keeps_headings():
    llm = FakeLLM("[Narrator] The fox ran.\n[Léa] \"Wait!\"\n[Narrator] said Léa.",
                  "[Narrator] They slept.")
    script, rejected = sw.cast_story(PROSE, "en", llm)
    assert rejected == 0
    assert len(llm.calls) == 2
    assert script.startswith("# One\n[Narrator] The fox ran.")
    assert "# Two\n[Narrator] They slept." in script


def test_cast_story_keeps_a_chapter_the_ai_rewrote():
    llm = FakeLLM("[Narrator] The fox sprinted.", "[Narrator] They slept.")
    script, rejected = sw.cast_story(PROSE, "en", llm)
    assert rejected == 1
    assert "The fox ran. \"Wait!\" said Léa." in script


def test_cast_story_survives_an_llm_error():
    llm = FakeLLM(RuntimeError("boom"), "[Narrator] They slept.")
    script, rejected = sw.cast_story(PROSE, "en", llm)
    assert rejected == 1 and "They slept." in script


def test_long_chapters_are_cast_in_pieces():
    para = ("word " * 300).strip()
    text = "\n\n".join([para] * 6)  # ~10,800 chars, no headings
    def tag_each(chunk):
        return "\n".join("[Narrator] " + p for p in chunk.split("\n\n"))
    llm = FakeLLM(*[tag_each for _ in range(6)])
    _, rejected = sw.cast_story(text, "en", llm)
    assert rejected == 0 and len(llm.calls) >= 2


# ── endpoints ───────────────────────────────────────────────────────────────

def test_write_endpoint_503_when_no_llm(monkeypatch):
    from api.routers import stories
    from services.llm_backend import OffBackend

    monkeypatch.setattr(sw, "story_llm", lambda: OffBackend())
    with pytest.raises(HTTPException) as exc:
        asyncio.run(stories.stories_write(_req()))
    assert exc.value.status_code == 503
    assert exc.value.detail == "story_writer_unavailable"


def test_write_endpoint_502_when_the_story_is_unusable(monkeypatch):
    from api.routers import stories

    monkeypatch.setattr(sw, "story_llm", lambda: FakeLLM("nope", "still nope"))
    with pytest.raises(HTTPException) as exc:
        asyncio.run(stories.stories_write(_req()))
    assert exc.value.status_code == 502


def test_cast_endpoint(monkeypatch):
    from api.routers import stories

    monkeypatch.setattr(sw, "story_llm", lambda: FakeLLM("[Narrator] Hi there."))
    out = asyncio.run(stories.stories_cast(sw.CastRequest(text="Hi there.", language="en")))
    assert out == {"script": "[Narrator] Hi there.", "rejected_chunks": 0}
