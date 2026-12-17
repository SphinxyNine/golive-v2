import test from 'node:test';
import assert from 'node:assert/strict';
import { initInquiryForm } from '../src/scripts/inquiry-form.ts';
import { inquiryFieldError } from '../src/lib/inquiry-submission.ts';
import { notificationStore } from '../src/lib/notifications.ts';
import { setFieldError } from '../src/lib/form-feedback.ts';
import { inquiryTypes } from '../src/data/inquiries.ts';

class NodeDouble extends EventTarget {
  dataset = {}; attributes = new Map(); value = ''; textContent = ''; disabled = false;
  readOnly = false; hidden = true; validity = {}; focusCalls = [];
  type = 'text'; checked = false;
  setAttribute(name, value) { this.attributes.set(name, value); }
  getAttribute(name) { return this.attributes.get(name) ?? null; }
  focus(options) { this.focusCalls.push(options); }
  querySelector() { return null; }
}
const flush = () => new Promise(resolve => setImmediate(resolve));
function fixture(t, { configured = true, fetcher, resend = false, token = '' } = {}) {
  const saved = { fetch: globalThis.fetch, FormData: globalThis.FormData, window: globalThis.window };
  notificationStore.clear();
  const form = new NodeDouble();
  form.dataset.endpoint = resend ? '/api/inquiry' : configured ? 'https://example.invalid/inquiry' : '';
  const fields = ['name', 'email', 'business_name', 'message'].map(name => {
    const field = new NodeDouble();
    field.name = name;
    return field;
  });
  const values = { name: 'Test Visitor', email: 'visitor@example.com', business_name: '', inquiry_type: 'custom-project', message: 'Project details.' };
  fields.forEach(field => { field.value = values[field.name]; });
  const choices = inquiryTypes.map(type => Object.assign(new NodeDouble(), {
    type: 'radio', name: 'inquiry_type', value: type.value, checked: type.value === values.inquiry_type,
  }));
  const group = new NodeDouble();
  group.contains = node => choices.includes(node);
  const choose = value => { choices.forEach(choice => { choice.checked = choice.value === value; }); };
  const selectedType = () => choices.find(choice => choice.checked)?.value ?? '';
  const errors = Object.fromEntries([...fields.map(field => field.name), 'inquiry_type'].map(name => [name, new NodeDouble()]));
  const submit = new NodeDouble(), label = new NodeDouble(), status = new NodeDouble(), emailLink = new NodeDouble();
  label.textContent = 'Send Inquiry'; submit.querySelector = () => label;
  form.querySelectorAll = () => [...fields.slice(0, 3), ...choices, fields[3]];
  const challenge = resend ? new NodeDouble() : null;
  let challengeResets = 0;
  if (resend) globalThis.window = { turnstile: { reset: element => { assert.equal(element, challenge); challengeResets++; } } };
  form.querySelector = selector => {
    if (selector === '.cf-turnstile') return challenge;
    if (selector.startsWith('[data-field-error=')) return errors[selector.match(/"([^"]+)"/)[1]];
    return { 'button[type="submit"]': submit, '[data-inquiry-status]': status, '[data-inquiry-choices]': group }[selector] ?? null;
  };
  form.closest = () => ({ querySelector: () => emailLink });
  let resets = 0;
  form.reset = () => { resets++; fields.forEach(field => { field.value = ''; }); choose(''); form.dispatchEvent(new Event('reset')); };
  globalThis.fetch = fetcher ?? (async () => { throw new Error('Unexpected fetch'); });
  globalThis.FormData = class extends saved.FormData {
    constructor(element) {
      super(); assert.equal(element, form);
      fields.forEach(field => this.set(field.name, field.value));
      choices.filter(choice => choice.checked && !choice.disabled && !group.disabled).forEach(choice => this.append(choice.name, choice.value));
      this.set('_gotcha', '');
      if (resend) this.set('cf-turnstile-response', token);
    }
  };
  t.after(() => { globalThis.fetch = saved.fetch; globalThis.FormData = saved.FormData; globalThis.window = saved.window; notificationStore.clear(); });
  initInquiryForm(form);
  return { form, fields, choices, group, choose, selectedType, errors, submit, label, status, emailLink,
    get resets() { return resets; },
    get challengeResets() { return challengeResets; },
    async submitForm() { form.dispatchEvent(new Event('submit', { cancelable: true })); await flush(); },
  };
}

test('Resend form blocks submission until the security check provides a token', async t => {
  let calls = 0;
  const f = fixture(t, { resend: true, fetcher: async () => { calls++; return Response.json({ ok: true }); } });
  await f.submitForm();
  assert.equal(calls, 0);
  assert.match(f.status.textContent, /security check/);
  assert.equal(f.submit.disabled, false);
  assert.equal(f.resets, 0);
});

