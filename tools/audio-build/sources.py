import fnmatch
import re
from functools import lru_cache
from pathlib import Path

import numpy as np

from dsp import RATE, Sound, fades, load, norm, trim

SOUND: tuple[str, ...] = (".wav", ".ogg", ".mp3", ".flac")
PACKS: dict[str, str] = {
    "cr1": "80-cc0-creature-sfx",
    "cr2": "80-cc0-creture-sfx-2",
    "rpg": "80-cc0-rpg-sfx",
    "ad": "rpg-sound-pack",
    "mw": "100-cc0-metal-and-wood-sfx",
    "c1": "100-cc0-sfx",
    "c2": "100-cc0-sfx-2",
    "wt": "40-cc0-water-splash-slime-sfx",
    "mud": "25-cc0-mud-sfx",
    "brk": "75-cc0-breaking-falling-hit-sfx",
    "ken": "50-rpg-sound-effects",
    "ui": "interface-sounds",
    "sw": "20-sword-sound-effects-attacks-and-clashes",
    "sh": "swishes-sound-pack",
    "bam": "swish-bamboo-stick-weapon-swhoshes",
    "mon": "monster-sound-pack-volume-1",
    "fs": "fire-staff-sound-effects",
    "el": "electricity-game-sound-pack",
    "gho": "ghost-monster-voice-moaning-growling",
    "atm": "atmospheric-interaction-sound-pack",
    "mag": "magic-spell-sfx",
    "sci": "50-cc0-sci-fi-sfx",
    "wep": "fantasy-weapons-and-apparel-sfx-library",
    "step": "footsteps-leather-cloth-armor",
    "fan": "fantozzis-footsteps-grasssand-stone",
    "troll": "big-scary-troll-sounds",
    "dog": "dog-snarl-grunt-grumble",
    "man": "grunts-male-death-and-pain",
    "wolf": "wolf-monster-sound",
    "bug": "insect-sounds",
    "scr": "insect-or-alien-scream",
    "bat": "bat-screeches",
    "rat": "squeaky-rat",
    "grass": "grasshopper",
    "horn": "their-coming-generic-horn-sound",
    "crow": "crow-caw",
    "crows": "crows-singing",
    "tick": "clock-tick-0",
    "wind_up": "clock-wind-sounds",
    "tock": "tick-and-tock",
    "beach": "beach-ocean-waves",
    "wave": "water-waves",
    "wind": "wind1",
    "dungeon": "loopable-dungeon-ambience",
    "drip": "dripping-water-loop",
    "cavein": "cave-in",
    "boomfar": "muffled-distant-explosion",
    "eerie": "4-atmospheric-ghostly-loops",
    "breath": "ghost-breath",
    "buzz": "electric-buzz",
    "spell": "spell-sounds",
    "freeze": "freeze-spell-0",
    "ice": "ice-spells",
    "stone": "stone-door",
    "boulder": "moving-boulder",
    "rock": "breaking-rock",
    "blast": "synthesized-explosion",
    "tele": "teleport-spell",
    "drain": "energy-drain",
    "storm": "rain-long-thunder",
    "fire1": "fire-crackling",
    "hearth": "fireplace-sound-loop",
    "flame": "catching-fire",
    "fsyn": "synthesized-fire-sound-effect",
}


class Library:
    def __init__(self, root: Path) -> None:
        self.root: Path = root
        self.used: set[str] = set()
        self._files: dict[str, list[Path]] = {}

    def files(self, alias: str) -> list[Path]:
        known: list[Path] | None = self._files.get(alias)
        if known is None:
            known = sorted(path for path in (self.root / PACKS[alias]).rglob("*") if path.suffix.lower() in SOUND and path.name != "preview.ogg")
            seen: dict[str, Path] = {path.stem.lower(): path for path in reversed(known)}
            known = sorted(seen.values(), key=lambda path: [int(part) if part.isdigit() else part.lower() for part in re.split(r"(\d+)", path.stem)])
            self._files[alias] = known
        return known

    def pick(self, name: str) -> list[Path]:
        alias, _, pattern = name.partition(":")
        found: list[Path] = [path for one in (pattern or "*").split(",") for path in self.files(alias) if fnmatch.fnmatch(path.stem.lower(), f"*{one.lower()}*" if "=" not in one else one[1:].lower())]
        if not found:
            raise LookupError(name)
        self.used.add(PACKS[alias])
        return found

    def get(self, name: str, at: int, floor: float = -46) -> Sound:
        found: list[Path] = self.pick(name)
        return norm(fades(trim(load(found[at % len(found)]), floor), 0.001, 0.015))

    def raw(self, name: str, at: int = 0, channels: int = 2, start: float = 0, seconds: float = 0) -> Sound:
        found: list[Path] = self.pick(name)
        return load(found[at % len(found)], channels, start, seconds)

    @lru_cache(maxsize=64)
    def _parts(self, name: str, gap: float, shortest: float) -> tuple[Sound, ...]:
        parts: list[Sound] = []
        for path in self.pick(name):
            x: Sound = load(path)
            block: int = round(RATE * 0.01)
            level: Sound = np.sqrt(np.mean(x[: len(x) // block * block].reshape(-1, block) ** 2, axis=1))
            loud = np.nonzero(level > level.max() * 0.06)[0]
            groups = np.split(loud, np.nonzero(np.diff(loud) > gap / 0.01)[0] + 1)
            for group in groups:
                if len(group) * 0.01 >= shortest:
                    parts.append(norm(fades(x[max(0, group[0] - 1) * block : (group[-1] + 3) * block], 0.003, 0.03)))
        return tuple(parts)

    def part(self, name: str, at: int, gap: float = 0.12, shortest: float = 0.12) -> Sound:
        found: tuple[Sound, ...] = self._parts(name, gap, shortest)
        return found[at % len(found)].copy()
