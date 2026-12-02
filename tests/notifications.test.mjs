import test from 'node:test';
import assert from 'node:assert/strict';
import { createNotificationStore } from '../src/lib/notifications.ts';
import { initNotifications } from '../src/scripts/notifications.ts';

test('all feedback variants have readable defaults and important messages do not expire', () => {
  for (const type of ['success', 'error', 'warning', 'info', 'loading']) {
    const store = createNotificationStore();
    store.show({ type, title: 'Test notification' });
    const [item] = store.snapshot();
    assert.equal(item.type, type);
    assert.equal(item.duration, ['success', 'info'].includes(type) ? 7000 : 0);
  }
});

test('loading changes to a real outcome in place rather than stacking messages', () => {
  const store = createNotificationStore();
  store.show({ id: 'submission', type: 'loading', title: 'Sending' });
  store.show({ id: 'submission', type: 'error', title: 'Please try again', message: 'Network unavailable.' });
  assert.equal(store.snapshot().length, 1);
  assert.equal(store.snapshot()[0].type, 'error');
  assert.equal(store.snapshot()[0].revision, 2);
  store.show({ id: 'submission', type: 'success', title: 'Request accepted' });
  assert.equal(store.snapshot()[0].duration, 7000);
});

test('only three notifications are visible and queued updates retain their latest state', () => {
  const store = createNotificationStore();
  const ids = Array.from({ length: 4 }, (_, i) => store.show({ type: 'loading', title: String(i) }));
  assert.equal(store.snapshot().length, 3);
  store.show({ id: ids[3], type: 'success', title: 'Completed while queued' });
  store.dismiss(ids[0]);
  assert.equal(store.snapshot()[2].title, 'Completed while queued');
  assert.equal(store.snapshot()[2].type, 'success');
  store.clear();
  assert.deepEqual(store.snapshot(), []);
});

test('an accidental burst is bounded without replacing visible notifications or colliding with explicit IDs', () => {
  const store = createNotificationStore();
  store.show({ id: 'notification-1', type: 'info', title: 'Explicit ID' });
  assert.notEqual(store.show({ type: 'info', title: 'Automatic ID' }), 'notification-1');
  for (let i = 0; i < 50; i++) store.show({ type: 'info', title: String(i) });
  assert.equal(store.snapshot()[0].title, 'Explicit ID');
  let count = 0;
  while (store.snapshot().length) { store.dismiss(store.snapshot()[0].id); count++; }
  assert.equal(count, 20);
});

test('subscribers receive queued changes and can unsubscribe cleanly', () => {
  const store = createNotificationStore();
  let calls = 0;
  const unsubscribe = store.subscribe(() => calls++);
  const id = store.show({ type: 'info', title: 'One message' });
  store.dismiss(id);
  assert.equal(calls, 3);
  unsubscribe();
  store.show({ type: 'info', title: 'Another message' });
  assert.equal(calls, 3);
});

