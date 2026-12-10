const walkman = document.getElementById('walkman');
const player = document.getElementById('soundcloud-player');
const status = document.getElementById('playback-status');
const footer = document.getElementById('footer-links');
const listeningLinks = document.getElementById('listening-links');
const playback = status.parentElement;
const bursts = document.querySelector('.star-bursts');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

let trackTitle = 'need that color';

function burstStars(event) {
  if (reducedMotion.matches) return;

  const bounds = walkman.getBoundingClientRect();
  const x = event.detail ? event.clientX : bounds.left + bounds.width / 2;
  const y = event.detail ? event.clientY : bounds.top + bounds.height / 2;
  const colors = ['#b4dcf5', '#7caedf', '#e6f7fb', '#587ed5'];
  const count = 8;
  const offset = Math.random() * Math.PI * 2;

  for (let i = 0; i < count; i++) {
    const star = document.createElement('span');
    const size = 6 + Math.random() * 7;
    star.className = 'burst-star';
    star.style.left = `${x - size / 2}px`;
    star.style.top = `${y - size / 2}px`;
    star.style.width = `${size}px`;
    star.style.backgroundColor = colors[i % colors.length];
    bursts.append(star);

    const angle = offset + i * Math.PI * 2 / count;
    const distance = 23 + Math.random() * 25;
    const dx = Math.cos(angle) * distance;
    const dy = Math.sin(angle) * distance;
    const animation = star.animate([
      { transform: 'scale(.4)', opacity: 1 },
      { transform: `translate(${dx}px, ${dy}px) rotate(105deg) scale(.65)`, opacity: 0 }
    ], { duration: 420, easing: 'cubic-bezier(.15, .65, .3, 1)' });

    animation.onfinish = () => star.remove();
  }
}

function connectSoundCloud(content) {
  const createWidget = window.SC?.Widget;
  if (!createWidget) return;

  const fallbackTrack = walkman.href;
  const source = new URL('https://w.soundcloud.com/player/');
  source.searchParams.set('url', content?.soundcloudProfile || fallbackTrack);
  source.searchParams.set('auto_play', 'false');
  player.src = source.href;
  const widget = createWidget(player);
  const events = createWidget.Events;

  let ready = false;
  let failed = false;
  let playing = false;
  let playTimeout;
  let toggleRequested = false;

  function updatePlayback(isPlaying) {
    clearTimeout(playTimeout);
    playing = isPlaying;
    walkman.classList.toggle('is-playing', playing);
    toggleRequested = false;
    walkman.setAttribute('aria-label', `${playing ? 'Pause' : 'Play'} ${trackTitle}`);
    playback.classList.toggle('is-playing', playing);
    status.textContent = playing ? 'NOW PLAYING' : '';
    listeningLinks.hidden = !playing;
  }

  function showFallback() {
    failed = true;
    updatePlayback(false);
    status.textContent = 'Click again to listen on SoundCloud.';
  }

  function markReady() {
    ready = true;
    if (toggleRequested && !failed) widget.play();
  }

  if (content?.soundcloudProfile) {
    let checking = true;
    const profile = new URL(content.soundcloudProfile);
    const artistPath = profile.pathname.replace(/\/tracks\/?$/, '');

    function selectTrack(tracks) {
      if (!checking) return;
      checking = false;
      clearTimeout(profileTimeout);
      widget.unbind(events.READY);
      const latest = tracks
        .filter(track => isArtistTrack(track, artistPath))
        .sort((a, b) => publishedAt(b) - publishedAt(a))[0];

      if (latest) {
        trackTitle = cleanTrackTitle(latest.title);
        walkman.href = latest.permalink_url;
        walkman.setAttribute('aria-label', `Play ${trackTitle}`);
        updateTrackLinks(content, latest);
      }
      widget.load(walkman.href, { auto_play: false, callback: markReady });
    }

    const profileTimeout = setTimeout(() => selectTrack([]), 4000);
    widget.bind(events.READY, () => widget.getSounds(tracks => selectTrack(tracks || [])));
    widget.bind(events.ERROR, () => {
      if (checking) selectTrack([]);
      else showFallback();
    });
  } else {
    widget.bind(events.READY, markReady);
    widget.bind(events.ERROR, showFallback);
  }
  widget.bind(events.PLAY, () => updatePlayback(true));
  widget.bind(events.PAUSE, () => updatePlayback(false));
  widget.bind(events.FINISH, () => updatePlayback(false));

  walkman.addEventListener('click', (event) => {
    if (failed || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (toggleRequested) return;
    toggleRequested = true;
    burstStars(event);
    walkman.classList.toggle('is-playing', !playing);

    if (playing) {
      widget.pause();
    } else {
      status.textContent = 'Loading track…';
      if (ready) widget.play();
    }
    playTimeout = setTimeout(showFallback, 7000);
  });
}

function isArtistTrack(track, artistPath) {
  if (!track.title || !track.permalink_url || track.policy === 'BLOCK' || track.streamable === false) return false;
  const url = new URL(track.permalink_url, location.href);
  return url?.origin === 'https://soundcloud.com' && url.pathname.startsWith(artistPath + '/');
}

function publishedAt(track) {
  return Date.parse(track.release_date || track.display_date || track.created_at) || 0;
}

function setPlatformLinks(content, platforms) {
  renderLinks(footer, [...content.socials, ...platforms]);
  renderLinks(listeningLinks, platforms);
}

function cleanTrackTitle(title) {
  let clean = title;
  while (/\([^()]*\)/.test(clean)) clean = clean.replace(/\([^()]*\)/g, ' ');
  return clean.replace(/\s+/g, ' ').trim() || title;
}

async function updateTrackLinks(content, track) {
  if (track.permalink_url === content.release.soundcloud) return;

  const verified = [...(content.trackLinks?.[track.permalink_url] || [])];
  const platforms = [{ label: 'SoundCloud', url: track.permalink_url }, ...verified];
  setPlatformLinks(content, platforms);
  const title = cleanTrackTitle(track.title).normalize('NFKC').toLowerCase();
  const fromCatalog = releaseCatalog.then(catalog => {
    for (const [label, prefix] of [
      ['Spotify', 'https://open.spotify.com/track/'],
      ['YouTube', 'https://www.youtube.com/watch?v=']
    ]) {
      const url = catalog?.[label]?.[title];
      if (url?.startsWith(prefix) && !platforms.some(link => link.label === label)) {
        platforms.push({ label, url });
      }
    }
    setPlatformLinks(content, platforms);
  });
  if (!content.appleMusicArtistId || verified.some(link => link.label === 'Apple Music')) return;

  try {
    const lookup = new URL('https://itunes.apple.com/lookup');
    lookup.search = new URLSearchParams({
      id: content.appleMusicArtistId, entity: 'song', country: 'US', limit: '100'
    });
    const response = await fetch(lookup, { signal: AbortSignal.timeout(3500) });
    if (!response.ok) return;
    const { results } = await response.json();
    const normalize = name => name?.normalize('NFKC').trim().toLowerCase();
    const title = normalize(cleanTrackTitle(track.title));
    const matches = results.filter(result =>
      String(result.artistId) === content.appleMusicArtistId &&
      normalize(result.trackName) === title &&
      result.trackViewUrl?.startsWith('https://music.apple.com/')
    );

    if (matches.length === 1) {
      await fromCatalog;
      setPlatformLinks(content, [...platforms, { label: 'Apple Music', url: matches[0].trackViewUrl }]);
    }
  } catch {
    // Keep the direct links already available if Apple's catalog is unreachable.
  }
}

async function loadReleaseLinks() {
  const local = 'release-links.json';
  const remote = 'https://raw.githubusercontent.com/fireflightg/oncite/HEAD/dist/release-links.json';
  const sources = location.hostname === 'www.byoncite.com' || location.hostname === 'byoncite.com'
    ? [remote, local] : [local];
  for (const url of sources) {
    try {
      const response = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(3500) });
      if (response.ok) return await response.json();
    } catch {
      // The site can still use its bundled direct links.
    }
  }
  return {};
}

