const sectionScroll = document.querySelector('.section-scroll');
const panels = Array.from(document.querySelector('.section-track').children);
const sectionNav = document.querySelector('.site-logo nav');
const sectionLinks = Array.from(sectionNav.querySelectorAll('a'));
const sectionMotion = matchMedia('(prefers-reduced-motion: reduce)');

let currentIndex = -1;

function updateSectionNavigation() {
  const index = Math.round(sectionScroll.scrollLeft / sectionScroll.clientWidth);
  if (index === currentIndex) return;
  sectionLinks[currentIndex]?.removeAttribute('aria-current');
  sectionLinks[index]?.setAttribute('aria-current', 'location');
  currentIndex = index;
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

showSection(location.hash);
updateSectionNavigation();
