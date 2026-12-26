import json
import subprocess
import sys
from collections.abc import Callable
from pathlib import Path

import numpy as np

from dsp import RATE, Sound, band, fades, high, length, levelled, load, low, mix, norm, pad, room, trim

VOICE_RATE: int = 24000
VOICE_KBPS: int = 48
TARGET: float = -20
Treat = Callable[[Sound, np.random.Generator], Sound]


def shifted(x: Sound, semitones: float, tempo: float = 1) -> Sound:
    ratio: float = 2 ** (semitones / 12)
    command: list[str] = ["ffmpeg", "-v", "error", "-f", "f32le", "-ac", "1", "-ar", str(RATE), "-i", "-", "-af", f"asetrate={round(RATE * ratio)},aresample={RATE},atempo={tempo / ratio:.5f}", "-f", "f32le", "-"]
    raw: bytes = subprocess.run(command, input=x.astype(np.float32).tobytes(), capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32).astype(np.float64)


def clear(x: Sound) -> Sound:
    y: Sound = high(x, 75)
    return norm(y + band(y, 2600, 5200) * 0.28 + low(y, 220) * 0.12)


def pressed(x: Sound) -> Sound:
    level: Sound = np.sqrt(np.maximum(low(x**2, 12, 1), 1e-9))
    knee: float = float(np.percentile(level, 80)) * 0.6
    return norm(x * np.minimum(3.0, (np.maximum(level, knee * 0.2) / knee) ** -0.35))


def whispered(x: Sound, r: np.random.Generator) -> Sound:
    frame: int = 1024
    hop: int = 256
    window: Sound = np.hanning(frame + 1)[:frame]
    padded: Sound = np.concatenate([np.zeros(frame), x, np.zeros(frame)])
    out: Sound = np.zeros(len(padded))
    smooth: Sound = np.hanning(13) / np.hanning(13).sum()
    for start in range(0, len(padded) - frame, hop):
        size: Sound = np.convolve(np.abs(np.fft.rfft(padded[start : start + frame] * window)), smooth, "same")
        out[start : start + frame] += np.fft.irfft(size * np.exp(2j * np.pi * r.random(len(size))), frame) * window
    return norm(high(out[frame : frame + len(x)], 500))


def comb(x: Sound, seconds: float, share: float) -> Sound:
    step: int = length(seconds)
    y: Sound = pad(x, 0, len(x) / RATE + seconds * 6)
    for turn in range(1, 6):
        y[step * turn : step * turn + len(x)] += x[: len(y) - step * turn] * share**turn * (-1) ** turn
    return y


def human(x: Sound, r: np.random.Generator) -> Sound:
    return room(r, pressed(clear(x)), 0.35, 0.05, 5000, 0.006)


def burly(x: Sound, r: np.random.Generator) -> Sound:
    y: Sound = shifted(x, -1.2)
    return human(y + low(y, 260) * 0.3, r)


def cave(x: Sound, r: np.random.Generator) -> Sound:
    return room(r, pressed(clear(x)), 1.7, 0.2, 2600, 0.03)


def uncounted(x: Sound, r: np.random.Generator) -> Sound:
    y: Sound = pressed(clear(shifted(x, -0.9)))
    return room(r, mix(y, pad(shifted(y, -12), 0.012) * 0.16, pad(shifted(y, 0.18), 0.021) * 0.35, whispered(y, r) * 0.14), 1.5, 0.15, 4200, 0.02)


def keeper_once(x: Sound, r: np.random.Generator) -> Sound:
    y: Sound = pressed(clear(x))
    return room(r, mix(y, comb(band(y, 400, 3600), 0.0041, 0.6) * 0.14), 0.9, 0.12, 3500, 0.015)


def colossus(x: Sound, r: np.random.Generator) -> Sound:
    y: Sound = pressed(clear(shifted(x, -3)))
    return room(r, mix(y, shifted(y, -12) * 0.5, pad(shifted(y, 0.25), 0.028) * 0.4, comb(band(y, 300, 3000), 0.0067, 0.6) * 0.18), 2.4, 0.24, 2600, 0.03)


