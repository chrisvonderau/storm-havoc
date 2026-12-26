from collections.abc import Callable
from dataclasses import dataclass
from pathlib import Path

import numpy as np

from dsp import Sound, loudness, norm
from sources import Library

Make = Callable[[int, np.random.Generator], Sound]


@dataclass(frozen=True)
class Recipe:
    sound: str
    count: int
    make: Make
    target: float = -16
    wide: bool = False
    wet: float = 0
    tail: float = 0.6
    loop: int = 0


class Studio(Library):
    def __init__(self, root: Path) -> None:
        super().__init__(root)

    def even(self, x: Sound) -> Sound:
        return norm(x, 1.0) if loudness(x, True) > -90 else x
