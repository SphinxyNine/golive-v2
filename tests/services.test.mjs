import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { services, serviceArtworkGeometry } from '../src/data/services.ts';
import { initServicesSection } from '../src/scripts/services-section.ts';

test('all four services retain exact local artwork, icons, order, copy, and source geometry', () => {
  assert.deepEqual(services.map(s => s.id), ['branding', 'websites', 'funnels-and-digital-systems', 'creative-design']);
  assert.deepEqual(services.map(s => s.illustrationNode), ['33980:116', '33980:393', '33980:428', '33980:463']);
  assert.deepEqual(serviceArtworkGeometry, { width: 840, height: 361, frameWidth: 768, frameHeight: 249, frameX: 36, frameY: 34.7826 });
  for (const service of services) {
    assert.equal(service.tags.length, 3);
    for (const [src, width, height] of [[service.illustration, 840, 361], [service.icon, 56, 56]]) {
      const file = new URL('../public' + src, import.meta.url);
      assert.ok(statSync(file).size > 0);
      const svg = readFileSync(file, 'utf8').match(/<svg[^>]+>/)?.[0];
      assert.ok(svg.includes('width="' + width + '"'));
      assert.ok(svg.includes('height="' + height + '"'));
    }
  }
});

function slider(reducedMotion = true, hash = '') {
  const node = () => Object.assign(new EventTarget(), { dataset: {}, hidden: true });
  let railScrolls = 0;
  const viewport = Object.assign(node(), {
    clientWidth: 1440,
    setPointerCapture: () => {},
    scrollIntoView: () => { railScrolls++; },
  });
  const track = node();
  const help = node();
  const root = node();
  const frames = [];
  const timers = new Map();
  let timerId = 0;
  const motion = Object.assign(node(), { matches: reducedMotion });
  const view = Object.assign(node(), {
    location: { hash },
    matchMedia: () => motion,
    getComputedStyle: () => ({ columnGap: '24px' }),
    requestAnimationFrame: callback => frames.push(callback),
    setTimeout(callback) { timers.set(++timerId, callback); return timerId; },
    clearTimeout: id => timers.delete(id),
  });
  const document = { defaultView: view, activeElement: null };
  let width = 800;
  const cards = services.map(service => {
    const image = node();
    const button = Object.assign(node(), {
      pressed: 'false',
      setAttribute(name, value) { if (name === 'aria-pressed') this.pressed = value; },
      focus() { document.activeElement = this; this.dispatchEvent(new Event('focus')); },
      matches: () => true,
    });
    const style = new Map();
    const item = Object.assign(node(), {
      id: `service-${service.id}`,
      style: { setProperty: (name, value) => style.set(name, parseFloat(value)) },
      getBoundingClientRect: () => ({ width }),
      querySelector: selector => selector === '[data-service-select]' ? button : image,
    });
    return { item, image, button, style };
  });
  root.ownerDocument = document;
  root.hasAttribute = () => 'serviceSlider' in root.dataset;
  root.querySelectorAll = () => cards.map(({ item }) => item);
  root.querySelector = selector => ({
    '[data-service-viewport]': viewport, '[data-service-track]': track,
    '[data-service-help]': help,
  })[selector];
  initServicesSection(root);

  let time = 0;
  const flush = () => frames.splice(0).forEach(callback => callback(time += 16));
  const finish = () => {
    for (let i = 0; frames.length && i < 120; i++) flush();
    assert.equal(frames.length, 0, 'animation settles');
  };
  const dispatch = (type, fields) => {
    const event = new Event(type, { cancelable: true });
    for (const [key, value] of Object.entries(fields)) Object.defineProperty(event, key, { value });
    viewport.dispatchEvent(event);
    return event;
  };
  const position = index => cards[index].style.get('--service-slide-x') + index * (width + 24);
  return {
    cards, document, finish, flush, dispatch, position, motion,
    get railScrolls() { return railScrolls; },
    navigateTo(hash) {
      view.location.hash = hash;
      view.dispatchEvent(new Event('hashchange'));
      finish();
    },
    resize(viewportWidth, cardWidth) {
      width = cardWidth;
      viewport.clientWidth = viewportWidth;
      view.dispatchEvent(new Event('resize'));
    },
    finishWheel() { for (const callback of timers.values()) callback(); timers.clear(); finish(); },
  };
}

