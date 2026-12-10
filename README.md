# oncite

The source for [byoncite.com](https://www.byoncite.com/).

The Walkman checks the configured SoundCloud artist's public track list when the page opens. It plays the latest available track by release or publication date. If the track list is unavailable, it uses the release configured in [content.json](dist/content.json).

Use `soundcloudProfile` to change the artist track list. To add verified direct platform links for a track, add them to `trackLinks` under its SoundCloud URL. The site can also look up direct matches in the configured Apple Music artist catalog. For tracks without a verified direct link, the platform is omitted.

The **Refresh streaming links** GitHub Actions workflow checks the public Spotify and YouTube artist catalogs every hour. It publishes unambiguous track URLs to `dist/release-links.json`. The site checks that catalog when it selects a SoundCloud track. The scheduled job starts once the workflow is on the default branch. Run `python3 scripts/sync-release-links.py` to refresh the bundled catalog locally.

The Videos section embeds the newest upload on the Oncite YouTube channel with “Music Video” or “Official Video” in its title. This keeps audio-only releases out of Videos. It will appear after the hourly refresh once the upload is public.

Blue moon, handheld, and heart sprites are from the [Blue section of the pixel collection](https://rentry.co/lesbiianpix02), entries 002, 004, and 021.
