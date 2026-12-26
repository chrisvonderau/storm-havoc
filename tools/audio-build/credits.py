import json
import sys
from pathlib import Path

HEAD: str = """# Audio credits

Every sound file in `public/audio` is listed here. All recordings taken from other people are CC0 (public domain dedication); the licence was read from each OpenGameArt page at the moment of download. Credit is not required by CC0 and is given with thanks. Nothing here is under a non-commercial, no-redistribution or unclear licence.

Files are processed: cut, filtered, pitched, layered, given a room, levelled and encoded as MP3 with the scripts in `tools/audio-build`.

## Voices

All {lines} spoken lines are synthetic speech made with [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M) by hexgrad (Apache-2.0), run locally from the [ONNX export](https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX) (Apache-2.0) with [kokoro-onnx](https://github.com/thewh1teagle/kokoro-onnx) (MIT). Only the stock voices of the model are used, alone or blended with each other; no real person is imitated. The casting is `tools/audio-build/cast.json` and the effects on each voice are `tools/audio-build/treat_voices.py`.

## Synthesized for this game

{synth} sounds use no recording at all and were synthesized with numpy and scipy (`tools/audio-build/synths.py`): {names}.

Many other effects layer synthesized sound (thunder, electricity, whooshes, flames, bells, choirs, low booms) under the recordings below.

## Sources

| Source | Author | Licence | Used in |
| --- | --- | --- | --- |
"""


def main() -> None:
    sources: Path = Path(sys.argv[1])
    lists: Path = Path(__file__).with_name("listings")
    sounds: dict[str, dict[str, list[str]]] = {**json.loads((lists / "sfx.json").read_text()), **json.loads((lists / "music.json").read_text())}
    used: dict[str, list[str]] = {}
    for sound, entry in sounds.items():
        for pack in entry["packs"]:
            used.setdefault(pack, []).append(sound)
    synth: list[str] = sorted(sound for sound, entry in sounds.items() if not entry["packs"])
    text: str = HEAD.format(lines=len(json.loads((lists / "voice.json").read_text())), synth=len(synth), names=", ".join(f"`{name}`" for name in synth))
    for pack in sorted(used):
        info: dict[str, object] = json.loads((sources / pack / "source.json").read_text())
        names: list[str] = sorted(used[pack])
        text += f"| [{str(info['title']).replace('|', '/')}]({info['url']}) | {info['author']} | CC0 1.0 | {', '.join(names)} |\n"
    Path(sys.argv[2]).write_text(text)
    print(len(used), "packs,", len(synth), "synthesized")


if __name__ == "__main__":
    main()
