import test from 'node:test';
import assert from 'node:assert/strict';
import worker, { handleInquiry } from '../worker/index.ts';
import { inquiryTypes } from '../src/data/inquiries.ts';
import { inquiryEndpoint } from '../src/lib/public-url.ts';

const env = { RESEND_API_KEY: 'test-key', TURNSTILE_SECRET_KEY: 'test-secret', ASSETS: { fetch: async () => new Response('asset') } };
const url = 'https://golivedigital.co/api/inquiry';
function request(overrides = {}, options = {}) {
  const form = new FormData();
  Object.entries({ name: 'Test Visitor', email: 'visitor@example.com', business_name: '', message: 'Test project.', inquiry_type: 'goforward-package', _gotcha: '', submission_id: 'bc6a224f-20c1-41c0-9da8-6407088ea389', 'cf-turnstile-response': 'test-token', ...overrides }).forEach(([key, value]) => form.set(key, value));
  return new Request(url, { method: 'POST', headers: { Origin: 'https://golivedigital.co' }, body: form, ...options });
}
function provider({ challenge = { success: true, hostname: 'golivedigital.co', action: 'inquiry' }, status = 200, malformed = false } = {}) {
  const emails = [], keys = [];
  let calls = 0;
  return { emails, keys, get calls() { return calls; }, fetch: async (endpoint, options) => {
    calls++;
    if (endpoint.includes('siteverify')) {
      assert.equal(JSON.parse(options.body).secret, env.TURNSTILE_SECRET_KEY);
      return Response.json(challenge);
    }
    assert.equal(endpoint, 'https://api.resend.com/emails/batch');
    assert.equal(options.headers.Authorization, `Bearer ${env.RESEND_API_KEY}`);
    const batch = JSON.parse(options.body);
    emails.push(batch); keys.push(options.headers['Idempotency-Key']);
    return Response.json(malformed ? {} : { data: batch.map((_, i) => ({ id: `email-${i}` })) }, { status });
  } };
}
const noFetch = async () => { throw new Error('Provider should not be called'); };

test('GoForward receives an internal notification and a separate branded confirmation', async () => {
  const p = provider();
  const response = await handleInquiry(request({ message: '<script>untrusted</script>' }), env, p.fetch);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { ok: true });
  assert.equal(response.headers.get('Cache-Control'), 'no-store');
  const [internal, confirmation] = p.emails[0];
  assert.deepEqual(internal.to, ['hello@golivedigital.co']);
  assert.equal(internal.reply_to, 'visitor@example.com');
  assert.match(internal.text, /<script>untrusted<\/script>/);
  assert.equal(internal.html, undefined);
  assert.deepEqual(confirmation.to, ['visitor@example.com']);
  assert.equal(confirmation.reply_to, 'hello@golivedigital.co');
  assert.match(confirmation.from, /<hello@golivedigital.co>/);
  assert.doesNotMatch(confirmation.html, /untrusted|Formspree/);
  assert.doesNotMatch(confirmation.text, /Test project|untrusted/);
});

test('every other inquiry category sends only the business notification', async () => {
  for (const type of inquiryTypes.filter(type => type.value !== 'goforward-package')) {
    const p = provider();
    assert.equal((await handleInquiry(request({ inquiry_type: type.value }), env, p.fetch)).status, 200);
    assert.equal(p.emails[0].length, 1);
    assert.deepEqual(p.emails[0][0].to, ['hello@golivedigital.co']);
  }
});

test('missing secrets, foreign origins, invalid methods, and unsupported bodies fail closed', async () => {
  assert.equal((await handleInquiry(request(), { ...env, RESEND_API_KEY: '' }, noFetch)).status, 503);
  assert.equal((await handleInquiry(request(), { ...env, TURNSTILE_SECRET_KEY: '' }, noFetch)).status, 503);
  for (const origin of ['', 'https://attacker.example', 'null']) {
    assert.equal((await handleInquiry(request({}, { headers: { Origin: origin } }), env, noFetch)).status, 403);
  }
  assert.equal((await handleInquiry(new Request(url), env, noFetch)).status, 405);
  assert.equal((await handleInquiry(request({}, { body: '{}', headers: { Origin: 'https://golivedigital.co', 'Content-Type': 'application/json' } }), env, noFetch)).status, 415);
});

