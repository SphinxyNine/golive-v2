function wrap(value: number, length: number) {
  return ((value % length) + length) % length;
}

/** A single set of real cards wraps just outside the visible window. */
export function initServicesSection(root: HTMLElement) {
  const viewport = root.querySelector<HTMLElement>('[data-service-viewport]');
  const track = root.querySelector<HTMLElement>('[data-service-track]');
  const items = Array.from(root.querySelectorAll<HTMLElement>('[data-service-item]'));
  const buttons = items.map(item => item.querySelector<HTMLButtonElement>('[data-service-select]'))
    .filter(button => button !== null);
  const help = root.querySelector<HTMLElement>('[data-service-help]');
  const view = root.ownerDocument.defaultView;
  if (!view || !viewport || !track || buttons.length !== items.length
    || items.length < 3 || root.hasAttribute('data-service-slider')) return;

  const motion = view.matchMedia('(prefers-reduced-motion: reduce)');
  let width = 0;
  let step = 0;
  let leading = 0;
  let position = 0;
  let target = 0;
  let frame = 0;
  let previousFrame = 0;
  let wheelTimer = 0;
  let selected = -1;
  let tabStop = -1;
  let suppressClick = false;
  let drag: { id: number; x: number; y: number; start: number; lastX: number; lastTime: number; velocity: number; moved: boolean } | null = null;

  function setTabStop(index: number) {
    if (tabStop === index) return;
    buttons[index].tabIndex = 0;
    if (tabStop >= 0) buttons[tabStop].tabIndex = -1;
    tabStop = index;
  }

  function paint() {
    const span = step * items.length;
    const offset = wrap(position, span);
    const driftLimit = Math.min(12, width * .015);
    items.forEach((item, index) => {
      const base = index * step;
      const left = wrap(leading + base - offset + step, span) - step;
      item.style.setProperty('--service-slide-x', `${left - base}px`);
      const drift = Math.max(-driftLimit, Math.min(driftLimit, (leading - left) * .06));
      item.style.setProperty('--service-art-x', `${drift}px`);
    });
    const focused = buttons.indexOf(root.ownerDocument.activeElement as HTMLButtonElement);
    setTabStop(focused >= 0 ? focused : wrap(Math.round(position / step), items.length));
  }

  function requestPaint() {
    if (frame) return;
    frame = view!.requestAnimationFrame((time) => {
      frame = 0;
      const elapsed = previousFrame ? Math.min(40, time - previousFrame) : 16;
      if (motion.matches || drag?.moved || Math.abs(target - position) < .5) {
        position = target;
      } else {
        position += (target - position) * (1 - Math.exp(-elapsed / 72));
      }
      paint();
      previousFrame = position === target ? 0 : time;
      if (position !== target) requestPaint();
    });
  }

  function measure() {
    const nextWidth = items[0].getBoundingClientRect().width;
    if (!nextWidth || !viewport!.clientWidth) return;
    const gap = parseFloat(view!.getComputedStyle(track!).columnGap) || 0;
    const nextStep = nextWidth + gap;
    if (step && step !== nextStep) {
      position *= nextStep / step;
      target *= nextStep / step;
      if (drag) drag.start = target + drag.lastX - drag.x;
    }
    width = nextWidth;
    step = nextStep;
    leading = (viewport!.clientWidth - width) / 2;
    paint();
  }

  function center(index: number, from = target) {
    const span = step * items.length;
    target = index * step + Math.round((from - index * step) / span) * span;
    requestPaint();
  }

  function select(index: number) {
    if (selected >= 0) buttons[selected].setAttribute('aria-pressed', 'false');
    selected = index;
    if (selected >= 0) buttons[selected].setAttribute('aria-pressed', 'true');
  }

  function revealLinkedService() {
    const hash = view!.location.hash;
    if (!hash || !step) return;
    const index = items.findIndex(item => `#${item.id}` === hash);
    if (index < 0) return;
    select(index);
    center(index);
    // An offscreen, clipped card cannot reliably scroll via the native fragment.
    view!.requestAnimationFrame(() => viewport!.scrollIntoView({ block: 'start', inline: 'nearest' }));
  }

  function settle(momentum = 0) {
    target = Math.round((target + momentum) / step) * step;
    requestPaint();
  }

  root.dataset.serviceSlider = '';
  buttons.forEach((button, index) => {
    button.hidden = false;
    button.tabIndex = -1;
    button.setAttribute('aria-describedby', 'services-scroll-help');
    button.addEventListener('focus', () => {
      if (step && button.matches(':focus-visible')) {
        setTabStop(index);
        center(index);
      }
    });
    button.addEventListener('click', () => {
      if (!step || suppressClick) return;
      select(selected === index ? -1 : index);
      center(index);
    });

    const item = items[index];
    const image = item.querySelector<HTMLImageElement>('.service-card__illustration img');
    const failed = () => { item.dataset.artworkFailed = 'true'; };
    image?.addEventListener('error', failed);
    if (image?.complete && image.naturalWidth === 0) failed();
  });
  setTabStop(0);
  if (help) help.hidden = false;

  viewport.addEventListener('keydown', (event) => {
    const current = buttons.indexOf(event.target as HTMLButtonElement);
    if (!step || current < 0 || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    const next = wrap(current + (event.key === 'ArrowRight' ? 1 : -1), items.length);
    buttons[next].focus({ preventScroll: true });
    setTabStop(next);
    center(next);
  });

  viewport.addEventListener('pointerdown', (event) => {
    if (!step || !event.isPrimary || event.button !== 0) return;
    view.clearTimeout(wheelTimer);
    suppressClick = false;
    target = position;
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, start: position,
      lastX: event.clientX, lastTime: event.timeStamp, velocity: 0, moved: false };
  });
  viewport.addEventListener('pointermove', (event) => {
    if (drag?.id !== event.pointerId) return;
    const dx = event.clientX - drag.x;
    if (!drag.moved) {
      if (Math.abs(dx) < 7 || Math.abs(dx) < Math.abs(event.clientY - drag.y)) return;
      drag.moved = true;
      suppressClick = true;
      root.dataset.serviceDragging = '';
      viewport.setPointerCapture(event.pointerId);
    }
    drag.velocity = (drag.lastX - event.clientX) / Math.max(1, event.timeStamp - drag.lastTime);
    drag.lastX = event.clientX;
    drag.lastTime = event.timeStamp;
    target = drag.start - dx;
    requestPaint();
  });

  function endDrag(event: PointerEvent) {
    if (drag?.id !== event.pointerId) return;
    if (drag.moved) {
      const velocity = event.type === 'pointerup' && event.timeStamp - drag.lastTime < 80 ? drag.velocity : 0;
      const momentum = motion.matches ? 0 : Math.max(-step * .6, Math.min(step * .6, velocity * 120));
      settle(momentum);
    }
    drag = null;
    delete root.dataset.serviceDragging;
  }
  viewport.addEventListener('pointerup', endDrag);
  viewport.addEventListener('pointercancel', endDrag);
  viewport.addEventListener('lostpointercapture', (event) => {
    // Touch starts with implicit capture on the button, then moves to the viewport.
    if (event.target === viewport) endDrag(event);
  });
  viewport.addEventListener('pointerleave', event => {
    if (!drag?.moved) endDrag(event);
  });
  // Drag release must not activate a card. A fresh pointer press always clears the guard.
  viewport.addEventListener('click', (event) => {
    if (!suppressClick) return;
    suppressClick = false;
    if (event.detail === 0) return;
    event.stopPropagation();
    event.preventDefault();
  }, true);

  viewport.addEventListener('wheel', (event) => {
    if (!step || drag || event.ctrlKey) return;
    const horizontal = Math.abs(event.deltaX) > Math.abs(event.deltaY);
    if (!horizontal && !event.shiftKey) return;
    const delta = horizontal ? event.deltaX : event.deltaY;
    if (!delta) return;
    event.preventDefault();
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? step : 1;
    target += delta * unit;
    requestPaint();
    view.clearTimeout(wheelTimer);
    wheelTimer = view.setTimeout(() => settle(), 140);
  }, { passive: false });

  measure();
  revealLinkedService();
  view.addEventListener('hashchange', revealLinkedService);
  view.addEventListener('click', event => {
    if (event.defaultPrevented || event.button !== 0
      || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const link = (event.target as Element | null)?.closest<HTMLAnchorElement>('[data-hero-service]');
    // Following the same fragment twice still needs to restore its card.
    if (link?.hash === view.location.hash) revealLinkedService();
  });
  if (typeof view.ResizeObserver === 'function') new view.ResizeObserver(measure).observe(viewport);
  else view.addEventListener('resize', measure, { passive: true });
  motion.addEventListener('change', requestPaint);
}