def still(x: Sound, r: np.random.Generator) -> Sound:
    y: Sound = pressed(clear(shifted(x, -1.5)))
    return room(r, mix(y * 0.7, whispered(y, r) * 0.45), 2.2, 0.3, 3800, 0.03)


def masked(x: Sound, r: np.random.Generator) -> Sound:
    y: Sound = pressed(clear(shifted(x, -1)))
    inside: Sound = band(y, 260, 3400)
    return room(r, mix(y * 0.45, comb(inside, 0.0031, 0.68) * 0.6, pad(shifted(inside, -0.3), 0.017) * 0.3), 1.0, 0.14, 3000, 0.012)


def masked_thin(x: Sound, r: np.random.Generator) -> Sound:
    y: Sound = pressed(clear(shifted(x, 0.8)))
    inside: Sound = band(y, 420, 4200)
    return room(r, mix(y * 0.4, comb(inside, 0.0023, 0.7) * 0.6), 0.8, 0.12, 3600, 0.01)


def choir(x: Sound, r: np.random.Generator) -> Sound:
    y: Sound = pressed(clear(x))
    return room(r, mix(y, pad(shifted(y, -5), 0.02) * 0.4, pad(shifted(y, -12), 0.035) * 0.35, pad(shifted(y, 0.2), 0.045) * 0.35), 2.0, 0.22, 3600, 0.025)


def twofold(x: Sound, r: np.random.Generator) -> Sound:
    y: Sound = pressed(clear(x))
    return room(r, mix(y, pad(shifted(y, -4), 0.03) * 0.55, pad(shifted(y, 3), 0.045) * 0.22), 1.6, 0.16, 3600, 0.02)


def whisper(x: Sound, r: np.random.Generator) -> Sound:
    return room(r, mix(whispered(x, r), clear(x) * 0.25), 2.4, 0.35, 4500, 0.04)


def memory(x: Sound, r: np.random.Generator) -> Sound:
    y: Sound = band(pressed(clear(x)), 180, 5200)
    return room(r, mix(y, pad(shifted(y, 0.15), 0.04) * 0.25), 1.8, 0.26, 3000, 0.03)


TREATS: dict[str, Treat] = {
    "human": human,
    "burly": burly,
    "cave": cave,
    "uncounted": uncounted,
    "keeper_once": keeper_once,
    "colossus": colossus,
    "still": still,
    "masked": masked,
    "masked_thin": masked_thin,
    "choir": choir,
    "twofold": twofold,
    "whisper": whisper,
    "memory": memory,
}


def main() -> None:
    raw: Path = Path(sys.argv[1])
    out: Path = Path(sys.argv[2])
    root: Path = Path(__file__).resolve().parents[2]
    cast: dict[str, dict[str, dict[str, str]]] = json.loads(Path(__file__).with_name("cast.json").read_text())
    lines: list[dict[str, str]] = json.loads((root / "data/lines.json").read_text())
    (out / "voice").mkdir(parents=True, exist_ok=True)
    listing: dict[str, str] = {}
    seconds: float = 0
    for index, line in enumerate(lines):
        source: Path = raw / f"{line['id']}.wav"
        if not source.exists():
            print("no voice", line["id"])
            continue
        role: dict[str, str] = {**cast["speakers"][line["speaker"]], **cast["lines"].get(line["id"], {})}
        r: np.random.Generator = np.random.default_rng(index)
        x: Sound = fades(trim(load(source), -44), 0.004, 0.05)
        y: Sound = levelled(fades(trim(TREATS[role["treat"]](x, r), -46), 0.004, 0.12), TARGET, -1.5, False)
        path: str = f"voice/{line['id']}.mp3"
        command: list[str] = ["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ac", "1", "-ar", str(RATE), "-i", "-", "-map_metadata", "-1", "-ar", str(VOICE_RATE), "-c:a", "libmp3lame", "-b:a", f"{VOICE_KBPS}k", str(out / path)]
        subprocess.run(command, input=y.astype(np.float32).tobytes(), check=True)
        listing[line["id"]] = path
        seconds += len(y) / RATE
    (Path(__file__).with_name("listings") / "voice.json").write_text(json.dumps(listing, indent=1))
    print(len(listing), "of", len(lines), "lines,", round(seconds / 60, 1), "minutes")


if __name__ == "__main__":
    main()
