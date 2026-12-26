import sys
from pathlib import Path

import numpy as np

from dsp import RATE, Sound, load, trim


def main() -> None:
    for folder in sys.argv[2:]:
        print("==", folder)
        for path in sorted((Path(sys.argv[1]) / folder).rglob("*")):
            if path.suffix.lower() not in (".wav", ".ogg", ".mp3", ".flac", ".m4a"):
                continue
            x: Sound = load(path, 1, 0, 90)
            if len(x) < 64 or np.abs(x).max() == 0:
                print("  empty", path.name)
                continue
            x = trim(x, -40)
            power: Sound = np.abs(np.fft.rfft(x[: RATE * 6])) ** 2
            freq: Sound = np.fft.rfftfreq(min(len(x), RATE * 6), 1 / RATE)
            centre: float = float(np.sum(freq * power) / np.sum(power))
            flat: float = float(np.exp(np.mean(np.log(power + 1e-12))) / np.mean(power))
            top: float = float(np.argmax(np.abs(x))) / len(x)
            print(f"  {path.name[:46]:46} {len(x) / RATE:6.2f}s centre {centre:6.0f} low {freq[np.argmax(power)]:6.0f} peak@{top:.2f} flat {flat:.3f}")


if __name__ == "__main__":
    main()
