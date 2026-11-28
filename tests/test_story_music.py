"""Story music bed: upload, path confinement, mux argv and a real ffmpeg mix.

Handlers are called directly (no TestClient(app)) so torch never imports.
"""
from __future__ import annotations

import asyncio
import io
import os
import re
import subprocess

import pytest
from fastapi import HTTPException, UploadFile

from services.longform_render import MusicBed, build_render_cmd, pad_chapters


def _upload(name: str, data: bytes) -> UploadFile:
    return UploadFile(io.BytesIO(data), filename=name)


def _base(**kw):
    return build_render_cmd("ffmpeg", "list.txt", "meta.txt", "out.mp3", fmt="mp3", **kw)


def test_no_music_keeps_the_existing_argv():
    assert _base(music=None) == _base()
    assert "-filter_complex" not in _base()


def test_music_argv_loops_ducks_delays_and_fades():
    bed = MusicBed(path="bed.mp3", total_s=60.0)
    cmd = _base(music=bed)
    i = cmd.index("bed.mp3")
    loop = cmd.index("-stream_loop")
    assert cmd[loop + 1] == "-1" and 0 < i - loop <= 5  # an input option of the music
    assert cmd[i - 1] == "-i"
    graph = cmd[cmd.index("-filter_complex") + 1]
    assert "sidechaincompress" in graph
    assert "adelay=4000|4000" in graph
    assert "volume=-18.0dB" in graph
    # music runs for intro + speech + outro, then fades out over the outro
    assert "atrim=0:69.000" in graph
    assert "afade=t=out:st=64.000:d=5.000" in graph
    assert cmd[cmd.index("-map") + 1] == "[out]"
    assert "-af" not in cmd


def test_music_without_ducking_or_intro():
    cmd = _base(music=MusicBed(path="bed.mp3", total_s=10.0, duck=False, intro_s=0, outro_s=0))
    graph = cmd[cmd.index("-filter_complex") + 1]
    assert "sidechaincompress" not in graph
    assert "adelay" not in graph
    assert "afade=t=out" not in graph


def test_music_folds_loudness_into_the_graph():
    cmd = _base(music=MusicBed(path="bed.mp3", total_s=10.0), loudness="podcast")
    graph = cmd[cmd.index("-filter_complex") + 1]
    assert "loudnorm" in graph
    assert "-af" not in cmd


def test_music_bed_clamps_values():
    bed = MusicBed.clamped(path="b.mp3", total_s=5, gain_db=12, intro_s=99, outro_s=-3)
    assert (bed.gain_db, bed.intro_s, bed.outro_s) == (0.0, 30.0, 0.0)
    assert MusicBed.clamped(path="b.mp3", total_s=5, gain_db=-90).gain_db == -40.0


def test_pad_chapters_moves_markers_by_intro_and_outro():
    assert pad_chapters([("One", 10_000), ("Two", 5_000)], 4.0, 5.0) == [
        ("One", 14_000), ("Two", 10_000)]
    assert pad_chapters([("Only", 1_000)], 1.5, 0) == [("Only", 2_500)]
    assert pad_chapters([], 4, 5) == []


def test_music_upload_saves_and_confines(tmp_path, monkeypatch):
    import core.config as cfg
    from api.routers import audiobook as ab

    monkeypatch.setattr(cfg, "OUTPUTS_DIR", str(tmp_path))
    res = asyncio.run(ab.stories_music(_upload("Calm Song.MP3", b"ID3" + b"x" * 64)))
    assert os.path.dirname(res["path"]) == os.path.join(str(tmp_path), "story_music")
    assert ab._safe_music_path(res["path"]) == os.path.realpath(res["path"])
    assert ab._safe_music_path(os.path.join(str(tmp_path), "elsewhere.mp3")) is None
    assert ab._safe_music_path("../../etc/passwd") is None
    assert ab._safe_music_path(None) is None


@pytest.mark.parametrize("name,size", [("evil.exe", 10), ("song.mp3", 0),
                                       ("song.mp3", 50 * 1024 * 1024 + 1)])
