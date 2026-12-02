export function initWhySection(root: HTMLElement) {
  if (root.dataset.whyReady) return;
  const buttons = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-why-trigger]'));
  const descriptions = Array.from(root.querySelectorAll<HTMLElement>('[data-why-description]'));
  const images = Array.from(root.querySelectorAll<HTMLImageElement>('[data-why-image]'));
  const media = root.querySelector<HTMLElement>('[data-why-media]');
  if (!buttons.length || !media) return;
  root.dataset.whyReady = 'true';
  let activeId = buttons.find((button) => button.getAttribute('aria-expanded') === 'true')?.dataset.whyTrigger ?? buttons[0].dataset.whyTrigger;
  const readyImages = new WeakSet<HTMLImageElement>();

  function renderMedia() {
    // A pending or failed image leaves the plain frame visible, without alt-text flashes.
    const visible = images.find((image) => image.dataset.whyImage === activeId && readyImages.has(image));
    // Opacity preserves each lazy image's layout box and permits a crossfade.
    // Only failed images use hidden, so broken-image icons never flash.
    images.forEach((image) => {
      const selected = image === visible;
      image.dataset.visible = String(selected);
      image.setAttribute('aria-hidden', String(!selected));
    });
    media!.setAttribute('aria-hidden', String(!visible));
  }

  function renderSelection() {
    root.dataset.activeBenefit = activeId;
    buttons.forEach((button) => {
      const selected = button.dataset.whyTrigger === activeId;
      button.setAttribute('aria-expanded', String(selected));
      // The selected item stays open; aria-disabled communicates that it cannot collapse.
      if (selected) button.setAttribute('aria-disabled', 'true');
      else button.removeAttribute('aria-disabled');
    });
    descriptions.forEach((description) => {
      const selected = description.dataset.whyDescription === activeId;
      description.dataset.expanded = String(selected);
      description.setAttribute('aria-hidden', String(!selected));
      description.inert = !selected;
    });
    renderMedia();
  }

  images.forEach((image) => {
    image.addEventListener('load', () => {
      if (image.naturalWidth > 0) {
        readyImages.add(image);
        image.hidden = false;
      }
      renderMedia();
    });
    image.addEventListener('error', () => {
      readyImages.delete(image);
      image.hidden = true;
      renderMedia();
    });
    if (image.complete) {
      if (image.naturalWidth > 0) {
        readyImages.add(image);
        image.hidden = false;
      } else image.hidden = true;
    }
  });

  buttons.forEach((button) => {
    // Native buttons supply Enter/Space activation and retain keyboard focus.
    button.addEventListener('click', () => {
      if (button.dataset.whyTrigger === activeId) return;
      activeId = button.dataset.whyTrigger;
      renderSelection();
    });
  });
  renderSelection();
}
