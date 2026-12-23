import test from 'node:test';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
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
  assert.match(internal.html, /&lt;script&gt;untrusted/);
  assert.doesNotMatch(internal.html, /<script>/);
  assert.deepEqual(confirmation.to, ['visitor@example.com']);
  assert.equal(confirmation.reply_to, 'hello@golivedigital.co');
  assert.match(confirmation.from, /<hello@golivedigital.co>/);
  assert.doesNotMatch(confirmation.html, /untrusted|Formspree/);
  assert.doesNotMatch(confirmation.text, /Test project|untrusted/);
});

test('all inquiry routes send two branded emails and omit unconfigured buttons', async () => {
  const subjects = new Set();
  for (const type of inquiryTypes) {
    const p = provider();
    assert.equal((await handleInquiry(request({ inquiry_type: type.value }), env, p.fetch)).status, 200);
    assert.equal(p.emails[0].length, 2);
    const [team, client] = p.emails[0];
    assert.deepEqual(team.to, ['hello@golivedigital.co']);
    assert.deepEqual(client.to, ['visitor@example.com']);
    assert.match(client.html, /glds-logo_full-horizontal.png/);
    assert.doesNotMatch(client.html, /href="https:|Test Visitor|Test project/);
    assert.equal(team.reply_to, 'visitor@example.com');
    assert.equal(client.reply_to, 'hello@golivedigital.co');
    assert.match(team.text, /Test Visitor[\s\S]*Test project/);
    if (type.value.endsWith('-request')) {
      assert.equal(team.subject, `Follow-up needed | ${type.label}`);
      assert.match(team.text, /no download link/);
      assert.match(client.text, /follow up by email/);
      assert.doesNotMatch(client.text, /View catalogue|Explore our work|download/i);
    }
    if (type.value === 'question') {
      assert.match(team.subject, /Question for GoLive/);
      assert.equal(client.subject, 'We received your question');
      assert.match(client.text, /reply by email/);
    }
    subjects.add(client.subject);
  }
  assert.equal(subjects.size, inquiryTypes.length);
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

test('package inquiries resolve the selected catalogue offer and reject unknown IDs', async () => {
  const delivery = provider();
  const valid = await handleInquiry(request({ package_id: 'launch-build' }), env, delivery.fetch);
  assert.equal(valid.status, 200);
  assert.match(delivery.emails[0][0].text, /Package: Build/);
  const invalid = await handleInquiry(request({ package_id: 'unknown' }), env, noFetch);
  assert.equal(invalid.status, 422);
});

test('package category and starting price come from the catalogue, with no repeated selection', async () => {
  const p = provider();
  await handleInquiry(request({ package_id: 'branding-identity', message: 'Branding · Brand Identity · From $599 USD\nGoal: refresh', price: 'fake' }), env, p.fetch);
  const [team, client] = p.emails[0];
  assert.equal(team.subject, 'New inquiry | Branding | Brand Identity');
  assert.match(team.text, /Package: Brand Identity\nStarting price: \$599 USD/);
  assert.equal(team.text.match(/Brand Identity/g).length, 1);
  assert.match(team.text, /Goal: refresh/);
  assert.match(client.text, /Branding · Brand Identity · From \$599 USD/);
  assert.doesNotMatch(client.html, /fake|refresh/);
});

test('Liv custom projects carry only approved services into both emails', async () => {
  const p = provider();
  const response = await handleInquiry(request({
    inquiry_type: 'custom-project', services: 'Funnels & Digital Systems, untrusted', message: 'Automate lead routing',
  }), env, p.fetch);
  assert.equal(response.status, 200);
  const [team, visitor] = p.emails[0];
  for (const email of [team, visitor]) {
    assert.match(email.text, /Funnels & Digital Systems/);
    assert.doesNotMatch(email.text, /untrusted/);
  }
  assert.match(team.text, /Automate lead routing/);
  assert.doesNotMatch(visitor.text, /Automate lead routing/);
});

test('each button links only to its configured destination and service labels are allowlisted', async () => {
  const links = {
    CATALOGUE_URL: 'https://go.example/catalogue.pdf?a=1&b=2',
    PORTFOLIO_URL: 'https://go.example/work',
  };
  for (const { value } of inquiryTypes) {
    const p = provider();
    await handleInquiry(request({ inquiry_type: value, services: 'Creative Design, Branding & Visual Identity, https://untrusted.example' }), { ...env, ...links }, p.fetch);
    const [team, client] = p.emails[0];
    assert.doesNotMatch(team.subject + team.text, /Follow-up needed|no download link/);
    if (value === 'catalogue-request' || value === 'portfolio-request') {
      const expected = value === 'catalogue-request' ? links.CATALOGUE_URL : links.PORTFOLIO_URL;
      assert.ok(client.text.includes(expected));
      assert.ok(client.html.includes('href="' + expected.replace('&', '&amp;') + '"'));
      assert.equal(client.html.match(/href="https:/g).length, 1);
    } else {
      assert.doesNotMatch(client.html, /href="https:/);
      assert.doesNotMatch(client.text, /https:/);
      assert.match(client.text, /we’ll suggest available times by email/);
    }
    assert.doesNotMatch(client.text + client.html, /untrusted/);
    if (value === 'individual-service') assert.match(client.html, /Branding &amp; Visual Identity, Creative Design/);
  }
});

test('unsafe or invalid links fall back to a plain acknowledgment', async () => {
  const links = { CATALOGUE_URL: 'javascript:alert(1)', PORTFOLIO_URL: 'https://a:b@example.com/' };
  for (const inquiry_type of ['catalogue-request', 'portfolio-request']) {
    const p = provider();
    await handleInquiry(request({ inquiry_type }), { ...env, ...links }, p.fetch);
    assert.match(p.emails[0][0].subject, /^Follow-up needed/);
    const client = p.emails[0][1];
    assert.doesNotMatch(client.text + client.html, /href="https:|javascript:|example.com|evil/);
  }
});

function database(t) {
  const sql = new DatabaseSync(':memory:');
  t.after(() => sql.close());
  sql.exec(readFileSync(new URL('../migrations/0001_inquiries.sql', import.meta.url), 'utf8'));
  const INQUIRIES = { prepare: query => ({ bind: (...args) => ({
    run: async () => ({ meta: sql.prepare(query).run(...args) }),
  }) }) };
  return { config: { ...env, INQUIRIES }, rows: () => sql.prepare('SELECT * FROM inquiries').all() };
}

test('D1 saves before sending and a retry recovers the same lead without resending accepted mail', async t => {
  const { config, rows } = database(t);
  const failed = provider({ status: 500 });
  const data = { package_id: 'launch-build', message: "Client's project" };
  const response = await handleInquiry(request(data), config, (endpoint, options) => {
    if (endpoint.includes('resend.com')) assert.equal(rows()[0].email_status, 'pending');
    return failed.fetch(endpoint, options);
  });
  assert.equal(response.status, 502);
  assert.equal(rows()[0].email_status, 'failed');
  assert.equal(rows()[0].package_id, 'launch-build');
  assert.equal(rows()[0].message, data.message);
  assert.doesNotMatch(JSON.stringify(rows()), /test-token|test-secret|test-key/);
  const retry = provider();
  for (const token of ['second', 'third']) {
    const result = await handleInquiry(request({ ...data, 'cf-turnstile-response': token }), config, retry.fetch);
    assert.equal(result.status, 200);
    assert.deepEqual(await result.json(), token === 'second' ? { ok: true } : { ok: true, duplicate: true });
  }
  assert.deepEqual(retry.keys, failed.keys);
  assert.equal(rows().length, 1);
  assert.equal(rows()[0].email_status, 'accepted');
  assert.equal(rows()[0].notification_id, 'email-0');
  assert.equal(rows()[0].confirmation_id, 'email-1');
  await handleInquiry(request({ ...data, package_id: 'launch-start' }), config, retry.fetch);
  assert.equal(rows().length, 2);
});

test('D1 excludes failed challenges and retains leads when delivery is uncertain', async t => {
  const { config, rows } = database(t);
  await handleInquiry(request(), config, provider({ challenge: { success: false } }).fetch);
  assert.equal(rows().length, 0);
  const p = provider();
  const result = await handleInquiry(request(), config, (endpoint, options) =>
    endpoint.includes('siteverify') ? p.fetch(endpoint, options) : noFetch());
  assert.equal(result.status, 503);
  assert.equal(rows()[0].email_status, 'pending');
});

test('a configured database failure stops delivery without exposing details', async () => {
  const p = provider();
  const result = await handleInquiry(request(), { ...env, INQUIRIES: { prepare() { throw new Error('sensitive'); } } }, p.fetch);
  assert.equal(result.status, 503);
  assert.doesNotMatch(await result.text(), /sensitive/);
  assert.equal(p.emails.length, 0);
});
