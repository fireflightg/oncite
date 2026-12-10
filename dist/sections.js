const sectionScroll = document.querySelector('.section-scroll');
const panels = Array.from(document.querySelector('.section-track').children);
const sectionNav = document.querySelector('.site-logo nav');
const sectionLinks = Array.from(sectionNav.querySelectorAll('a'));
const sectionMotion = matchMedia('(prefers-reduced-motion: reduce)');

const entranceImage = document.querySelector('#walkman img');
const entranceStage = entranceImage.closest('.walkman');
let currentIndex = -1;
let homeInView = false;
let entranceFrame = 0;
let entranceTimer = 0;

function replayWalkmanEntrance() {
  if (sectionMotion.matches || entranceFrame || entranceTimer) return;

  entranceStage.classList.add('entrance-hidden');
  entranceTimer = setTimeout(() => {
    entranceTimer = 0;
    if (!homeInView || sectionMotion.matches || !entranceImage.naturalWidth) {
      entranceStage.classList.remove('entrance-hidden');
      return;
    }

    playWalkmanFrames();
  }, 2000);
}

function playWalkmanFrames() {
  const overlay = entranceImage.cloneNode();
  overlay.alt = '';
  overlay.className = 'walkman-entrance';
  overlay.setAttribute('aria-hidden', 'true');

  entranceFrame = requestAnimationFrame(() => {
    const bounds = entranceStage.getBoundingClientRect();
    overlay.style.left = `${bounds.left}px`;
    overlay.style.width = `${bounds.width}px`;
    document.body.append(overlay);

    entranceFrame = requestAnimationFrame(() => {
      overlay.remove();
      entranceFrame = requestAnimationFrame(() => {
        entranceStage.classList.remove('entrance-hidden');
        entranceFrame = 0;
      });
    });
  });
}

function updateSectionNavigation() {
  const isHomeInView = sectionScroll.scrollLeft <= 2;
  if (isHomeInView && !homeInView) replayWalkmanEntrance();
  if (!isHomeInView && homeInView && entranceTimer) {
    clearTimeout(entranceTimer);
    entranceTimer = 0;
    entranceStage.classList.remove('entrance-hidden');
  }
  homeInView = isHomeInView;

  const index = Math.round(sectionScroll.scrollLeft / sectionScroll.clientWidth);
  if (index === currentIndex) return;
  sectionLinks[currentIndex]?.removeAttribute('aria-current');
  sectionLinks[index]?.setAttribute('aria-current', 'location');
  currentIndex = index;
  document.body.dataset.section = panels[index]?.id || 'home';
}

function showSection(hash, behavior = 'instant') {
  const index = panels.findIndex(panel => `#${panel.id}` === hash);
  sectionScroll.scrollTo({
    left: sectionScroll.clientWidth * Math.max(0, index),
    behavior
  });
}

sectionScroll.addEventListener('wheel', event => {
  if (event.ctrlKey || event.shiftKey || Math.abs(event.deltaX) >= Math.abs(event.deltaY)) return;

  const panel = event.target.closest('section');
  if (panel && panel.scrollHeight > panel.clientHeight) {
    const canScrollDown = event.deltaY > 0 && panel.scrollTop + panel.clientHeight < panel.scrollHeight - 1;
    const canScrollUp = event.deltaY < 0 && panel.scrollTop > 0;
    if (canScrollDown || canScrollUp) return;
  }

  event.preventDefault();
  const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? sectionScroll.clientWidth : 1;
  sectionScroll.scrollLeft += event.deltaY * unit;
}, { passive: false });

sectionNav.addEventListener('click', event => {
  const link = event.target.closest('a');
  if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

  event.preventDefault();
  if (location.hash !== link.hash) history.pushState(null, '', link.hash);
  showSection(link.hash, sectionMotion.matches ? 'instant' : 'smooth');
});

sectionScroll.addEventListener('scroll', updateSectionNavigation, { passive: true });
addEventListener('hashchange', () => showSection(location.hash));
addEventListener('resize', () => {
  if (currentIndex >= 0) sectionScroll.scrollLeft = sectionScroll.clientWidth * currentIndex;
});

entranceImage.closest('a').addEventListener('focus', event => {
  if (event.target.matches(':focus-visible')) replayWalkmanEntrance();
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
  galleryViewer.querySelector('p').textContent = photo.nextElementSibling.textContent;
  galleryViewer.showModal();
});

galleryViewer.addEventListener('click', event => {
  if (event.target === galleryViewer) galleryViewer.close();
});

showSection(location.hash);
updateSectionNavigation();