// Lightweight DOM and clock doubles exercise the actual notification controller.
// They do not replace browser layout or assistive-technology verification.
class Element extends EventTarget {
  dataset = {}; attributes = new Map(); children = []; parent = null; hidden = false;
  disabled = false; isConnected = true; focusCalls = []; _text = '';
  constructor(document) { super(); this.ownerDocument = document; }
  get textContent() { return this._text + this.children.map(child => child.textContent).join(''); }
  set textContent(value) { this._text = value; this.children = []; }
  setAttribute(name, value) { this.attributes.set(name, value); }
  getAttribute(name) { return this.attributes.get(name) ?? null; }
  append(child) { child.parent = this; this.children.push(child); }
  replaceChildren(...children) { this.children = []; children.forEach(child => this.append(child)); }
  remove() { if (this.parent) this.parent.children = this.parent.children.filter(child => child !== this); this.parent = null; this.isConnected = false; }
  contains(node) { for (let current = node; current; current = current.parent) if (current === this) return true; return false; }
  querySelector(selector) {
    const key = selector.slice(1, -1);
    for (const child of this.children) { if (child.attributes.has(key)) return child; const found = child.querySelector(selector); if (found) return found; }
    return null;
  }
  matches() { return this.disabled; }
  focus(options) { this.ownerDocument.activeElement = this; this.focusCalls.push(options); }
}
function fire(node, type, properties = {}) {
  const event = Object.assign(new Event(type), properties);
  for (let current = node; current; current = current.parent) current.dispatchEvent(event);
}
function fixture(t, { reduced = false } = {}) {
  let now = 0, sequence = 0;
  const tasks = new Map();
  const originalNow = Date.now;
  Date.now = () => now;
  t.after(() => { Date.now = originalNow; });
  const clock = {
    setTimeout(fn, delay) { const id = ++sequence; tasks.set(id, { fn, at: now + delay }); return id; },
    clearTimeout(id) { tasks.delete(id); },
    tick(ms) {
      const end = now + ms;
      for (;;) {
        const next = [...tasks.entries()].filter(([, task]) => task.at <= end).sort((a, b) => a[1].at - b[1].at)[0];
        if (!next) break;
        now = next[1].at; tasks.delete(next[0]); next[1].fn();
      }
      now = end;
    },
  };
  const document = new Element(null);
  document.hidden = false;
  document.defaultView = { ...clock, requestAnimationFrame: fn => clock.setTimeout(fn, 16), matchMedia: () => ({ matches: reduced }) };
  const root = new Element(document), list = new Element(document), polite = new Element(document), assertive = new Element(document), outside = new Element(document);
  list.setAttribute('data-notification-list', ''); root.append(list); document.append(root); document.activeElement = outside;
  function clone() {
    const node = new Element(document);
    for (const name of ['icon', 'title', 'message', 'dismiss']) { const child = new Element(document); child.setAttribute(`data-notification-${name}`, ''); node.append(child); }
    return node;
  }
  document.querySelector = selector => {
    if (selector === '[data-notification-template]') return { content: { firstElementChild: { cloneNode: clone } } };
    if (selector === '[data-notification-polite]') return polite;
    if (selector === '[data-notification-assertive]') return assertive;
    if (selector.startsWith('[data-notification-icon-template=')) return { content: { cloneNode: () => new Element(document) } };
    return null;
  };
  const store = createNotificationStore();
  initNotifications(root, store);
  return { root, list, polite, assertive, outside, document, store, clock };
}

test('notification announcements use one appropriate channel and never take focus', t => {
  const f = fixture(t);
  f.store.show({ id: 'form', type: 'loading', title: 'Sending' });
  f.clock.tick(16);
  assert.equal(f.polite.textContent, 'Sending');
  assert.equal(f.assertive.textContent, '');
  f.store.show({ id: 'form', type: 'error', title: 'Could not send', message: 'Please try again.' });
  f.clock.tick(16);
  assert.equal(f.polite.textContent, '');
  assert.equal(f.assertive.textContent, 'Could not send. Please try again.');
  assert.equal(f.list.children.length, 1);
  assert.equal(f.document.activeElement, f.outside);
  initNotifications(f.root, f.store);
  f.store.show({ id: 'form', type: 'success', title: 'Accepted' });
  assert.equal(f.list.children.length, 1);
});

test('only the latest visible update is announced, and message content is treated as text', t => {
  const f = fixture(t);
  f.store.show({ id: 'form', type: 'loading', title: 'Sending' });
  f.store.show({ id: 'form', type: 'success', title: 'Accepted', message: '<img src=x onerror=alert(1)>' });
  f.clock.tick(16);
  assert.match(f.polite.textContent, /^Accepted/);
  assert.doesNotMatch(f.polite.textContent, /Sending/);
  const message = f.list.children[0].querySelector('[data-notification-message]');
  assert.equal(message.textContent, '<img src=x onerror=alert(1)>');
  assert.equal(message.children.length, 0);
});

