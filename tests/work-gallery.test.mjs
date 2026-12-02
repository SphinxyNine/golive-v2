import test from 'node:test';
import assert from 'node:assert/strict';
import { statSync } from 'node:fs';
import { workProjects } from '../src/data/workProjects.ts';
import { initWorkGallery } from '../src/scripts/work-gallery.ts';

class ElementDouble extends EventTarget {
  dataset = {};
  attributes = new Map();
  hidden = true;
  textContent = '';
  setAttribute(name, value) { this.attributes.set(name, value); }
  getAttribute(name) { return this.attributes.get(name) ?? null; }
  removeAttribute(name) { this.attributes.delete(name); }
  click() { this.dispatchEvent(new Event('click')); }
}

function gallery(project) {
  const root = new ElementDouble();
  const controls = new ElementDouble();
  const previous = new ElementDouble();
  const next = new ElementDouble();
  const counter = new ElementDouble();
  const announcement = new ElementDouble();
  const slides = project.slides.map(({ alt }, index) => {
    const slide = new ElementDouble();
    slide.dataset.active = String(index === 0);
    slide.setAttribute('aria-label', alt);
    if (index > 0) slide.setAttribute('aria-hidden', 'true');
    return slide;
  });
  const rootNodes = new Map([
    ['[data-work-controls]', controls], ['[data-work-counter]', counter], ['[data-work-announcement]', announcement],
  ]);
  const controlNodes = new Map([['[data-work-previous]', previous], ['[data-work-next]', next]]);
  root.querySelectorAll = () => slides;
  root.querySelector = (selector) => rootNodes.get(selector);
  controls.querySelector = (selector) => controlNodes.get(selector);
  previous.setAttribute('aria-disabled', 'true');
  counter.textContent = '01 / 05';
  initWorkGallery(root);
  return { root, controls, previous, next, slides, counter, announcement };
}

test('the two galleries use five slides each and the 13 local Figma layers', () => {
  assert.deepEqual(workProjects.map(({ id, slides }) => [id, slides.length]), [
    ['guesthouse-coffee', 5], ['airbridge-freight', 5],
  ]);
  const assets = new Set(workProjects.flatMap(({ slides }) => slides.flatMap(({ layers }) => layers.flatMap(({ images }) => images))));
  assert.equal(assets.size, 13);
  for (const asset of assets) {
    assert.ok(statSync(new URL(`../public/assets/figma/${asset}.webp`, import.meta.url)).size > 0);
  }
});

test('controls advance one gallery at a time, retain endpoints and expose the current slide', () => {
  const coffee = gallery(workProjects[0]);
  const freight = gallery(workProjects[1]);
  assert.equal(coffee.controls.hidden, false);
  initWorkGallery(coffee.root);
  coffee.previous.click();
  assert.equal(coffee.counter.textContent, '01 / 05');
  for (let index = 1; index < 5; index++) {
    coffee.next.click();
    assert.equal(coffee.counter.textContent, `0${index + 1} / 05`);
    assert.deepEqual(coffee.slides.filter((slide) => slide.getAttribute('aria-hidden') === null), [coffee.slides[index]]);
    assert.equal(coffee.announcement.textContent, `Image ${index + 1} of 5. ${workProjects[0].slides[index].alt}`);
  }
  assert.equal(coffee.next.getAttribute('aria-disabled'), 'true');
  coffee.next.click();
  assert.equal(coffee.counter.textContent, '05 / 05');
  coffee.previous.click();
  assert.equal(coffee.counter.textContent, '04 / 05');
  assert.equal(coffee.next.getAttribute('aria-disabled'), 'false');
  assert.equal(freight.counter.textContent, '01 / 05');
});
