import html
import json
import re
import subprocess
import sys
import urllib.parse
from pathlib import Path

BASE: str = "https://opengameart.org"
CC0: str = "CC0"


def curl(url: str, target: Path | None = None) -> str:
    command: list[str] = ["curl", "-sL", "--fail", "--max-time", "600", url]
    if target is not None:
        command += ["-o", str(target)]
    return subprocess.run(command, capture_output=True, text=target is None, check=True).stdout if target is None else str(subprocess.run(command, check=True).returncode)


def field(page: str, name: str) -> str:
    found: re.Match[str] | None = re.search(rf"field-name-{name}.*?<div class=\"field-items\">(.*?)</div></div>", page, re.S)
    return html.unescape(re.sub(r"<[^>]+>", " ", found.group(1))).strip() if found else ""


def describe(slug: str) -> dict[str, object]:
    url: str = f"{BASE}/content/{slug}"
    page: str = curl(url)
    title: re.Match[str] | None = re.search(r'<meta property="og:title" content="([^"]*)"', page) or re.search(r"<title>([^|<]*)", page)
    author: re.Match[str] | None = re.search(r"field-name-author-submitter.*?<a href=\"/users/[^\"]*\"[^>]*>([^<]+)</a>", page, re.S)
    licenses: list[str] = re.findall(r"class=['\"]license-name['\"]>([^<]+)<", page)
    block: re.Match[str] | None = re.search(r"field-name-field-art-files.*", page, re.S)
    files: list[str] = re.findall(r'<span class="file"><img[^>]*/> <a href="([^"]+)"', block.group(0) if block else "")
    return {
        "slug": slug,
        "url": url,
        "title": html.unescape(title.group(1)).strip() if title else slug,
        "author": html.unescape(author.group(1)).strip() if author else "",
        "licenses": licenses,
        "credit": " ".join(field(page, "field-art-attribution").split())[:300],
        "files": files,
    }


def main() -> None:
    root: Path = Path(sys.argv[1])
    for slug in sys.argv[2:]:
        folder: Path = root / slug
        record: Path = folder / "source.json"
        if record.exists():
            continue
        try:
            info: dict[str, object] = describe(slug)
        except subprocess.CalledProcessError as error:
            print("FAILED", slug, error)
            continue
        if CC0 not in info["licenses"]:
            print("SKIPPED", slug, info["licenses"])
            continue
        folder.mkdir(parents=True, exist_ok=True)
        for link in info["files"]:
            name: str = re.sub(r"[^A-Za-z0-9._-]", "_", urllib.parse.unquote(link.rsplit("/", 1)[-1]))
            try:
                curl(link.replace(" ", "%20"), folder / name)
            except subprocess.CalledProcessError as error:
                print("FILE FAILED", slug, link, error)
        record.write_text(json.dumps(info, indent=2))
        print("OK", slug, "|", info["title"], "|", info["author"], "|", info["licenses"], "|", len(info["files"]))


if __name__ == "__main__":
    main()
