import json
import sys
import zlib
from pathlib import Path

import numpy as np

from build_types import Recipe, Studio
from dsp import Sound, encode, fades, levelled, pad, room, trim, wrapped
from recipes_combat import combat
from recipes_world import beds, world

MONO_KBPS: int = 72
WIDE_KBPS: int = 112
LOOP_KBPS: int = 96
SHORTEST: float = 0.1


def render(recipe: Recipe, variant: int) -> Sound:
    r: np.random.Generator = np.random.default_rng(zlib.crc32(f"{recipe.sound}:{variant}".encode()))
    x: Sound = recipe.make(variant, r)
    if recipe.wet > 0:
        x = room(r, fades(x, 0.001, 0.02), recipe.tail, recipe.wet, wide=recipe.wide)
    if recipe.loop > 0:
        return wrapped(levelled(x, recipe.target, peak_moment=False))
    return pad(fades(levelled(trim(x, -50), recipe.target), 0.001, 0.03), 0, SHORTEST)


def main() -> None:
    sources: Path = Path(sys.argv[1])
    out: Path = Path(sys.argv[2])
    only: set[str] = set(sys.argv[3:])
    studio: Studio = Studio(sources)
    listing: Path = Path(__file__).with_name("listings") / "sfx.json"
    done: dict[str, dict[str, object]] = json.loads(listing.read_text()) if listing.exists() else {}
    recipes: list[Recipe] = [*combat(studio), *world(studio), *beds(studio)]
    for recipe in recipes:
        folder: str = "loop" if recipe.loop > 0 else "sfx"
        paths: list[str] = [f"{folder}/{recipe.sound}{'' if recipe.count == 1 else f'_{variant + 1}'}.mp3" for variant in range(recipe.count)]
        if (only and recipe.sound not in only) or (not only and recipe.sound in done and all((out / path).exists() for path in paths)):
            continue
        studio.used.clear()
        studio._parts.cache_clear()
        try:
            for variant, path in enumerate(paths):
                x: Sound = render(recipe, variant)
                encode(x, out / path, LOOP_KBPS if recipe.loop > 0 else WIDE_KBPS if x.ndim == 2 else MONO_KBPS)
        except Exception as error:
            print("FAILED", recipe.sound, repr(error), flush=True)
            continue
        done[recipe.sound] = {"files": paths, "loop": recipe.loop, "packs": sorted(studio.used)}
        listing.write_text(json.dumps(done, indent=1, sort_keys=True))
    print("built", len(done))


if __name__ == "__main__":
    main()