function showLatestMusicVideo(catalog) {
  const video = catalog?.latestMusicVideo;
  if (!video || !/^[\w-]{11}$/.test(video.id) || !video.title) return;

  const frame = document.createElement('iframe');
  frame.src = `https://www.youtube-nocookie.com/embed/${video.id}`;
  frame.title = video.title;
  frame.loading = 'lazy';
  frame.allowFullscreen = true;

  const link = document.createElement('a');
  link.href = `https://www.youtube.com/watch?v=${video.id}`;
  link.target = '_blank';
  link.rel = 'noopener';
  link.textContent = 'Watch on YouTube';

  const container = document.getElementById('latest-music-video');
  container.replaceChildren(frame, link);
  container.hidden = false;
  document.getElementById('video-placeholder').hidden = true;
}

const releaseCatalog = loadReleaseLinks();
releaseCatalog.then(showLatestMusicVideo);

async function loadContent() {
  const response = await fetch('content.json', { cache: 'no-store' });
  if (!response.ok) throw new Error(`Could not load content.json (${response.status})`);

  const content = await response.json();
  const release = content.release;
  document.title = content.artist;
  document.querySelector('meta[name="description"]').content = content.pageDescription;
  const galleryImage = document.getElementById('gallery-image');
  document.getElementById('gallery-photo').href = release.image;
  galleryImage.src = release.image;
  galleryImage.alt = release.imageAlt;
  document.getElementById('gallery-caption').textContent = release.caption;
  trackTitle = cleanTrackTitle(release.title);
  walkman.href = release.soundcloud;
  walkman.setAttribute('aria-label', `Play ${trackTitle}`);

  const platforms = [
    { label: 'SoundCloud', url: release.soundcloud },
    { label: 'Spotify', url: release.spotify },
    ...release.platforms
  ];
  setPlatformLinks(content, platforms);
  return content;
}

function renderLinks(container, links) {
  container.replaceChildren(...links.map(({ url, label }) => {
    const link = document.createElement('a');
    link.href = url;
    link.textContent = label;
    link.target = '_blank';
    link.rel = 'noopener';
    return link;
  }));
}

loadContent().catch((error) => {
  console.error(error);
  const names = ['SoundCloud', 'Spotify', 'Apple Music', 'YouTube'];
  const links = Array.from(footer.querySelectorAll('a')).filter(link => names.includes(link.textContent));
  listeningLinks.replaceChildren(...links.map(link => link.cloneNode(true)));
}).then(connectSoundCloud);
