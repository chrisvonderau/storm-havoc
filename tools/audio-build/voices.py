import hashlib
import json
import sys
from pathlib import Path
from typing import Any

import numpy as np
import soundfile
from kokoro_onnx import Kokoro
from numpy.typing import NDArray

ROOT: Path = Path(__file__).resolve().parents[2]
STYLE_SHAPE: tuple[int, int, int] = (510, 1, 256)


def style_bank(model_dir: Path) -> dict[str, NDArray[np.float32]]:
    return {path.stem: np.fromfile(path, dtype=np.float32).reshape(STYLE_SHAPE) for path in sorted((model_dir / "voices").glob("*.bin"))}


def blended(bank: dict[str, NDArray[np.float32]], blend: dict[str, float]) -> NDArray[np.float32]:
    total: float = sum(blend.values())
    return np.sum([bank[name] * (share / total) for name, share in blend.items()], axis=0).astype(np.float32)


def casting(cast: dict[str, Any], line: dict[str, str]) -> dict[str, Any]:
    return {**cast["speakers"][line["speaker"]], **cast["lines"].get(line["id"], {})}


def main() -> None:
    model_dir: Path = Path(sys.argv[1])
    raw_dir: Path = Path(sys.argv[2])
    raw_dir.mkdir(parents=True, exist_ok=True)
    cast: dict[str, Any] = json.loads(Path(__file__).with_name("cast.json").read_text())
    lines: list[dict[str, str]] = json.loads((ROOT / "data/lines.json").read_text())
    bank: dict[str, NDArray[np.float32]] = style_bank(model_dir)
    bank_path: Path = raw_dir / "bank.npz"
    np.savez(bank_path, **bank)
    kokoro: Kokoro = Kokoro(str(model_dir / "model.onnx"), str(bank_path))
    for line in lines:
        role: dict[str, Any] = casting(cast, line)
        lang: str = "en-gb" if max(role["blend"], key=role["blend"].get).startswith("b") else "en-us"
        stamp: str = hashlib.sha256(json.dumps([line["text"], role["blend"], role["speed"], lang], sort_keys=True).encode()).hexdigest()
        target: Path = raw_dir / f"{line['id']}.wav"
        mark: Path = raw_dir / f"{line['id']}.stamp"
        if target.exists() and mark.exists() and mark.read_text() == stamp:
            continue
        samples, rate = kokoro.create(line["text"], voice=blended(bank, role["blend"]), speed=role["speed"], lang=lang)
        soundfile.write(target, samples, rate, subtype="PCM_16")
        mark.write_text(stamp)
        print(line["id"], round(len(samples) / rate, 2), flush=True)


if __name__ == "__main__":
    main()
