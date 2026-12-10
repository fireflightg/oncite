const sectionScroll = document.querySelector('.section-scroll');
const panels = Array.from(document.querySelector('.section-track').children);
const sectionNav = document.querySelector('.site-logo nav');
const sectionLinks = Array.from(sectionNav.querySelectorAll('a'));
const sectionArrows = document.querySelector('.section-arrows');
const previousArrow = sectionArrows.querySelector('[data-step="-1"]');
const nextArrow = sectionArrows.querySelector('[data-step="1"]');
const sectionMotion = matchMedia('(prefers-reduced-motion: reduce)');

const entranceImage = document.querySelector('#walkman img');
const entranceStage = entranceImage.closest('.walkman');
let currentIndex = -1;
let entranceNeeded = true;
let entranceFrame = 0;
let entranceTimer = 0;
let sectionSnapTimer = 0;
let lastWheelAt = -Infinity;
let wheelDelta = 0;
let wheelMoved = false;
const wheelQuietPeriod = 240;
const scrollSettleDelay = 160;
const entranceDelay = 2000;

function homeFullyInView() {
  const viewport = sectionScroll.getBoundingClientRect();
  const walkmanBounds = entranceStage.getBoundingClientRect();
  return Math.abs(sectionScroll.scrollLeft) < 1 &&
    walkmanBounds.top >= viewport.top - 1 &&
    walkmanBounds.bottom <= viewport.bottom + 1;
}

function queueWalkmanEntrance() {
  clearTimeout(entranceTimer);

  if (!homeFullyInView()) {
    entranceNeeded = true;
    entranceStage.classList.toggle('entrance-hidden', !sectionMotion.matches);
    return;
  }

  if (sectionMotion.matches) {
    entranceStage.classList.remove('entrance-hidden');
    return;
  }
  if (entranceFrame || !entranceNeeded) return;

  entranceStage.classList.add('entrance-hidden');
  // A new scroll event restarts the quiet period and the two-second countdown.
  entranceTimer = setTimeout(() => {
    if (!homeFullyInView() || sectionMotion.matches || !entranceImage.naturalWidth) {
      entranceStage.classList.remove('entrance-hidden');
      return;
    }

    entranceNeeded = false;
    playWalkmanFrames();
  }, scrollSettleDelay + entranceDelay);
}

function playWalkmanFrames() {
  const overlay = entranceImage.cloneNode();
  overlay.alt = '';
  overlay.className = 'walkman-entrance';
  overlay.setAttribute('aria-hidden', 'true');

  entranceFrame = requestAnimationFrame(() => {
    if (!homeFullyInView()) {
      entranceNeeded = true;
      entranceFrame = 0;
      return;
    }
    const bounds = entranceStage.getBoundingClientRect();
    overlay.style.left = `${bounds.left}px`;
    overlay.style.width = `${bounds.width}px`;
    document.body.append(overlay);

    entranceFrame = requestAnimationFrame(() => {
      overlay.remove();
      entranceFrame = requestAnimationFrame(() => {
        entranceStage.classList.toggle('entrance-hidden', !sectionMotion.matches && !homeFullyInView());
        entranceFrame = 0;
      });
    });
  });
}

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
  document.body.dataset.section = panels[index]?.id || 'home';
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
  queueWalkmanEntrance();
  clearTimeout(sectionSnapTimer);
  sectionSnapTimer = setTimeout(() => {
    const left = closestSectionIndex() * sectionScroll.clientWidth;
    if (Math.abs(sectionScroll.scrollLeft - left) < 1) return;

    sectionScroll.scrollTo({ left, behavior: sectionMotion.matches ? 'instant' : 'smooth' });
  }, scrollSettleDelay);
}, { passive: true });
panels[0].addEventListener('scroll', queueWalkmanEntrance, { passive: true });
sectionMotion.addEventListener('change', queueWalkmanEntrance);
addEventListener('hashchange', () => showSection(location.hash));
addEventListener('resize', () => {
  if (currentIndex >= 0) sectionScroll.scrollLeft = sectionScroll.clientWidth * currentIndex;
  queueWalkmanEntrance();
});

entranceImage.closest('a').addEventListener('focus', event => {
  if (!event.target.matches(':focus-visible')) return;
  entranceNeeded = true;
  queueWalkmanEntrance();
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

showSection(location.hash);
updateSectionNavigation();
queueWalkmanEntrance();
