import assert from 'node:assert/strict';
import test from 'node:test';
import { setAnalytics, track } from '../src/lib/analytics.ts';
import { createInquirySender } from '../src/lib/inquiry-submission.ts';

test('opt-in loads one tag and sends only fresh confirmations without the submitted data', async t => {
  const scripts = [];
  const host = {
    setAttribute() {}, style: {}, contentWindow: {},
    contentDocument: { createElement: () => ({}), head: { append: tag => scripts.push(tag) } },
    remove() {},
  };
  globalThis.location = new URL('https://golivedigital.co/?q=private');
  globalThis.document = {
    cookie: '', title: 'GoLive', referrer: 'https://example.org/private',
    querySelector: () => ({ href: 'https://golivedigital.co/' }),
    createElement: () => host, body: { append: el => el.onload() },
  };
  t.after(() => { delete globalThis.document; delete globalThis.location; });
  track('liv_open');
  setAnalytics(false);
  assert.equal(scripts.length, 0);
  setAnalytics(true);
  setAnalytics(true);
  assert.equal(scripts.length, 1);
  const queue = host.contentWindow.dataLayer;
  assert.equal(queue[0][2].analytics_storage, 'denied');
  assert.deepEqual(queue[1][2], { analytics_storage: 'granted' });
  const form = new FormData();
  form.set('inquiry_type', 'custom-project');
  form.set('email', 'private@example.org');
  form.set('message', 'private brief');
  let response = { ok: false };
  const send = createInquirySender('/api/inquiry', async () => Response.json(response));
  await send(form);
  response = { ok: true, duplicate: true };
  await send(form);
  response = { ok: true };
  form.set('_gotcha', 'spam');
  await send(form);
  const events = () => queue.filter(args => args[0] === 'event').map(args => args[1]);
  assert.deepEqual(events(), []);
  form.delete('_gotcha');
  await send(form);
  form.set('cf-turnstile-response', 'private retry token');
  await send(form);
  assert.deepEqual(events(), ['generate_lead']);
  assert.doesNotMatch(JSON.stringify(queue), /private|submission_id|@/);
  setAnalytics(false);
  track('email_click');
  assert.deepEqual(events(), ['generate_lead']);
});