test('Resend form refreshes consumed challenges and preserves input after failure', async t => {
  const f = fixture(t, { resend: true, token: 'test-token', fetcher: async (_url, options) => {
    assert.equal(options.body.get('cf-turnstile-response'), 'test-token');
    return Response.json({ code: 'challenge_failed' }, { status: 400 });
  } });
  await f.submitForm();
  assert.equal(f.challengeResets, 1);
  assert.equal(f.resets, 0);
  assert.equal(f.fields[0].value, 'Test Visitor');
  assert.match(f.status.textContent, /security check again/);
  assert.equal(f.submit.disabled, false);
});

test('Resend success clears entries and widget failures cannot leave the form frozen', async t => {
  const f = fixture(t, { resend: true, token: 'test-token', fetcher: async () => Response.json({ ok: true }) });
  globalThis.window.turnstile.reset = () => { throw new Error('Widget unavailable'); };
  await f.submitForm();
  assert.equal(f.resets, 1);
  assert.equal(f.submit.disabled, false);
  assert.equal(f.form.getAttribute('aria-busy'), 'false');
  assert.equal(f.status.dataset.state, 'success');
});

test('inquiry validation preserves current limits, optional business name, and allowed inquiry types', () => {
  assert.equal(inquiryFieldError('business_name', '   ', {}), '');
  for (const [name, limit] of [['name', 100], ['business_name', 150], ['message', 5000]]) {
    assert.ok(inquiryFieldError(name, 'x'.repeat(limit + 1), {}));
    assert.equal(inquiryFieldError(name, 'x'.repeat(limit), {}), '');
  }
  assert.equal(inquiryFieldError('email', 'valid@example.com', {}), '');
  assert.match(inquiryFieldError('inquiry_type', 'invented-value', {}), /available/);
  assert.equal(inquiryFieldError('inquiry_type', 'portfolio-request', {}), '');
});

test('inline errors update their text node while preserving the decorative icon', () => {
  const text = new NodeDouble();
  const error = new NodeDouble();
  error.querySelector = () => text;
  error.textContent = 'Preserved icon';
  setFieldError(error, 'Please enter your email address.');
  assert.equal(text.textContent, 'Please enter your email address.');
  assert.equal(error.textContent, 'Preserved icon');
  assert.equal(error.hidden, false);
  setFieldError(error, '');
  assert.equal(error.hidden, true);
});

test('untouched inquiry fields stay quiet, blur reveals errors, and typing revalidates touched fields', t => {
  const f = fixture(t);
  const name = f.fields[0]; name.value = '   ';
  name.dispatchEvent(new Event('input'));
  assert.equal(name.getAttribute('aria-invalid'), null);
  assert.equal(f.errors.name.hidden, true);
  name.dispatchEvent(new Event('blur'));
  assert.equal(name.getAttribute('aria-invalid'), 'true');
  assert.equal(f.errors.name.hidden, false);
  name.value = 'Visitor'; name.dispatchEvent(new Event('input'));
  assert.equal(name.getAttribute('aria-invalid'), 'false');
  assert.equal(f.errors.name.hidden, true);
  assert.deepEqual(notificationStore.snapshot(), []);
});

test('invalid inquiry submission focuses the first field without clearing data or creating per-field toasts', async t => {
  const f = fixture(t);
  f.fields[0].value = ''; f.fields[1].value = 'invalid'; f.fields[1].validity = { typeMismatch: true };
  const before = f.fields.map(field => field.value);
  await f.submitForm();
  assert.equal(f.fields[0].focusCalls.length, 1);
  assert.equal(f.resets, 0);
  assert.deepEqual(f.fields.map(field => field.value), before);
  assert.equal(f.errors.email.hidden, false);
  assert.deepEqual(notificationStore.snapshot(), []);
});

test('inquiry loading freezes fields, blocks duplicates, preserves failed entries, then resets after acceptance', async t => {
  let release, calls = 0;
  const f = fixture(t, { fetcher: async (url, options) => {
    calls++;
    assert.equal(url, 'https://example.invalid/inquiry');
    assert.equal(options.body.get('name'), 'Test Visitor');
    if (calls === 1) return new Promise(resolve => { release = resolve; });
    return new Response('{}', { status: 200 });
  } });
  f.fields[0].value = ' Test Visitor ';
  const before = f.fields.map(field => field.value);
  await f.submitForm();
  assert.equal(f.form.getAttribute('aria-busy'), 'true');
  assert.equal(f.submit.dataset.loading, 'true');
  assert.equal(f.submit.disabled, true);
  assert.equal(f.group.disabled, true);
  assert.ok(f.choices.every(choice => choice.disabled));
  assert.equal(f.fields[0].readOnly, true);
  assert.equal(f.label.textContent, 'Sending…');
  assert.equal(notificationStore.snapshot()[0].type, 'loading');
  await f.submitForm(); assert.equal(calls, 1);
  release(new Response('Unavailable', { status: 503 })); await flush();
  assert.equal(f.resets, 0);
  assert.deepEqual(f.fields.map(field => field.value), before);
  assert.equal(f.submit.dataset.loading, 'false');
  assert.equal(f.submit.disabled, false);
  assert.equal(f.group.disabled, false);
  assert.ok(f.choices.every(choice => !choice.disabled));
  assert.equal(f.selectedType(), 'custom-project');
  assert.equal(f.fields[0].readOnly, false);
  assert.equal(f.label.textContent, 'Send Inquiry');
  assert.equal(notificationStore.snapshot().length, 1);
  assert.equal(notificationStore.snapshot()[0].type, 'error');
  assert.equal(f.status.focusCalls.length, 0);
  await f.submitForm();
  assert.equal(f.resets, 1);
  assert.ok(f.fields.every(field => field.value === ''));
  assert.equal(f.selectedType(), '');
  assert.equal(notificationStore.snapshot().length, 1);
  assert.equal(notificationStore.snapshot()[0].type, 'success');
  assert.equal(f.status.dataset.state, 'success');
});

