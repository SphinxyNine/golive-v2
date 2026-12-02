import test from 'node:test';
import assert from 'node:assert/strict';
import { initWaysHighlight } from '../src/scripts/ways-highlight.ts';

// DOM doubles exercise the production controller; they do not verify layout.
class NodeDouble extends EventTarget {
  dataset = {};
  parent = null;
  interactive = false;
  visibleFocus = false;
  contains(node) {
    for (let current = node; current; current = current.parent) if (current === this) return true;
    return false;
  }
  closest() {
    for (let current = this; current; current = current.parent) if (current.interactive) return current;
    return null;
  }
  matches() { return this.visibleFocus; }
}

function fixture({ finePointer = true } = {}) {
  const media = Object.assign(new EventTarget(), { matches: finePointer });
  const document = Object.assign(new NodeDouble(), { activeElement: null });
  const root = Object.assign(new NodeDouble(), { ownerDocument: document, parent: document });
  const outside = Object.assign(new NodeDouble(), { parent: document });
  const rows = Array.from({ length: 3 }, (_, i) => Object.assign(new NodeDouble(), {
    parent: root, dataset: { waysRow: String(i), waysState: 'neutral' },
  }));
  const controls = rows.map(row => Object.assign(new NodeDouble(), { parent: row, interactive: true }));
  const labels = controls.map(control => Object.assign(new NodeDouble(), { parent: control }));
  rows.forEach((row, i) => {
    row.querySelector = selector => selector === '.ways-row__action .action-button' ? controls[i] : null;
  });
  root.querySelectorAll = () => rows;
  const savedWindow = globalThis.window;
  const savedFrame = globalThis.requestAnimationFrame;
  globalThis.window = { matchMedia: () => media };
  globalThis.requestAnimationFrame = callback => { callback(); return 0; };
  initWaysHighlight(root);
  globalThis.window = savedWindow;
  return {
    root, rows, controls, labels, outside, media, document,
    cleanup() { globalThis.requestAnimationFrame = savedFrame; },
  };
}

function fire(target, type, properties = {}) {
  const event = Object.assign(new Event(type, { cancelable: true }), properties);
  Object.defineProperty(event, 'target', { value: target });
  const bubbles = !['pointerenter', 'pointerleave'].includes(type);
  for (let current = target; current; current = bubbles ? current.parent : null) current.dispatchEvent(event);
  return event;
}
function pointer(target, type, pointerType = 'mouse', properties = {}) {
  return fire(target, type, { pointerType, pointerId: 1, clientX: 0, clientY: 0, ...properties });
}
function tap(target) {
  pointer(target, 'pointerdown', 'touch');
  return fire(target, 'click', { detail: 1, pointerType: 'touch' });
}
function expectState(view, index = null, state = 'neutral') {
  assert.deepEqual(view.rows.map(row => row.dataset.waysState),
    view.rows.map((_, item) => item === index ? state : 'neutral'));
}
function focus(view, index, visible = true) {
  view.document.activeElement = view.controls[index];
  view.controls.forEach((control, item) => { control.visibleFocus = item === index && visible; });
  fire(view.controls[index], 'focusin');
}
async function blur(view) {
  const previous = view.document.activeElement;
  view.document.activeElement = null;
  fire(previous ?? view.root, 'focusout');
  await Promise.resolve();
}

test('every card follows neutral → preview → full → preview → neutral without a default selection', t => {
  const view = fixture();
  t.after(view.cleanup);
  expectState(view);
  for (const index of [0, 1, 2, 1, 0]) {
    pointer(view.rows[index], 'pointerenter');
    expectState(view, index, 'preview');
    pointer(view.controls[index], 'pointerenter');
    expectState(view, index, 'full');
    pointer(view.controls[index], 'pointerleave');
    expectState(view, index, 'preview');
    pointer(view.rows[index], 'pointerleave');
    expectState(view);
  }
});

test('direct CTA entry works and stale exits do not erase the next hovered card', t => {
  const view = fixture();
  t.after(view.cleanup);
  pointer(view.controls[0], 'pointerenter');
  expectState(view, 0, 'full');
  pointer(view.rows[2], 'pointerenter');
  pointer(view.controls[2], 'pointerenter');
  pointer(view.controls[0], 'pointerleave');
  pointer(view.rows[0], 'pointerleave');
  expectState(view, 2, 'full');
  pointer(view.controls[2], 'pointerleave');
  expectState(view, 2, 'preview');
  pointer(view.rows[2], 'pointerleave');
  expectState(view);
});

