import html
import re
import subprocess
import sys

BASE: str = "https://opengameart.org"
CC0: str = "4"
KINDS: dict[str, str] = {"music": "12", "sound": "13"}


def fetch(url: str) -> str:
    return subprocess.run(["curl", "-sL", "--max-time", "60", url], capture_output=True, text=True, check=True).stdout


def search(words: str, kind: str, page: int) -> list[tuple[str, str]]:
    url: str = (
        f"{BASE}/art-search-advanced?keys={words.replace(' ', '%20')}&field_art_type_tid%5B%5D={KINDS[kind]}"
        f"&field_art_licenses_tid%5B%5D={CC0}&sort_by=count&sort_order=DESC&items_per_page=48&page={page}"
    )
    found: list[tuple[str, str]] = re.findall(r'<span class="art-preview-title"><a href="(/content/[^"]+)">([^<]+)</a>', fetch(url))
    return [(link, html.unescape(title)) for link, title in found]


def main() -> None:
    kind: str = sys.argv[1]
    for words in sys.argv[2:]:
        print(f"## {words}")
        for link, title in search(words, kind, 0)[:30]:
            print(f"{link} | {title}")


if __name__ == "__main__":
    main()