test('honeypot silently discards bots without sending emails', async () => {
  assert.deepEqual(await (await handleInquiry(request({ _gotcha: 'spam' }), env, noFetch)).json(), { ok: true });
});

test('server validates required values, lengths, category, and email header injection', async () => {
  for (const values of [{ name: ' ' }, { message: '' }, { inquiry_type: 'invented' }, { email: 'invalid' }, { email: 'x@y.com\r\nBcc:attacker@example.com' }, { name: 'Name\nInjected' }, { message: 'x'.repeat(5001) }, { email: 'a'.repeat(250) + '@test.com' }, { business_name: 'x'.repeat(151) }]) {
    const response = await handleInquiry(request(values), env, noFetch);
    assert.equal(response.status, 422, JSON.stringify(values).slice(0, 100));
    assert.ok((await response.json()).errors.length);
  }
  const req = request(); const form = await req.formData(); form.append('email', 'second@example.com');
  assert.equal((await handleInquiry(new Request(url, { method: 'POST', headers: { Origin: 'https://golivedigital.co' }, body: form }), env, noFetch)).status, 400);
  assert.equal((await handleInquiry(request({ name: new Blob(['file']) }), env, noFetch)).status, 400);
});

test('body size is bounded even without a Content-Length header', async () => {
  const req = request({}, { body: 'message=' + 'x'.repeat(33000), headers: { Origin: 'https://golivedigital.co', 'Content-Type': 'application/x-www-form-urlencoded' } });
  assert.equal((await handleInquiry(req, env, noFetch)).status, 413);
});

test('unverified, expired, wrong-host, and wrong-action challenges never reach Resend', async () => {
  for (const challenge of [{ success: false }, { success: true, hostname: 'attacker.example', action: 'inquiry' }, { success: true, hostname: 'golivedigital.co', action: 'login' }]) {
    const p = provider({ challenge });
    const response = await handleInquiry(request(), env, p.fetch);
    assert.equal(response.status, 400);
    assert.equal((await response.json()).code, 'challenge_failed');
    assert.equal(p.emails.length, 0);
  }
  assert.equal((await handleInquiry(request({ 'cf-turnstile-response': '' }), env, noFetch)).status, 400);
  assert.equal((await handleInquiry(request({ submission_id: 'bad-id' }), env, noFetch)).status, 400);
});

test('provider failure, quota, network loss, and malformed success never report delivery', async () => {
  for (const [options, expected] of [[{ status: 500 }, 502], [{ status: 429 }, 429], [{ malformed: true }, 502]]) {
    const p = provider(options);
    const response = await handleInquiry(request(), env, p.fetch);
    assert.equal(response.status, expected);
    assert.equal((await response.json()).code, 'delivery_failed');
  }
  const failed = await handleInquiry(request(), env, async () => { throw new Error('private API error'); });
  assert.equal(failed.status, 503);
  assert.doesNotMatch(await failed.text(), /private|test-key|test-secret/);
});

test('retries with a fresh challenge retain the delivery key while edited content changes it', async () => {
  const p = provider();
  await handleInquiry(request(), env, p.fetch);
  await handleInquiry(request({ 'cf-turnstile-response': 'fresh-token' }), env, p.fetch);
  await handleInquiry(request({ message: 'Edited project' }), env, p.fetch);
  assert.equal(p.keys[0], p.keys[1]);
  assert.notEqual(p.keys[1], p.keys[2]);
});

test('only the exact local endpoint is allowed and other routes still serve assets', async () => {
  assert.equal(inquiryEndpoint('/api/inquiry'), '/api/inquiry');
  assert.equal(inquiryEndpoint('https://formspree.io/f/example'), 'https://formspree.io/f/example');
  for (const path of ['//evil.example', '/api/elsewhere', 'javascript:alert(1)', 'http://example.com']) assert.equal(inquiryEndpoint(path), undefined);
  assert.equal(await (await worker.fetch(new Request('https://golivedigital.co/privacy/'), env)).text(), 'asset');
  assert.equal((await worker.fetch(new Request('https://golivedigital.co/api/unknown'), env)).status, 404);
  assert.equal((await worker.fetch(new Request(url), env)).status, 405);
});
