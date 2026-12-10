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
    const illustration = readFileSync(new URL('../public' + service.illustration, import.meta.url), 'utf8');
    const peekId = `service-${service.id}-peek`;
    assert.ok(illustration.includes(`<g id="${peekId}">`));
    assert.equal(illustration.match(/data-service-peek\b/g)?.length, 1);
    assert.ok(illustration.includes(`<use href="#${peekId}"`));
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
  const track = Object.assign(node(), { style: { setProperty() {} } });
  const help = node();
  const previous = node();
  const next = node();
  const count = node();
  const status = node();
  const controls = Object.assign(node(), {
    querySelector: selector => ({
      '[data-service-previous]': previous, '[data-service-next]': next,
      '[data-service-count]': count, '[data-service-status]': status,
    })[selector],
  });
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
    const illustration = Object.assign(node(), {
      getBoundingClientRect: () => ({ left: 352, top: 180, right: 1088, bottom: 419 }),
    });
    const button = Object.assign(node(), {
      pressed: 'false',
      getAttribute: name => name === 'aria-label' ? service.title : null,
      setAttribute(name, value) { if (name === 'aria-pressed') this.pressed = value; },
      focus() { document.activeElement = this; this.dispatchEvent(new Event('focus')); },
      matches: () => true,
    });
    const style = new Map();
    const item = Object.assign(node(), {
      id: `service-${service.id}`,
      style: { setProperty: (name, value) => style.set(name, parseFloat(value)) },
      getBoundingClientRect: () => ({ width }),
      querySelector: selector => selector === '[data-service-select]' ? button : illustration,
    });
    return { item, illustration, button, style };
  });
  root.ownerDocument = document;
  root.hasAttribute = () => 'serviceSlider' in root.dataset;
  root.querySelectorAll = () => cards.map(({ item }) => item);
  root.querySelector = selector => ({
    '[data-service-viewport]': viewport, '[data-service-track]': track,
    '[data-service-help]': help, '[data-service-controls]': controls,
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
    cards, document, finish, flush, dispatch, position, motion, controls, previous, next, count, status,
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

test('keyboard browsing wraps and selects without adding tab stops', () => {
  const rail = slider();
  const key = (index, key) => rail.dispatch('keydown', { key, target: rail.cards[index].button });
  assert.equal(rail.position(0), 320);
  assert.equal(rail.position(3), -504);
  assert.ok(key(0, 'ArrowLeft').defaultPrevented);
  rail.finish();
  assert.equal(rail.position(3), 320);
  assert.equal(rail.document.activeElement, rail.cards[3].button);
  assert.equal(rail.cards[3].button.pressed, 'true');
  assert.deepEqual(rail.cards.map(({ button }) => button.tabIndex), [-1, -1, -1, 0]);
  key(3, 'ArrowRight'); rail.finish();
  assert.equal(rail.position(0), 320);
  assert.deepEqual(rail.cards.map(({ button }) => button.pressed), ['true', 'false', 'false', 'false']);
  assert.equal(key(0, 'ArrowDown').defaultPrevented, false);
});

test('clicking a preview selects it and clicking the active card keeps its details open', () => {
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
  assert.equal(rail.cards[2].button.pressed, 'true');
  assert.equal(rail.cards.filter(({ item }) => 'serviceSelected' in item.dataset).length, 1);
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
  assert.equal(rail.cards[1].button.pressed, 'true');
});

test('preserves vertical page scroll and keeps the current service centered on resize', () => {
  const rail = slider();
  const wheel = (deltaX, deltaY) => rail.dispatch('wheel', { deltaX, deltaY, deltaMode: 0 });
  assert.equal(wheel(0, 900).defaultPrevented, false);
  assert.ok(wheel(825, 0).defaultPrevented);
  rail.finishWheel();
  assert.equal(rail.position(1), 320);
  assert.equal(rail.cards[1].button.pressed, 'true');
  rail.resize(390, 318);
  assert.equal(rail.position(1), 36);
  assert.equal(rail.cards[1].button.tabIndex, 0);
});

test('previous and next buttons wrap and announce the settled selection without moving focus', () => {
  const rail = slider(false);
  assert.equal(rail.controls.hidden, false);
  assert.equal(rail.count.textContent, '1 of 4');
  assert.equal(rail.status.textContent, 'Branding, service 1 of 4');
  rail.document.activeElement = rail.previous;
  rail.previous.dispatchEvent(new Event('click'));
  assert.equal(rail.status.textContent, 'Branding, service 1 of 4', 'announcement waits for the movement');
  rail.finish();
  assert.equal(rail.document.activeElement, rail.previous);
  assert.equal(rail.count.textContent, '4 of 4');
  assert.equal(rail.status.textContent, 'Creative Design, service 4 of 4');
  rail.next.dispatchEvent(new Event('click'));
  rail.next.dispatchEvent(new Event('click'));
  rail.finish();
  assert.equal(rail.position(1), 320);
  assert.equal(rail.status.textContent, 'Websites, service 2 of 4');
});

test('the full illustration appears only when the final selection centers', () => {
  const rail = slider(false);
  const featured = () => rail.cards.findIndex(({ item }) => 'serviceFeatured' in item.dataset);
  assert.equal(featured(), 0);
  rail.next.dispatchEvent(new Event('click'));
  assert.equal(rail.count.textContent, '2 of 4');
  assert.equal(featured(), -1);
  for (let i = 0; i < 12; i++) rail.flush();
  assert.equal(featured(), -1);
  const position = rail.position(0);
  rail.previous.dispatchEvent(new Event('click'));
  assert.equal(rail.position(0), position, 'the reversal starts from the current position');
  rail.flush();
  assert.ok(rail.position(0) > position);
  assert.equal(featured(), -1);
  rail.finish();
  assert.equal(featured(), 0);
  assert.equal(rail.position(0), 320);
});

test('returning a drag to its starting card restores the full illustration', () => {
  const rail = slider(false);
  const [branding] = rail.cards;
  const isFeatured = () => 'serviceFeatured' in branding.item.dataset;
  const pointer = (type, x, timeStamp) => rail.dispatch(type, {
    target: branding.button, clientX: x, clientY: 200, pointerType: 'mouse',
    pointerId: 1, isPrimary: true, button: 0, timeStamp,
  });
  pointer('pointerdown', 500, 0);
  pointer('pointermove', 460, 120);
  rail.flush();
  assert.equal(isFeatured(), false);
  pointer('pointerup', 460, 250);
  assert.equal(isFeatured(), false);
  rail.finish();
  assert.equal(isFeatured(), true);
  rail.next.dispatchEvent(new Event('click'));
  rail.flush();
  pointer('pointerdown', 470, 300);
  pointer('pointercancel', 470, 310);
  rail.finish();
  assert.ok('serviceFeatured' in rail.cards[1].item.dataset, 'canceling a press during the glide restores the selected card');
});

test('only lifts the selected illustration under a hovering pointer', () => {
  const rail = slider(false);
  const [branding, websites] = rail.cards;
  const move = (card, y, pointerType = 'mouse') => rail.dispatch('pointermove', {
    target: card.button, clientX: 500, clientY: y, pointerType, pointerId: 1,
  });
  const isLifted = card => 'serviceLift' in card.illustration.dataset;
  move(branding, 200);
  assert.equal(isLifted(branding), true);
  move(branding, 420);
  assert.equal(isLifted(branding), false);
  move(websites, 200);
  move(branding, 200, 'touch');
  assert.equal(rail.cards.some(isLifted), false);
  move(branding, 200);
  rail.next.dispatchEvent(new Event('click'));
  move(websites, 200);
  assert.equal(rail.cards.some(isLifted), false, 'artwork stays at rest while the carousel slides');
  rail.finish();
  move(websites, 200);
  assert.equal(isLifted(websites), true);
  rail.motion.matches = true;
  rail.motion.dispatchEvent(new Event('change'));
  move(websites, 200);
  assert.equal(isLifted(websites), false);
});

test('restores the illustration when the user leaves or starts dragging', () => {
  const rail = slider(false);
  const [branding] = rail.cards;
  const pointer = (type, x) => rail.dispatch(type, {
    target: branding.button, clientX: x, clientY: 200, pointerType: 'mouse',
    pointerId: 1, isPrimary: true, button: 0,
  });
  pointer('pointerover', 500);
  assert.ok('serviceLift' in branding.illustration.dataset);
  pointer('pointerleave', 1100);
  assert.ok(!('serviceLift' in branding.illustration.dataset));
  pointer('pointerover', 500);
  pointer('pointerdown', 500);
  pointer('pointermove', 470);
  assert.ok(!('serviceLift' in branding.illustration.dataset));
});
