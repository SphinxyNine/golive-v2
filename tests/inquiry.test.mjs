import test from 'node:test';
import assert from 'node:assert/strict';
import { conversionFor, createInquirySender, inquiryFieldError } from '../src/lib/inquiry-submission.ts';
import { inquiryTypes } from '../src/data/inquiries.ts';
import { faqs } from '../src/data/faqs.ts';

// All senders use an injected fetch stub. These tests never send an inquiry.
const endpoint = 'https://formspree.io/f/test-only';

test('each known inquiry has one conversion and private or unknown values are never event names', () => {
  assert.deepEqual(inquiryTypes.map(({ value }) => conversionFor(value)), [
    'generate_lead', 'generate_lead', 'generate_lead', 'catalogue_request',
    'portfolio_request', 'generate_lead', 'liv_message_sent',
  ]);
  assert.equal(conversionFor('visitor@example.com'), undefined);
  assert.equal(conversionFor(null), undefined);
});

test('Resend retries retain submission identity across fresh challenge tokens and reject non-JSON success', async () => {
  const ids = [];
  let succeed = false;
  const send = createInquirySender('/api/inquiry', async (_url, options) => {
    ids.push(options.body.get('submission_id'));
    return succeed ? Response.json({ ok: true }) : new Response('<html>not an API response</html>');
  });
  const data = inquiry();
  assert.equal((await send(data)).status, 'error');
  data.set('cf-turnstile-response', 'fresh-token');
  succeed = true;
  assert.equal((await send(data)).status, 'success');
  assert.equal(ids[0], ids[1]);
  assert.equal((await send(data)).status, 'success');
  assert.notEqual(ids[1], ids[2]);
});
function inquiry() {
  const data = new FormData();
  Object.entries({ name: 'Test Visitor', email: 'visitor@example.com', business_name: '', inquiry_type: 'custom-project', message: 'A test inquiry.', _gotcha: '' }).forEach(([key, value]) => data.set(key, value));
  return data;
}

test('all supplied inquiry types and eight FAQ questions are available', () => {
  assert.deepEqual(inquiryTypes.map((item) => item.label), ['Individual Service', 'GoForward Package', 'Custom Project', 'Catalogue Request', 'Portfolio Request', 'Not Sure Yet', 'Question for GoLive']);
  assert.equal(new Set(inquiryTypes.map((item) => item.value)).size, 7);
  assert.equal(faqs.length, 8);
  assert.ok(faqs.every((faq) => faq.question && faq.answer));
});

test('required fields reject whitespace, business name stays optional, and invalid emails receive guidance', () => {
  for (const name of ['name', 'email', 'inquiry_type', 'message']) assert.ok(inquiryFieldError(name, '  ', {}));
  assert.equal(inquiryFieldError('business_name', '', {}), '');
  assert.equal(inquiryFieldError('email', 'invalid', { typeMismatch: true }), 'Please enter a valid email address.');
  assert.equal(inquiryFieldError('email', 'visitor@example.com', { typeMismatch: false }), '');
  assert.ok(inquiryFieldError('message', 'long entry', { tooLong: true }));
});

test('an unconfigured endpoint never makes a request', async () => {
  let calls = 0;
  const send = createInquirySender(undefined, async () => { calls++; throw new Error('Must not send'); });
  assert.deepEqual(await send(inquiry()), { status: 'unavailable' });
  assert.equal(calls, 0);
});

test('configured submission sends all fields with the JSON response header and reports accepted requests', async () => {
  const data = inquiry();
  const before = Array.from(data.entries());
  const send = createInquirySender(endpoint, async (url, options) => {
    assert.equal(url, endpoint);
    assert.equal(options.method, 'POST');
    assert.equal(options.headers.Accept, 'application/json');
    assert.equal(options.body, data);
    assert.ok(options.signal instanceof AbortSignal);
    return new Response(JSON.stringify({ ok: true }), { status: 200 });
  });
  assert.deepEqual(await send(data), { status: 'success' });
  assert.deepEqual(Array.from(data.entries()), before);
});

test('duplicate submissions are suppressed while a request is in flight and the sender can be reused', async () => {
  let release;
  let calls = 0;
  const send = createInquirySender(endpoint, () => {
    calls++;
    return new Promise((resolve) => { release = resolve; });
  });
  const pending = send(inquiry());
  assert.deepEqual(await send(inquiry()), { status: 'busy' });
  assert.equal(calls, 1);
  release(new Response(null, { status: 200 }));
  assert.deepEqual(await pending, { status: 'success' });
  const next = send(inquiry());
  assert.equal(calls, 2);
  release(new Response(null, { status: 200 }));
  assert.equal((await next).status, 'success');
});

test('validation failures preserve input and only associate known provider errors with fields', async () => {
  const data = inquiry();
  const before = Array.from(data.entries());
  const send = createInquirySender(endpoint, async () => new Response(JSON.stringify({ errors: [
    { field: 'email', message: 'Please use a valid email address.' },
    { field: 'unknown', message: 'Not a form field' },
    { field: 'message', message: null },
  ] }), { status: 422 }));
  const result = await send(data);
  assert.equal(result.status, 'error');
  assert.deepEqual(result.fieldErrors, { email: 'Please use a valid email address.' });
  assert.deepEqual(Array.from(data.entries()), before);
});

test('non-JSON failures and rate limits never report success', async () => {
  const failed = createInquirySender(endpoint, async () => new Response('Service unavailable', { status: 503 }));
  assert.equal((await failed(inquiry())).status, 'error');
  const limited = createInquirySender(endpoint, async () => new Response('{}', { status: 429 }));
  assert.match((await limited(inquiry())).message, /wait a moment/);
});

test('network errors preserve input and permit retry', async () => {
  let calls = 0;
  const data = inquiry();
  const before = Array.from(data.entries());
  const send = createInquirySender(endpoint, async () => {
    if (calls++ === 0) throw new TypeError('Network unavailable');
    return new Response('{}', { status: 200 });
  });
  assert.equal((await send(data)).status, 'error');
  assert.deepEqual(Array.from(data.entries()), before);
  assert.equal((await send(data)).status, 'success');
});
