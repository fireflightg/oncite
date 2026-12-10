"""Build direct track links from the artist's public Spotify and YouTube pages."""
import base64
from concurrent.futures import ThreadPoolExecutor
import json
from pathlib import Path
import re
import sys
from unicodedata import normalize
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parents[1]
CATALOG = ROOT / "dist" / "release-links.json"
SPOTIFY_ARTIST = "5I6XC9NLe7olIUzIZmUA6B"
MUSIC_VIDEO_TITLE = re.compile(r"\b(?:music video|official video)\b", re.I)
YOUTUBE_CHANNEL = "UCcWsZSKWGNFj1pUyk8YzmAw"


def fetch(url):
    request = Request(url, headers={"User-Agent": "Mozilla/5.0 (compatible; OnciteReleaseLinks/1.0)"})
    with urlopen(request, timeout=15) as response:
        return response.read().decode("utf-8")


def script(page, tag_id):
    return re.search(r'<script id="' + tag_id + r'"[^>]*>(.*?)</script>', page, re.S)[1]


def spotify_album(album_id):
    page = fetch(f"https://open.spotify.com/embed/album/{album_id}")
    entity = json.loads(script(page, "__NEXT_DATA__"))["props"]["pageProps"]["state"]["data"]["entity"]
    return [
        (track["title"], "https://open.spotify.com/track/" + track["uri"].split(":")[-1])
        for track in entity["trackList"]
        if track["uri"].startswith("spotify:track:") and
        "oncite" in [name.strip().lower() for name in track["subtitle"].split(",")]
    ]


def spotify_tracks():
    page = fetch(f"https://open.spotify.com/artist/{SPOTIFY_ARTIST}")
    state = json.loads(base64.b64decode(script(page, "initialState")))
    releases = state["entities"]["items"][f"spotify:artist:{SPOTIFY_ARTIST}"]["discography"]
    albums = [releases["latest"]]
    for group in ("singles", "albums"):
        albums.extend(
            release for item in releases[group]["items"][:6]
            for release in item["releases"]["items"]
        )
    ids = list(dict.fromkeys(
        album["uri"].split(":")[-1] for album in albums
        if album and album["uri"].startswith("spotify:album:")
    ))
    with ThreadPoolExecutor(max_workers=4) as executor:
        return [track for tracks in executor.map(spotify_album, ids) for track in tracks]


def objects(value):
    if isinstance(value, dict):
        yield value
        for child in value.values():
            yield from objects(child)
    elif isinstance(value, list):
        for child in value:
            yield from objects(child)


def youtube_uploads():
    page = fetch(f"https://www.youtube.com/channel/{YOUTUBE_CHANNEL}/videos")
    marker = "var ytInitialData = "
    data = json.JSONDecoder().raw_decode(page.split(marker, 1)[1])[0]
    tracks = []
    for item in objects(data):
        if item.get("contentType") != "LOCKUP_CONTENT_TYPE_VIDEO":
            continue
        title = item["metadata"]["lockupMetadataViewModel"]["title"]["content"]
        video_id = item["contentId"]
        if re.fullmatch(r"[\w-]{11}", video_id):
            tracks.append((title, video_id))
    return tracks


def sync():
    previous = json.loads(CATALOG.read_text()) if CATALOG.exists() else {}
    catalog = {}
    warnings = []
    newest_video = previous.get("latestMusicVideo")
    for name, load in (("Spotify", spotify_tracks), ("YouTube", youtube_uploads)):
        try:
            tracks = load()
            if not tracks:
                raise ValueError("no public tracks found")
        except Exception as error:
            warnings.append(f"{name}: {error}")
            catalog[name] = previous.get(name, {})
            continue
        if name == "YouTube":
            for title, video_id in tracks:
                if MUSIC_VIDEO_TITLE.search(title):
                    newest_video = {"title": title, "id": video_id}
                    break
            tracks = [(title, f"https://www.youtube.com/watch?v={video_id}") for title, video_id in tracks]
        by_title = {}
        for title, url in tracks:
            key = " ".join(normalize("NFKC", title).lower().split())
            by_title.setdefault(key, set()).add(url)
        catalog[name] = {
            title: next(iter(urls)) for title, urls in by_title.items() if len(urls) == 1
        }
        print(f"{name}: {len(catalog[name])} unambiguous direct links")
    if len(warnings) == 2:
        raise SystemExit("\n".join(warnings))
    for warning in warnings:
        print(warning, file=sys.stderr)
    if newest_video:
        catalog["latestMusicVideo"] = newest_video
        print(f"Latest music video: {newest_video['title']}")
    CATALOG.write_text(json.dumps(catalog, ensure_ascii=False, indent=2, sort_keys=True) + "\n")


if __name__ == "__main__":
    sync()
