import json
import sys
from dataclasses import dataclass
from pathlib import Path

import numpy as np

from dsp import RATE, Sound, encode, fades, high, levelled, load, looped, trim, wrapped

MUSIC_KBPS: int = 80


@dataclass(frozen=True)
class Cue:
    sound: str
    pack: str
    file: str
    start: float
    seconds: float
    kind: str
    target: float = -16


CUES: tuple[Cue, ...] = (
    Cue("music_title", "laments-of-the-war", "*.flac", 0, 110, "loop", -17),
    Cue("music_hideout", "dark-forest-theme", "*.mp3", 0, 93, "once", -18),
    Cue("music_hall", "dungeon-ambience", "*.ogg", 0, 90, "once", -18),
    Cue("music_caves", "dark-cavern-ambient", "*002.ogg", 0, 75, "once", -19),
    Cue("music_lava", "ambience-of-a-fallen-age", "entering*.wav", 0, 90, "once", -18),
    Cue("music_mended_ways", "ambience-of-a-fallen-age", "ruins*.wav", 0, 75, "once", -18),
    Cue("music_storm_rim", "fantasy-choir-3-orchestral-pieces", "Fantasy Choir 1.wav", 0, 90, "once", -17),
    Cue("music_still_reach", "the-world-fell-silent", "the_world_fell_silent.flac", 0, 95, "once", -19),
    Cue("music_shore", "vampires-piano", "*1.wav", 0, 89, "once", -18),
    Cue("music_combat_a", "determined-pursuit-epic-orchestra-loop", "*.wav", 0, 0, "whole", -15),
    Cue("music_combat_b", "battle-theme-0", "*.mp3", 2, 84, "loop", -15),
    Cue("music_combat_storm", "qazijamjam-orchestral-battle-theme", "*.wav", 20, 90, "loop", -15),
    Cue("music_boss_a", "boss-battle-music", "*.wav", 0, 0, "whole", -14),
    Cue("music_boss_b", "boss-battle-2-symphonic-metal", "*loop.wav", 0, 0, "whole", -14),
    Cue("music_boss_finale", "corrupted-minds", "*.wav", 20, 100, "loop", -14),
    Cue("music_victory", "adventure-intro-title-cinematic-epic", "*.wav", 0, 9, "sting", -14),
    Cue("music_defeat", "fantasy-choir-3-orchestral-pieces", "Fantasy Choir 3.wav", 0, 9, "sting", -17),
)


def render(cue: Cue, path: Path) -> tuple[Sound, float]:
    if cue.kind == "whole":
        body: Sound = load(path, 2)
        return wrapped(levelled(high(body, 28), cue.target, peak_moment=False)), len(body) / RATE
    if cue.kind == "loop":
        body = looped(load(path, 2, cue.start, cue.seconds + 4), cue.seconds, 3)
        return wrapped(levelled(high(body, 28), cue.target, peak_moment=False)), cue.seconds
    piece: Sound = trim(load(path, 2, cue.start, cue.seconds), -50)
    ends: tuple[float, float] = (1.5, 6) if cue.kind == "once" else (0.01, 3)
    return fades(levelled(high(piece, 28), cue.target, peak_moment=False), *ends), 0


def main() -> None:
    sources: Path = Path(sys.argv[1])
    out: Path = Path(sys.argv[2])
    listing: dict[str, dict[str, object]] = {}
    for cue in CUES:
        found: list[Path] = sorted((sources / cue.pack).rglob(cue.file))
        x, period = render(cue, found[0])
        path: str = f"music/{cue.sound}.mp3"
        encode(x, out / path, MUSIC_KBPS)
        listing[cue.sound] = {"files": [path], "loop": round(period, 6), "packs": [cue.pack]}
        print(cue.sound, found[0].name, round(len(x) / RATE, 1), round(float(np.abs(x).max()), 2), flush=True)
    (Path(__file__).with_name("listings") / "music.json").write_text(json.dumps(listing, indent=1))


if __name__ == "__main__":
    main()
