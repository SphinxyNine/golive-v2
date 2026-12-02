export function initWorkGallery(gallery: HTMLElement) {
  if (gallery.dataset.workReady) return;

  const slides = Array.from(gallery.querySelectorAll<HTMLElement>('[data-work-slide]'));
  const controls = gallery.querySelector<HTMLElement>('[data-work-controls]');
  const previous = controls?.querySelector<HTMLButtonElement>('[data-work-previous]');
  const next = controls?.querySelector<HTMLButtonElement>('[data-work-next]');
  const counter = gallery.querySelector<HTMLElement>('[data-work-counter]');
  const announcement = gallery.querySelector<HTMLElement>('[data-work-announcement]');
  if (slides.length < 2 || !controls || !previous || !next || !counter || !announcement) return;

  let current = 0;
  const total = String(slides.length).padStart(2, '0');

  function show(index: number) {
    if (index < 0 || index >= slides.length) return;

    slides[current].dataset.active = 'false';
    slides[current].setAttribute('aria-hidden', 'true');
    current = index;
    const slide = slides[current];
    slide.dataset.active = 'true';
    slide.removeAttribute('aria-hidden');
    previous!.setAttribute('aria-disabled', String(current === 0));
    next!.setAttribute('aria-disabled', String(current === slides.length - 1));
    counter!.textContent = `${String(current + 1).padStart(2, '0')} / ${total}`;
    announcement!.textContent = `Image ${current + 1} of ${slides.length}. ${slide.getAttribute('aria-label')}`;
  }

  previous.addEventListener('click', () => show(current - 1));
  next.addEventListener('click', () => show(current + 1));
  gallery.dataset.workReady = 'true';
  controls.hidden = false;
}