test('notifications pause expiry on hover and do not replace a hovered loading message with a new timer', t => {
  const f = fixture(t);
  const id = f.store.show({ type: 'info', title: 'Readable message', duration: 100 });
  f.clock.tick(30);
  fire(f.list.children[0], 'pointerenter', { pointerType: 'mouse' });
  f.clock.tick(500);
  assert.equal(f.store.snapshot().length, 1);
  fire(f.list.children[0], 'pointerleave');
  f.clock.tick(69);
  assert.equal(f.store.snapshot().length, 1);
  f.clock.tick(1);
  assert.equal(f.store.snapshot().length, 0);
  f.clock.tick(180);
  assert.equal(f.root.hidden, true);
  f.store.show({ id, type: 'loading', title: 'Sending' });
  fire(f.list.children[0], 'pointerenter', { pointerType: 'mouse' });
  f.store.show({ id, type: 'success', title: 'Accepted', duration: 100 });
  f.clock.tick(500);
  assert.equal(f.store.snapshot().length, 1);
});

test('keyboard focus and a hidden page pause expiry, with focus restored after dismissal', async t => {
  const f = fixture(t);
  const id = f.store.show({ type: 'success', title: 'Accepted', duration: 100 });
  const button = f.list.children[0].querySelector('[data-notification-dismiss]');
  button.focus(); fire(button, 'focusin', { relatedTarget: f.outside });
  f.clock.tick(500);
  assert.equal(f.store.snapshot().length, 1);
  f.outside.focus(); fire(button, 'focusout'); await Promise.resolve();
  f.document.hidden = true; fire(f.document, 'visibilitychange');
  f.clock.tick(500);
  assert.equal(f.store.snapshot().length, 1);
  f.document.hidden = false; fire(f.document, 'visibilitychange');
  button.focus(); fire(button, 'focusin', { relatedTarget: f.outside });
  fire(button, 'click'); f.clock.tick(180);
  assert.equal(f.store.snapshot().length, 0);
  assert.equal(f.document.activeElement, f.outside);
  assert.equal(f.root.hidden, true);
  assert.equal(id.length > 0, true);
});

test('queued notifications wait for a visible slot and important errors persist until dismissal', t => {
  const f = fixture(t);
  const ids = Array.from({ length: 4 }, (_, index) => f.store.show({ type: 'error', title: String(index) }));
  assert.equal(f.list.children.length, 3);
  f.clock.tick(100000);
  assert.equal(f.list.children.length, 3);
  f.store.dismiss(ids[0]);
  assert.equal(f.list.children.length, 3);
  f.clock.tick(180);
  assert.equal(f.list.children.length, 3);
  assert.equal(f.list.children[2].querySelector('[data-notification-title]').textContent, '3');
});

test('reduced motion dismisses without the animation delay and closing updates cannot discard a newer outcome', t => {
  const f = fixture(t, { reduced: true });
  f.store.show({ id: 'form', type: 'loading', title: 'Sending' });
  f.store.dismiss('form');
  f.store.show({ id: 'form', type: 'error', title: 'Network unavailable' });
  f.clock.tick(0);
  assert.equal(f.list.children.length, 1);
  assert.equal(f.list.children[0].dataset.type, 'error');
  f.store.dismiss('form'); f.clock.tick(0);
  assert.equal(f.list.children.length, 0);
});

test('dismissal never steals focus if the visitor has already moved away during the exit', t => {
  const f = fixture(t);
  const id = f.store.show({ type: 'error', title: 'Could not send' });
  const button = f.list.children[0].querySelector('[data-notification-dismiss]');
  button.focus(); fire(button, 'focusin', { relatedTarget: f.outside });
  f.store.dismiss(id);
  f.outside.focus();
  const calls = f.outside.focusCalls.length;
  f.clock.tick(180);
  assert.equal(f.document.activeElement, f.outside);
  assert.equal(f.outside.focusCalls.length, calls);
});