def test_music_upload_rejects(tmp_path, monkeypatch, name, size):
    import core.config as cfg
    from api.routers import audiobook as ab

    monkeypatch.setattr(cfg, "OUTPUTS_DIR", str(tmp_path))
    with pytest.raises(HTTPException) as exc:
        asyncio.run(ab.stories_music(_upload(name, b"0" * size)))
    assert exc.value.status_code == 400


def _ffmpeg():
    from services.ffmpeg_utils import find_ffmpeg
    return find_ffmpeg()


_FFMPEG = _ffmpeg()


def _duration(path: str) -> float:
    """Decoded length, read from ffmpeg's own progress line (no ffprobe needed)."""
    out = subprocess.run([_FFMPEG, "-hide_banner", "-i", path, "-f", "null", "-"],
                         capture_output=True, text=True, check=True)
    h, m, sec = re.findall(r"time=(\d+):(\d+):([\d.]+)", out.stderr)[-1]
    return int(h) * 3600 + int(m) * 60 + float(sec)


@pytest.mark.skipif(not _FFMPEG, reason="ffmpeg not installed")
def test_real_mix_loops_short_music_to_speech_plus_intro_and_outro(tmp_path):
    speech = tmp_path / "speech.wav"
    music = tmp_path / "music.wav"
    subprocess.run([_FFMPEG, "-y", "-loglevel", "error", "-f", "lavfi", "-i",
                    "sine=frequency=440:duration=3", str(speech)], check=True)
    subprocess.run([_FFMPEG, "-y", "-loglevel", "error", "-f", "lavfi", "-i",
                    "sine=frequency=220:duration=1", str(music)], check=True)
    concat = tmp_path / "list.txt"
    concat.write_text(f"file '{speech.as_posix()}'\n", encoding="utf-8")
    meta = tmp_path / "meta.txt"
    meta.write_text(";FFMETADATA1\n", encoding="utf-8")
    out = tmp_path / "out.mp3"
    cmd = build_render_cmd(_FFMPEG, str(concat), str(meta), str(out), fmt="mp3",
                           music=MusicBed(path=str(music), total_s=3.0, intro_s=1.0, outro_s=1.0))
    subprocess.run(cmd, check=True)
    assert _duration(str(out)) == pytest.approx(5.0, abs=0.15)


@pytest.mark.skipif(not _FFMPEG, reason="ffmpeg not installed")
def test_story_render_with_music_pads_the_output_and_survives_resume(tmp_path, monkeypatch):
    """Real renderer + stub synth: the music bed lengthens the file by intro +
    outro, is recorded in the resume manifest, and a missing file renders without music."""
    import test_longform_e2e as e2e
    from api.routers import audiobook as ab
    from services import longform_resume

    out = tmp_path / "outputs"
    (out / "story_music").mkdir(parents=True)
    music = out / "story_music" / "0123456789ab.wav"
    subprocess.run([_FFMPEG, "-y", "-loglevel", "error", "-f", "lavfi", "-i",
                    "sine=frequency=220:duration=1", str(music)], check=True)
    seen = {}
    real_write = longform_resume.write_manifest
    monkeypatch.setattr(longform_resume, "write_manifest",
                        lambda m: (seen.setdefault("params", m["params"]), real_write(m))[1])
    events = e2e._collect_events(
        e2e._plan(("One", "Hello world."), ("Two", "Second.")), monkeypatch, out, fmt="mp3",
        music={"path": str(music), "gain_db": -18, "duck": True, "intro_s": 1, "outro_s": 1},
        job_type="story")
    done = events[-1]
    assert done["type"] == "done"
    speech_s = sum(e["duration_ms"] for e in events if e["type"] == "chapter") / 1000
    assert done["duration_s"] == pytest.approx(speech_s + 2, abs=0.01)
    assert _duration(str(out / done["output"])) == pytest.approx(speech_s + 2, abs=0.2)
    assert seen["params"]["music"]["intro_s"] == 1

    music.unlink()
    events = e2e._collect_events(
        e2e._plan(("One", "Hello world.")), monkeypatch, out, fmt="mp3",
        music={"path": str(music)}, job_type="story")
    assert events[-1]["type"] == "done"
    assert ab._safe_music_path(str(music)) is None
