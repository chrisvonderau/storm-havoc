import sys
import zipfile
from pathlib import Path

import py7zr

SOUND: tuple[str, ...] = (".wav", ".ogg", ".mp3", ".flac", ".aif", ".aiff", ".m4a", ".oga")


def main() -> None:
    root: Path = Path(sys.argv[1])
    for archive in sorted(root.glob("*/*")):
        out: Path = archive.parent / "x" / archive.stem
        if out.exists():
            continue
        if archive.suffix.lower() == ".zip":
            out.mkdir(parents=True)
            try:
                with zipfile.ZipFile(archive) as bundle:
                    for entry in bundle.infolist():
                        name: str = Path(entry.filename).name
                        if entry.is_dir() or not name.lower().endswith(SOUND) or name.startswith("._"):
                            continue
                        folder: str = "_".join(Path(entry.filename).parts[:-1][-1:])
                        target: Path = out / (f"{folder}__{name}" if folder else name)
                        target.write_bytes(bundle.read(entry))
            except (zipfile.BadZipFile, OSError):
                print("bad zip", archive)
        elif archive.suffix.lower() == ".7z":
            out.mkdir(parents=True)
            try:
                with py7zr.SevenZipFile(archive) as packed:
                    packed.extractall(out)
            except py7zr.exceptions.Bad7zFile:
                print("bad 7z", archive)


if __name__ == "__main__":
    main()