test('radio validation waits until leaving the group, then clears one shared error on selection', t => {
  const f = fixture(t);
  f.choose('');
  const leave = relatedTarget => f.group.dispatchEvent(Object.assign(new Event('focusout'), { relatedTarget }));
  leave(f.choices[1]);
  assert.equal(f.errors.inquiry_type.hidden, true);
  leave(null);
  assert.match(f.errors.inquiry_type.textContent, /select an inquiry type/);
  assert.ok(f.choices.every(choice => choice.getAttribute('aria-invalid') === 'true'));
  assert.equal(f.group.getAttribute('aria-invalid'), 'true');
  f.choose('not-sure-yet'); f.choices[4].dispatchEvent(new Event('change'));
  assert.equal(f.errors.inquiry_type.hidden, true);
  assert.ok(f.choices.every(choice => choice.getAttribute('aria-invalid') === 'false'));
  assert.deepEqual(notificationStore.snapshot(), []);
});

test('an empty radio group is required and receives focus before the later message field', async t => {
  const f = fixture(t);
  f.choose(''); f.fields[3].value = '';
  await f.submitForm();
  assert.equal(f.choices[0].focusCalls.length, 1);
  assert.equal(f.fields[3].focusCalls.length, 0);
  assert.equal(f.errors.inquiry_type.hidden, false);
  assert.equal(f.resets, 0);
});

test('each radio choice serializes exactly one unchanged inquiry_type value', async t => {
  const submitted = [];
  const f = fixture(t, { fetcher: async (_url, options) => {
    submitted.push(options.body.getAll('inquiry_type'));
    return new Response('Unavailable', { status: 503 });
  } });
  for (const type of inquiryTypes) {
    f.choose(type.value);
    await f.submitForm();
    assert.equal(f.selectedType(), type.value);
    assert.equal(f.resets, 0);
  }
  assert.deepEqual(submitted, inquiryTypes.map(type => [type.value]));
});

test('provider inquiry-type errors focus the selected pill and shortcuts clear stale group errors', async t => {
  const f = fixture(t, { fetcher: async () => new Response(JSON.stringify({ errors: [
    { field: 'inquiry_type', message: 'Please confirm the inquiry type.' },
  ] }), { status: 422 }) });
  await f.submitForm();
  assert.equal(f.choices[2].focusCalls.length, 1);
  assert.equal(f.errors.inquiry_type.textContent, 'Please confirm the inquiry type.');
  assert.equal(f.group.getAttribute('aria-invalid'), 'true');
  f.choose(''); f.group.dispatchEvent(new Event('inquiry-context'));
  assert.equal(f.errors.inquiry_type.hidden, true);
  assert.equal(f.status.hidden, true);
  f.choose('individual-service'); f.group.dispatchEvent(new Event('inquiry-context'));
  assert.equal(f.errors.inquiry_type.hidden, true);
});

test('provider field errors remain inline, focus the field, and have one form-level toast', async t => {
  const f = fixture(t, { fetcher: async () => new Response(JSON.stringify({ errors: [
    { field: 'email', message: 'Please verify the email address.' },
  ] }), { status: 422 }) });
  await f.submitForm();
  assert.equal(f.fields[1].focusCalls.length, 1);
  assert.equal(f.errors.email.textContent, 'Please verify the email address.');
  assert.equal(f.fields[1].value, 'visitor@example.com');
  assert.equal(f.resets, 0);
  assert.equal(notificationStore.snapshot().length, 1);
  assert.equal(notificationStore.snapshot()[0].type, 'error');
});

test('missing inquiry configuration never sends and repeated initialization stays harmless', async t => {
  let calls = 0;
  const f = fixture(t, { configured: false, fetcher: async () => { calls++; } });
  initInquiryForm(f.form);
  assert.equal(f.submit.disabled, true);
  assert.equal(f.group.disabled, false);
  assert.ok(f.choices.every(choice => !choice.disabled));
  f.choose('portfolio-request'); f.choices[3].dispatchEvent(new Event('change'));
  assert.equal(f.selectedType(), 'portfolio-request');
  await f.submitForm();
  assert.equal(calls, 0);
  assert.equal(f.resets, 0);
  assert.equal(f.emailLink.focusCalls.length, 1);
  assert.equal(notificationStore.snapshot()[0].type, 'warning');
});
