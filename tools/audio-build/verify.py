import json
import subprocess
import sys
from pathlib import Path

import numpy as np
from numpy.typing import NDArray

ROOT: Path = Path(__file__).resolve().parents[2]
RATE: int = 44100


def decoded(path: Path) -> NDArray[np.float32]:
    raw: bytes = subprocess.run(["ffmpeg", "-v", "error", "-i", str(path), "-f", "f32le", "-ar", str(RATE), "-"], capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32)


def main() -> None:
    audio: Path = Path(sys.argv[1])
    manifest: dict[str, dict[str, object]] = json.loads((audio / "manifest.json").read_text())
    ids: list[str] = json.loads((ROOT / "data/sound-ids.json").read_text())
    lines: list[str] = [line["id"] for line in json.loads((ROOT / "data/lines.json").read_text())]
    problems: list[str] = [f"no sound for {sound}" for sound in ids if not manifest["sfx"].get(sound)]
    problems += [f"no voice for {line}" for line in lines if line not in manifest["voice"]]
    paths: list[str] = [path for files in manifest["sfx"].values() for path in files] + list(manifest["voice"].values())
    slow: list[str] = []
    for path in paths:
        file: Path = audio / path
        if not file.exists():
            problems.append(f"missing file {path}")
            continue
        probe: str = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "stream=codec_name", "-of", "csv=p=0", str(file)], capture_output=True, text=True).stdout.strip()
        x: NDArray[np.float32] = decoded(file) if probe == "mp3" else np.zeros(1, dtype=np.float32)
        peak: float = float(np.abs(x).max(initial=0))
        if probe != "mp3" or len(x) < RATE * 0.03:
            problems.append(f"not decodable {path} {probe}")
        elif peak < 0.05:
            problems.append(f"near silent {path} {peak:.3f}")
        elif float(np.mean(np.abs(x) >= 0.999)) > 0.0005:
            problems.append(f"clipped {path}")
        channels: int = 2 if path.startswith(("loop/", "music/")) else 1
        first: int = int(np.argmax(np.abs(x) > peak * 0.2)) // channels
        if path.startswith("sfx/") and first > RATE * 0.25:
            slow.append(f"{path} {first / RATE:.2f}s")
    stray: set[str] = {str(file.relative_to(audio)) for file in audio.rglob("*.mp3")} - set(paths)
    problems += [f"unlisted file {path}" for path in sorted(stray)]
    total: int = sum(file.stat().st_size for file in audio.rglob("*") if file.is_file())
    print(f"{len(ids)} ids, {len(lines)} lines, {len(paths)} files, {total / 1e6:.1f} MB, {len(problems)} problems")
    print("\n".join(problems[:60]))
    print("late starts:", "; ".join(slow))


if __name__ == "__main__":
    main()
