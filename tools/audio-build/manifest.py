import json
import sys
from pathlib import Path


def main() -> None:
    audio: Path = Path(sys.argv[1])
    lists: Path = Path(__file__).with_name("listings")
    parts: dict[str, dict[str, dict[str, object]]] = {name: json.loads((lists / f"{name}.json").read_text()) if (lists / f"{name}.json").exists() else {} for name in ("sfx", "music")}
    voice: dict[str, str] = json.loads((lists / "voice.json").read_text())
    sounds: dict[str, dict[str, object]] = {**parts["sfx"], **parts["music"]}
    manifest: dict[str, object] = {
        "sfx": {sound: entry["files"] for sound, entry in sorted(sounds.items())},
        "voice": dict(sorted(voice.items())),
        "loops": {entry["files"][0]: entry["loop"] for _, entry in sorted(sounds.items()) if entry["loop"]},
    }
    (audio / "manifest.json").write_text(json.dumps(manifest, separators=(",", ":")) + "\n")


if __name__ == "__main__":
    main()