test('pointer stages take priority over keyboard focus, then restore focused CTA full state', async t => {
  const view = fixture();
  t.after(view.cleanup);
  focus(view, 2);
  expectState(view, 2, 'full');
  pointer(view.rows[1], 'pointerenter');
  expectState(view, 1, 'preview');
  pointer(view.controls[1], 'pointerenter');
  expectState(view, 1, 'full');
  pointer(view.controls[1], 'pointerleave');
  expectState(view, 1, 'preview');
  pointer(view.rows[1], 'pointerleave');
  expectState(view, 2, 'full');
  await blur(view);
  expectState(view);
  focus(view, 0, false);
  expectState(view);
  view.document.activeElement = view.outside;
  view.outside.visibleFocus = true;
  fire(view.root, 'focusin');
  expectState(view);
});

test('touch card taps toggle preview, transfer it to another card, and outside taps dismiss', t => {
  const view = fixture({ finePointer: false });
  t.after(view.cleanup);
  pointer(view.rows[0], 'pointerenter', 'touch');
  expectState(view);
  tap(view.rows[0]);
  expectState(view, 0, 'preview');
  tap(view.rows[1]);
  expectState(view, 1, 'preview');
  tap(view.rows[1]);
  expectState(view);
  tap(view.rows[2]);
  expectState(view, 2, 'preview');
  tap(view.outside);
  expectState(view);
});

test('CTA labels and keyboard activation retain native clicks without selecting their card', t => {
  const view = fixture({ finePointer: false });
  t.after(view.cleanup);
  const direct = tap(view.labels[1]);
  assert.equal(direct.defaultPrevented, false);
  expectState(view);
  tap(view.rows[0]);
  const selected = tap(view.labels[2]);
  assert.equal(selected.defaultPrevented, false);
  expectState(view, 0, 'preview');
  const keyboard = fire(view.controls[2], 'click', { detail: 0 });
  assert.equal(keyboard.defaultPrevented, false);
  expectState(view, 0, 'preview');
});

test('scrolling, cancelled touch gestures, and synthetic keyboard clicks do not select cards', t => {
  const view = fixture({ finePointer: false });
  t.after(view.cleanup);
  pointer(view.rows[0], 'pointerdown', 'touch');
  pointer(view.rows[0], 'pointermove', 'touch', { clientY: 40 });
  fire(view.rows[0], 'click', { detail: 1 });
  expectState(view);
  pointer(view.rows[1], 'pointerdown', 'touch');
  pointer(view.rows[1], 'pointercancel', 'touch');
  fire(view.rows[1], 'click', { detail: 1 });
  expectState(view);
  pointer(view.rows[2], 'pointerdown', 'touch');
  fire(view.rows[2], 'click', { detail: 0 });
  expectState(view);
});

test('coarse pointers cannot hover; keyboard focus temporarily overrides touch selection', async t => {
  const view = fixture({ finePointer: false });
  t.after(view.cleanup);
  pointer(view.rows[1], 'pointerenter');
  pointer(view.controls[1], 'pointerenter');
  expectState(view);
  tap(view.rows[0]);
  focus(view, 2);
  expectState(view, 2, 'full');
  await blur(view);
  expectState(view, 0, 'preview');
  view.media.matches = true;
  view.media.dispatchEvent(new Event('change'));
  expectState(view);
});

test('touch clears emulated hover and pointer cancellation restores the remaining input state', t => {
  const view = fixture();
  t.after(view.cleanup);
  pointer(view.controls[2], 'pointerenter');
  expectState(view, 2, 'full');
  pointer(view.rows[1], 'pointerdown', 'touch');
  expectState(view);
  fire(view.rows[1], 'click', { detail: 1 });
  expectState(view, 1, 'preview');
  pointer(view.rows[0], 'pointerenter');
  expectState(view, 0, 'preview');
  pointer(view.rows[0], 'pointercancel');
  expectState(view, 1, 'preview');
  pointer(view.controls[2], 'pointerenter');
  pointer(view.controls[2], 'pointercancel');
  expectState(view, 1, 'preview');
});

test('initialization is idempotent and media changes clear transient and touch states', t => {
  const view = fixture();
  t.after(view.cleanup);
  initWaysHighlight(view.root);
  tap(view.rows[0]);
  expectState(view, 0, 'preview');
  pointer(view.controls[1], 'pointerenter');
  expectState(view, 1, 'full');
  initWaysHighlight(view.root);
  expectState(view, 1, 'full');
  view.media.matches = false;
  view.media.dispatchEvent(new Event('change'));
  expectState(view);
});
