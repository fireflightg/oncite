const sectionScroll = document.querySelector('.section-scroll');
const panels = Array.from(document.querySelector('.section-track').children);
const sectionNav = document.querySelector('.site-logo nav');
const sectionLinks = Array.from(sectionNav.querySelectorAll('a'));
const sectionArrows = document.querySelector('.section-arrows');
const previousArrow = sectionArrows.querySelector('[data-step="-1"]');
const nextArrow = sectionArrows.querySelector('[data-step="1"]');
const sectionMotion = matchMedia('(prefers-reduced-motion: reduce)');
const camcorderClips = document.querySelectorAll('.camcorder-clips video');

let currentIndex = -1;
let sectionSnapTimer = 0;
let lastWheelAt = -Infinity;
let wheelDelta = 0;
let wheelMoved = false;
const wheelQuietPeriod = 240;
const scrollSettleDelay = 160;

function closestSectionIndex() {
  return Math.round(sectionScroll.scrollLeft / sectionScroll.clientWidth);
}

function updateSectionNavigation() {
  const index = closestSectionIndex();
  if (index === currentIndex) return;
  sectionLinks[currentIndex]?.removeAttribute('aria-current');
  sectionLinks[index]?.setAttribute('aria-current', 'location');
  currentIndex = index;
  previousArrow.disabled = index === 0;
  nextArrow.disabled = index === panels.length - 1;
  const section = panels[index]?.id || 'home';
  document.body.dataset.section = section;
  for (const clip of camcorderClips) {
    if (section !== 'videos') clip.pause();
    else if (!sectionMotion.matches) clip.play().catch(() => {});
  }
}

function showSection(hash, behavior = 'instant') {
  const index = panels.findIndex(panel => `#${panel.id}` === hash);
  sectionScroll.scrollTo({
    left: sectionScroll.clientWidth * Math.max(0, index),
    behavior
  });
}

function stepSection(direction, updateHash = false) {
  const index = Math.max(0, Math.min(panels.length - 1, closestSectionIndex() + direction));
  const hash = `#${panels[index].id}`;
  if (updateHash && location.hash !== hash) history.pushState(null, '', hash);
  showSection(hash, sectionMotion.matches ? 'instant' : 'smooth');
}

sectionScroll.addEventListener('wheel', event => {
  if (event.ctrlKey) return;

  const horizontal = Math.abs(event.deltaX) >= Math.abs(event.deltaY) || event.shiftKey;
  const delta = horizontal ? event.deltaX || event.deltaY : event.deltaY;
  if (!delta) return;
  const panel = event.target.closest('section');

  if (!horizontal && panel && panel.scrollHeight > panel.clientHeight) {
    const canScrollDown = delta > 0 && panel.scrollTop + panel.clientHeight < panel.scrollHeight - 1;
    const canScrollUp = delta < 0 && panel.scrollTop > 0;
    if (canScrollDown || canScrollUp) return;
  }

  event.preventDefault();
  const now = performance.now();
  if (now - lastWheelAt >= wheelQuietPeriod) {
    wheelDelta = 0;
    wheelMoved = false;
  }
  lastWheelAt = now;
  if (wheelMoved) return;

  const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? sectionScroll.clientWidth : 1;
  wheelDelta += delta * unit;
  if (Math.abs(wheelDelta) < 12) return;

  wheelMoved = true;
  stepSection(Math.sign(wheelDelta));
}, { passive: false });

sectionArrows.addEventListener('click', event => {
  const arrow = event.target.closest('button');
  if (arrow) stepSection(Number(arrow.dataset.step), true);
});

sectionNav.addEventListener('click', event => {
  const link = event.target.closest('a');
  if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

  event.preventDefault();
  if (location.hash !== link.hash) history.pushState(null, '', link.hash);
  showSection(link.hash, sectionMotion.matches ? 'instant' : 'smooth');
});

sectionScroll.addEventListener('scroll', () => {
  updateSectionNavigation();
  clearTimeout(sectionSnapTimer);
  sectionSnapTimer = setTimeout(() => {
    const left = closestSectionIndex() * sectionScroll.clientWidth;
    if (Math.abs(sectionScroll.scrollLeft - left) < 1) return;

    sectionScroll.scrollTo({ left, behavior: sectionMotion.matches ? 'instant' : 'smooth' });
  }, scrollSettleDelay);
}, { passive: true });
addEventListener('hashchange', () => showSection(location.hash));
addEventListener('resize', () => {
  if (currentIndex >= 0) sectionScroll.scrollLeft = sectionScroll.clientWidth * currentIndex;
});

const galleryGrid = document.querySelector('.gallery-grid');
const galleryViewer = document.getElementById('gallery-viewer');
galleryGrid.addEventListener('click', event => {
  const photo = event.target.closest('a');
  if (!photo || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

  event.preventDefault();
  const image = galleryViewer.querySelector('img');
  image.src = photo.href;
  image.alt = photo.querySelector('img').alt;
  galleryViewer.showModal();
});

galleryViewer.addEventListener('click', event => {
  if (event.target === galleryViewer) galleryViewer.close();
});

for (const clip of camcorderClips) {
  const timestamp = clip.nextElementSibling;
  clip.addEventListener('timeupdate', () => {
    const elapsed = Math.floor(clip.currentTime);
    const minutes = String(Math.floor(elapsed / 60)).padStart(2, '0');
    const seconds = String(elapsed % 60).padStart(2, '0');
    timestamp.textContent = `00:${minutes}:${seconds}`;
  });
}

const storeDetails = document.getElementById('store-details');
for (const button of document.querySelectorAll('.store-shelf button')) {
  button.addEventListener('click', () => {
    document.getElementById('store-item-name').textContent = button.textContent;
    storeDetails.showModal();
  });
}

showSection(location.hash);
updateSectionNavigation();
