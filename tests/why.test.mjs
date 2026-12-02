import test from 'node:test';
import assert from 'node:assert/strict';
import { initWhySection } from '../src/scripts/why-section.ts';
import { whyBenefits } from '../src/data/whyBenefits.ts';
import { readFileSync } from 'node:fs';

// Exercise the production controller without a browser or image requests.
class NodeDouble extends EventTarget {
  dataset = {};
  attributes = new Map();
  hidden = false;
  inert = false;
  complete = false;
  naturalWidth = 0;
  setAttribute(name, value) { this.attributes.set(name, value); }
  getAttribute(name) { return this.attributes.get(name) ?? null; }
  removeAttribute(name) { this.attributes.delete(name); }
}

function fixture({ photos = false, cached = [], failed = [] } = {}) {
  const root = new NodeDouble();
  const media = new NodeDouble();
  const buttons = whyBenefits.map((benefit, index) => {
    const button = new NodeDouble();
    button.dataset.whyTrigger = benefit.id;
    button.setAttribute('aria-expanded', String(index === 0));
    return button;
  });
  const descriptions = whyBenefits.map((benefit) => {
    const description = new NodeDouble();
    description.dataset.whyDescription = benefit.id;
    return description;
  });
  const images = photos ? whyBenefits.map((benefit) => {
    const image = new NodeDouble();
    image.dataset.whyImage = benefit.id;
    image.complete = cached.includes(benefit.id) || failed.includes(benefit.id);
    image.naturalWidth = cached.includes(benefit.id) ? 734 : 0;
    return image;
  }) : [];
  root.querySelectorAll = (selector) => ({
    '[data-why-trigger]': buttons,
    '[data-why-description]': descriptions,
    '[data-why-image]': images,
  })[selector] ?? [];
  root.querySelector = (selector) => selector === '[data-why-media]' ? media : null;
  initWhySection(root);
  return { root, media, buttons, descriptions, images };
}

function select(view, index) { view.buttons[index].dispatchEvent(new Event('click')); }
function loaded(image) { image.naturalWidth = 734; image.dispatchEvent(new Event('load')); }
function expectPhoto(view, index) {
  view.images.forEach((image, item) => {
    assert.equal(image.dataset.visible, String(item === index));
    assert.equal(image.getAttribute('aria-hidden'), String(item !== index));
  });
  assert.equal(view.media.getAttribute('aria-hidden'), String(index === null));
}
function expectSelection(view, index) {
  assert.equal(view.root.dataset.activeBenefit, whyBenefits[index].id);
  assert.equal(view.buttons.filter((button) => button.getAttribute('aria-expanded') === 'true').length, 1);
  view.buttons.forEach((button, item) => {
    assert.equal(button.getAttribute('aria-expanded'), String(item === index));
    assert.equal(button.getAttribute('aria-disabled'), item === index ? 'true' : null);
  });
  view.descriptions.forEach((description, item) => {
    assert.equal(description.dataset.expanded, String(item === index));
    assert.equal(description.getAttribute('aria-hidden'), String(item !== index));
    assert.equal(description.inert, item !== index);
  });
}

test('Clear explanations starts selected and all three headings select exactly one description', () => {
  const view = fixture();
  expectSelection(view, 0);
  for (const index of [1, 2, 0, 2, 1]) {
    select(view, index);
    expectSelection(view, index);
    assert.equal(view.media.getAttribute('aria-hidden'), 'true');
  }
  assert.equal(view.images.length, 0);
});

test('the three benefits use the matching pre-cropped Figma compositions', () => {
  assert.deepEqual(whyBenefits.map(benefit => [benefit.id, benefit.image?.src]), [
    ['clear-explanations', '/export-image/why-clear-explanations.png'],
    ['organized-process', '/export-image/why-organized-process.png'],
    ['practical-recommendations', '/export-image/why-practical-recommendations.png'],
  ]);
  for (const { image } of whyBenefits) {
    assert.ok(image.alt.trim());
    assert.equal(image.width, 735);
    assert.equal(image.height, 495);
    assert.equal(image.crop, undefined);
    const png = readFileSync(new URL('../public' + image.src, import.meta.url));
    assert.equal(png.toString('ascii', 12, 16), 'IHDR');
    assert.equal(png.readUInt32BE(16), image.width);
    assert.equal(png.readUInt32BE(20), image.height);
  }
});

test('repeated activation never collapses the selected item and initialization is idempotent', () => {
  const view = fixture();
  select(view, 2);
  select(view, 2);
  initWhySection(view.root);
  expectSelection(view, 2);
  select(view, 1);
  expectSelection(view, 1);
});

test('separate component instances keep independent selections', () => {
  const first = fixture();
  const second = fixture();
  select(first, 1);
  expectSelection(first, 1);
  expectSelection(second, 0);
});

test('pending photos retain lazy-loading boxes and a stale load cannot replace the current selection', () => {
  const view = fixture({ photos: true });
  assert.ok(view.images.every((image) => !image.hidden));
  expectPhoto(view, null);
  select(view, 1);
  loaded(view.images[0]);
  expectPhoto(view, null);
  loaded(view.images[1]);
  expectPhoto(view, 1);
  assert.ok(view.images.every((image) => !image.hidden));
});

test('failed photos fall back to the frame and inactive photo failures do not hide a valid selection', () => {
  const view = fixture({ photos: true });
  loaded(view.images[0]);
  view.images[0].dispatchEvent(new Event('error'));
  assert.equal(view.images[0].hidden, true);
  expectPhoto(view, null);
  loaded(view.images[1]);
  select(view, 1);
  view.images[0].dispatchEvent(new Event('error'));
  assert.equal(view.images[1].hidden, false);
  expectPhoto(view, 1);
  select(view, 0);
  expectPhoto(view, null);
  loaded(view.images[0]);
  assert.equal(view.images[0].hidden, false);
  expectPhoto(view, 0);
});

test('cached photos display immediately for their matching selection', () => {
  const view = fixture({ photos: true, cached: [whyBenefits[0].id, whyBenefits[2].id] });
  assert.equal(view.images[0].hidden, false);
  expectPhoto(view, 0);
  select(view, 2);
  assert.equal(view.images[0].hidden, false, 'The outgoing layer stays mounted for its opacity transition');
  assert.equal(view.images[2].hidden, false);
  expectPhoto(view, 2);
  expectSelection(view, 2);
});

test('rapid switches expose only the latest ready photo and keep outgoing layers mounted for crossfades', () => {
  const view = fixture({ photos: true });
  loaded(view.images[0]);
  for (const index of [1, 2, 1, 2]) select(view, index);
  loaded(view.images[1]);
  expectPhoto(view, null);
  loaded(view.images[2]);
  expectPhoto(view, 2);
  loaded(view.images[0]);
  expectPhoto(view, 2);
  for (const index of [1, 0, 2, 0]) {
    select(view, index);
    expectPhoto(view, index);
    expectSelection(view, index);
    assert.ok(view.images.every(image => !image.hidden));
  }
  select(view, 0);
  expectPhoto(view, 0);
});

test('an already-failed cached image cannot expose alt text or a broken-image icon', () => {
  const view = fixture({ photos: true, failed: [whyBenefits[0].id] });
  assert.equal(view.images[0].hidden, true);
  expectPhoto(view, null);
});
