type WaysState = 'neutral' | 'preview' | 'full';

/** Cosmetic row states; links and inquiry selection retain their native behavior. */
export function initWaysHighlight(root: HTMLElement) {
  if (root.dataset.waysReady === 'true') return;
  const rows = Array.from(root.querySelectorAll<HTMLElement>('[data-ways-row]'));
  if (!rows.length) return;
  root.dataset.waysReady = 'true';
  const entries = rows.map((row) => ({
    row,
    action: row.querySelector<HTMLElement>('.ways-row__action .action-button'),
  }));

  const hoverPointer = window.matchMedia('(hover: hover) and (pointer: fine)');
  let hoveredRow: HTMLElement | null = null;
  let hoveredActionRow: HTMLElement | null = null;
  let touchSelected: HTMLElement | null = null;
  let touchGesture: { id: number; x: number; y: number; valid: boolean } | null = null;

  function render() {
    const focused = root.ownerDocument.activeElement;
    const focusedRow = focused?.matches(':focus-visible')
      ? entries.find(({ action }) => action === focused)?.row
      : undefined;
    const engaged = hoveredRow ?? focusedRow ?? touchSelected;
    const state: WaysState = hoveredRow
      ? hoveredActionRow === hoveredRow ? 'full' : 'preview'
      : focusedRow ? 'full' : touchSelected ? 'preview' : 'neutral';
    rows.forEach((row) => {
      row.dataset.waysState = row === engaged ? state : 'neutral';
    });
  }

  entries.forEach(({ row, action }) => {
    row.addEventListener('pointerenter', (event) => {
      if (!hoverPointer.matches || event.pointerType === 'touch') return;
      hoveredRow = row;
      if (hoveredActionRow !== row) hoveredActionRow = null;
      render();
    });
    row.addEventListener('pointerleave', () => {
      if (hoveredRow !== row) return;
      hoveredRow = null;
      hoveredActionRow = null;
      render();
    });
    row.addEventListener('pointercancel', () => {
      if (hoveredRow !== row) return;
      hoveredRow = null;
      hoveredActionRow = null;
      render();
    });
    action?.addEventListener('pointerenter', (event) => {
      if (!hoverPointer.matches || event.pointerType === 'touch') return;
      hoveredRow = row;
      hoveredActionRow = row;
      render();
    });
    action?.addEventListener('pointerleave', () => {
      if (hoveredActionRow !== row) return;
      hoveredActionRow = null;
      render();
    });
    action?.addEventListener('pointercancel', () => {
      if (hoveredActionRow !== row) return;
      hoveredActionRow = null;
      hoveredRow = null;
      render();
    });
  });
  root.addEventListener('focusin', render);
  root.addEventListener('focusout', () => queueMicrotask(render));
  // Focus visibility can change after the browser processes the input event.
  root.addEventListener('keydown', () => requestAnimationFrame(render));
  root.ownerDocument.addEventListener('pointerdown', (event) => {
    touchGesture = event.pointerType === 'touch'
      ? { id: event.pointerId, x: event.clientX, y: event.clientY, valid: true }
      : null;
    if (event.pointerType === 'touch') {
      hoveredRow = null;
      hoveredActionRow = null;
    }
    if (!root.contains(event.target as Node)) touchSelected = null;
    requestAnimationFrame(render);
  });
  root.ownerDocument.addEventListener('pointermove', (event) => {
    if (touchGesture?.id === event.pointerId
      && Math.hypot(event.clientX - touchGesture.x, event.clientY - touchGesture.y) > 10) {
      touchGesture.valid = false;
    }
  });
  root.ownerDocument.addEventListener('pointercancel', (event) => {
    if (touchGesture?.id === event.pointerId) touchGesture.valid = false;
  });
  root.ownerDocument.addEventListener('click', (event) => {
    // Native clicks avoid selecting during a scroll; the gesture guard also
    // rejects cancelled/moved touches and ignores keyboard-generated clicks.
    if (!touchGesture?.valid || event.detail === 0) return;
    touchGesture = null;
    const target = event.target as Element | null;
    if (!target || typeof target.closest !== 'function' || !root.contains(target)) return;
    if (target.closest('a, button, input, select, textarea, label, [role="button"]')) return;
    const tapped = rows.find((row) => row.contains(target));
    if (!tapped) return;
    touchSelected = touchSelected === tapped ? null : tapped;
    render();
  });
  hoverPointer.addEventListener('change', () => {
    hoveredRow = null;
    hoveredActionRow = null;
    touchSelected = null;
    touchGesture = null;
    render();
  });
  render();
}
