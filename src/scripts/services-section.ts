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
  const illustrations = items.map(item => item.querySelector<HTMLElement>('.service-card__illustration'));
  const help = root.querySelector<HTMLElement>('[data-service-help]');
  const controls = root.querySelector<HTMLElement>('[data-service-controls]');
  const previous = controls?.querySelector<HTMLButtonElement>('[data-service-previous]');
  const next = controls?.querySelector<HTMLButtonElement>('[data-service-next]');
  const count = controls?.querySelector<HTMLElement>('[data-service-count]');
  const status = controls?.querySelector<HTMLElement>('[data-service-status]');
  const view = root.ownerDocument.defaultView;
  if (!view || !viewport || !track || !controls || !previous || !next || !count || !status || buttons.length !== items.length
    || items.length < 3 || root.hasAttribute('data-service-slider')) return;

  const motion = view.matchMedia('(prefers-reduced-motion: reduce)');
  let width = 0;
  let step = 0;
  let leading = 0;
  let previewWidth = 0;
  let position = 0;
  let target = 0;
  let frame = 0;
  let previousFrame = 0;
  let wheelTimer = 0;
  let glide: { from: number; elapsed: number; duration: number } | null = null;
  let selected = -1;
  let featured = -1;
  let blankPreview = -1;
  let tabStop = -1;
  let suppressClick = false;
  let drag: { id: number; x: number; y: number; start: number; lastX: number; lastTime: number; velocity: number; moved: boolean } | null = null;
  let lifted: { illustration: HTMLElement; x: number; y: number } | null = null;

  function clearLift() {
    if (!lifted) return;
    delete lifted.illustration.dataset.serviceLift;
    lifted = null;
  }

  function isInsideIllustration(illustration: HTMLElement, x: number, y: number) {
    const bounds = illustration.getBoundingClientRect();
    return x >= bounds.left && x < bounds.right && y >= bounds.top && y < bounds.bottom;
  }

  function updateLift(event: PointerEvent) {
    // The full-card selection button stays above the artwork and owns pointer input.
    const illustration = illustrations[selected];
    if (!illustration || featured !== selected || event.target !== buttons[selected] || motion.matches
      || (event.pointerType !== 'mouse' && event.pointerType !== 'pen')
      || drag?.moved || wheelTimer || position !== target
      || !isInsideIllustration(illustration, event.clientX, event.clientY)) {
      clearLift();
      return;
    }
    if (lifted?.illustration !== illustration) {
      clearLift();
      illustration.dataset.serviceLift = '';
    }
    lifted = { illustration, x: event.clientX, y: event.clientY };
  }

  function setTabStop(index: number) {
    if (tabStop === index) return;
    buttons[index].tabIndex = 0;
    if (tabStop >= 0) buttons[tabStop].tabIndex = -1;
    tabStop = index;
  }

  function feature(index: number) {
    if (featured === index) return;
    clearLift();
    if (featured >= 0) delete items[featured].dataset.serviceFeatured;
    featured = index;
    if (featured >= 0) items[featured].dataset.serviceFeatured = '';
  }

  function paint() {
    const span = step * items.length;
    const offset = wrap(position, span);
    const driftLimit = Math.min(12, width * .015);
    const viewportWidth = width + 2 * leading;
    items.forEach((item, index) => {
      const base = index * step;
      const left = wrap(leading + base - offset + step, span) - step;
      item.style.setProperty('--service-slide-x', `${left - base}px`);
      const drift = Math.max(-driftLimit, Math.min(driftLimit, (leading - left) * .06));
      item.style.setProperty('--service-art-x', `${drift}px`);
      const visibleCenter = (Math.max(0, left) + Math.min(viewportWidth, left + width)) / 2;
      const previewX = Math.max(0, Math.min(width - previewWidth, visibleCenter - left - previewWidth / 2));
      item.style.setProperty('--service-preview-x', `${previewX}px`);
    });
    if (position === target && !drag && !wheelTimer && Math.abs(position - Math.round(position / step) * step) < .01) {
      feature(selected);
      const message = `${buttons[selected].getAttribute('aria-label')}, service ${count!.textContent}`;
      if (status!.textContent !== message) status!.textContent = message;
    }
    const middle = featured < 0 || drag?.moved ? wrap(Math.round(position / step), items.length) : -1;
    if (blankPreview !== middle) {
      if (blankPreview >= 0) delete items[blankPreview].dataset.servicePreviewBlank;
      blankPreview = middle;
      if (blankPreview >= 0) items[blankPreview].dataset.servicePreviewBlank = '';
    }
  }

  function requestPaint() {
    if (frame) return;
    frame = view!.requestAnimationFrame((time) => {
      frame = 0;
      const elapsed = previousFrame ? time - previousFrame : 16;
      if (motion.matches || drag?.moved) {
        position = target;
      } else if (glide) {
        glide.elapsed += elapsed;
        const progress = Math.min(1, glide.elapsed / glide.duration);
        position = target - (target - glide.from) * (1 - progress) ** 3;
      } else if (Math.abs(target - position) < .5) {
        position = target;
      } else {
        position += (target - position) * (1 - Math.exp(-Math.min(40, elapsed) / 72));
      }
      if (position === target) glide = null;
      paint();
      previousFrame = position === target ? 0 : time;
      if (position !== target) requestPaint();
    });
  }

  function glideTo(next: number) {
    const distance = Math.abs(next - position);
    target = next;
    if (motion.matches || distance < .5) {
      glide = null;
      position = target;
      paint();
      return;
    }
    feature(-1);
    glide = { from: position, elapsed: 0, duration: Math.min(420, Math.max(140, 420 * distance / step)) };
    requestPaint();
  }

  function measure() {
    const nextWidth = items[0].getBoundingClientRect().width;
    if (!nextWidth || !viewport!.clientWidth) return;
    const gap = parseFloat(view!.getComputedStyle(track!).columnGap) || 0;
    clearLift();
    const nextStep = nextWidth + gap;
    if (step && step !== nextStep) {
      position *= nextStep / step;
      target *= nextStep / step;
      if (glide) glide.from *= nextStep / step;
      if (drag) drag.start = target + drag.lastX - drag.x;
    }
    width = nextWidth;
    step = nextStep;
    leading = (viewport!.clientWidth - width) / 2;
    previewWidth = Math.max(0, Math.min(480, leading - gap));
    track!.style.setProperty('--service-preview-width', `${previewWidth}px`);
    paint();
  }

  function center(index: number, from = target) {
    const span = step * items.length;
    glideTo(index * step + Math.round((from - index * step) / span) * span);
  }

  function select(index: number) {
    if (selected === index) return;
    clearLift();
    if (selected >= 0) {
      buttons[selected].setAttribute('aria-pressed', 'false');
      delete items[selected].dataset.serviceSelected;
    }
    selected = index;
    buttons[index].setAttribute('aria-pressed', 'true');
    items[index].dataset.serviceSelected = '';
    count!.textContent = `${index + 1} of ${items.length}`;
    setTabStop(index);
  }

  function activate(index: number) {
    view!.clearTimeout(wheelTimer);
    wheelTimer = 0;
    select(index);
    center(index);
  }

  function revealLinkedService() {
    const hash = view!.location.hash;
    if (!hash || !step) return;
    const index = items.findIndex(item => `#${item.id}` === hash);
    if (index < 0) return;
    activate(index);
    // An offscreen, clipped card cannot reliably scroll via the native fragment.
    view!.requestAnimationFrame(() => viewport!.scrollIntoView({ block: 'start', inline: 'nearest' }));
  }

  function settle(momentum = 0) {
    const nearest = Math.round((target + momentum) / step);
    const index = wrap(nearest, items.length);
    const focused = root.ownerDocument.activeElement as HTMLButtonElement;
    const moveFocus = buttons.includes(focused) && focused.matches(':focus-visible');
    select(index);
    if (moveFocus) buttons[index].focus({ preventScroll: true });
    glideTo(nearest * step);
  }

  root.dataset.serviceSlider = 'initializing';
  buttons.forEach((button, index) => {
    button.hidden = false;
    button.tabIndex = -1;
    button.setAttribute('aria-describedby', 'services-scroll-help');
    button.addEventListener('focus', () => {
      if (step && selected !== index && button.matches(':focus-visible')) activate(index);
    });
    button.addEventListener('click', () => {
      if (!step || suppressClick) return;
      activate(index);
    });
  });
  select(0);
  if (help) help.hidden = false;
  controls.hidden = false;
  previous.addEventListener('click', () => {
    if (step) activate(wrap(selected - 1, items.length));
  });
  next.addEventListener('click', () => {
    if (step) activate(wrap(selected + 1, items.length));
  });

  viewport.addEventListener('keydown', (event) => {
    const current = buttons.indexOf(event.target as HTMLButtonElement);
    if (!step || current < 0 || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    const index = wrap(current + (event.key === 'ArrowRight' ? 1 : -1), items.length);
    activate(index);
    buttons[index].focus({ preventScroll: true });
  });

  viewport.addEventListener('pointerdown', (event) => {
    if (!step || !event.isPrimary || event.button !== 0) return;
    view.clearTimeout(wheelTimer);
    wheelTimer = 0;
    suppressClick = false;
    glide = null;
    target = position;
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, start: position,
      lastX: event.clientX, lastTime: event.timeStamp, velocity: 0, moved: false };
  });
  viewport.addEventListener('pointermove', (event) => {
    if (drag?.id !== event.pointerId) {
      updateLift(event);
      return;
    }
    const dx = event.clientX - drag.x;
    if (!drag.moved) {
      if (Math.abs(dx) < 7 || Math.abs(dx) < Math.abs(event.clientY - drag.y)) return;
      drag.moved = true;
      suppressClick = true;
      clearLift();
      if (!motion.matches) feature(-1);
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
    const completed = drag;
    drag = null;
    delete root.dataset.serviceDragging;
    if (completed.moved) {
      const velocity = event.type === 'pointerup' && event.timeStamp - completed.lastTime < 80 ? completed.velocity : 0;
      const momentum = motion.matches ? 0 : Math.max(-step * .6, Math.min(step * .6, velocity * 120));
      settle(momentum);
    } else if (featured !== selected) center(selected, position);
  }
  viewport.addEventListener('pointerup', endDrag);
  viewport.addEventListener('pointercancel', endDrag);
  viewport.addEventListener('pointercancel', clearLift);
  viewport.addEventListener('pointerover', updateLift);
  viewport.addEventListener('lostpointercapture', (event) => {
    // Touch starts with implicit capture on the button, then moves to the viewport.
    if (event.target === viewport) endDrag(event);
  });
  viewport.addEventListener('pointerleave', event => {
    clearLift();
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
    clearLift();
    if (!motion.matches) feature(-1);
    glide = null;
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? step : 1;
    target += delta * unit;
    requestPaint();
    view.clearTimeout(wheelTimer);
    wheelTimer = view.setTimeout(() => {
      wheelTimer = 0;
      settle();
    }, 140);
  }, { passive: false });

  measure();
  revealLinkedService();
  // Let the static grid become the carousel before enabling its visual transitions.
  view.requestAnimationFrame(() => view.requestAnimationFrame(() => { root.dataset.serviceSlider = ''; }));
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
  view.addEventListener('scroll', () => {
    if (lifted && !isInsideIllustration(lifted.illustration, lifted.x, lifted.y)) clearLift();
  }, { passive: true });
  view.addEventListener('blur', clearLift);
  motion.addEventListener('change', () => {
    clearLift();
    requestPaint();
  });
}