test('hero service links center and select the matching card, including direct entry', () => {
  const rail = slider(true, '#service-websites');
  rail.finish();
  assert.equal(rail.position(1), 320);
  assert.equal(rail.cards[1].button.pressed, 'true');
  rail.navigateTo('#service-funnels-and-digital-systems');
  assert.equal(rail.position(2), 320);
  assert.equal(rail.cards[1].button.pressed, 'false');
  assert.equal(rail.cards[2].button.pressed, 'true');
  assert.equal(rail.railScrolls, 2);
});

test('keyboard browsing wraps in both directions without selecting or adding tab stops', () => {
  const rail = slider();
  const key = (index, key) => rail.dispatch('keydown', { key, target: rail.cards[index].button });
  assert.equal(rail.position(0), 320);
  assert.equal(rail.position(3), -504);
  assert.ok(key(0, 'ArrowLeft').defaultPrevented);
  rail.finish();
  assert.equal(rail.position(3), 320);
  assert.equal(rail.document.activeElement, rail.cards[3].button);
  assert.deepEqual(rail.cards.map(({ button }) => button.tabIndex), [-1, -1, -1, 0]);
  key(3, 'ArrowRight'); rail.finish();
  assert.equal(rail.position(0), 320);
  assert.ok(rail.cards.every(({ button }) => button.pressed === 'false'));
  assert.equal(key(0, 'ArrowDown').defaultPrevented, false);
});

test('click selection persists independently of navigation and transfers or toggles off', () => {
  const rail = slider(false);
  const click = index => rail.cards[index].button.dispatchEvent(new Event('click'));
  click(1); rail.flush();
  assert.notEqual(rail.position(1), 320, 'normal motion glides');
  rail.motion.matches = true;
  rail.motion.dispatchEvent(new Event('change'));
  rail.flush();
  assert.equal(rail.position(1), 320, 'reduced motion completes movement immediately');
  assert.equal(rail.cards[1].button.pressed, 'true');
  click(2); rail.finish();
  assert.equal(rail.cards[1].button.pressed, 'false');
  assert.equal(rail.cards[2].button.pressed, 'true');
  click(2); rail.finish();
  assert.ok(rail.cards.every(({ button }) => button.pressed === 'false'));
});

test('dragging advances the rail and suppresses the click from pointer release', () => {
  const rail = slider();
  const pointer = (type, clientX, timeStamp) => rail.dispatch(type, {
    clientX, clientY: 150, timeStamp, pointerId: 1, isPrimary: true, button: 0,
  });
  pointer('pointerdown', 1000, 0);
  pointer('pointermove', 470, 120);
  rail.flush();
  assert.equal(rail.position(1), 614);
  assert.equal(rail.cards[1].style.get('--service-art-x'), -12);
  rail.dispatch('lostpointercapture', { pointerId: 1, target: rail.cards[0].button });
  pointer('pointermove', 400, 132);
  rail.flush();
  assert.equal(rail.position(1), 544, 'the drag survives transfer of implicit touch capture');
  pointer('pointerup', 400, 140);
  assert.ok(rail.dispatch('click', { detail: 1 }).defaultPrevented);
  rail.finish();
  assert.equal(rail.position(1), 320);
});

test('preserves vertical page scroll and keeps the current service centered on resize', () => {
  const rail = slider();
  const wheel = (deltaX, deltaY) => rail.dispatch('wheel', { deltaX, deltaY, deltaMode: 0 });
  assert.equal(wheel(0, 900).defaultPrevented, false);
  assert.ok(wheel(825, 0).defaultPrevented);
  rail.finishWheel();
  assert.equal(rail.position(1), 320);
  rail.resize(390, 318);
  assert.equal(rail.position(1), 36);
  assert.equal(rail.cards[1].button.tabIndex, 0);
});

test('uses the original icon when the illustration fails', () => {
  const rail = slider();
  rail.cards[0].image.dispatchEvent(new Event('error'));
  assert.equal(rail.cards[0].item.dataset.artworkFailed, 'true');
});
