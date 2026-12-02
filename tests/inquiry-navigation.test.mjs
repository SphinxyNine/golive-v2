import test from 'node:test';
import assert from 'node:assert/strict';
import { initInquiryNavigation } from '../src/scripts/inquiry-navigation.ts';
import { inquiryEmailHref, inquiryTypes } from '../src/data/inquiries.ts';

class NodeDouble extends EventTarget {
  dataset = {};
  value = '';
  disabled = false;
  checked = false;
  href = '';
  attributes = new Map();
  focusCalls = [];
  getAttribute(name) { return this.attributes.get(name) ?? null; }
  focus(options) { this.focusCalls.push(options); }
}
const email = 'hello@golivedigital.co';
function subject(href) { return new URLSearchParams(href.split('?')[1]).get('subject'); }
function click(link, overrides = {}) {
  const event = Object.assign(new Event('click', { cancelable: true }), {
    button: 0, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false, ...overrides,
  });
  link.dispatchEvent(event);
  return event;
}
function fixture({ configured = false } = {}) {
  const section = new NodeDouble();
  section.dataset.contactEmail = email;
  const emailLink = new NodeDouble();
  const heading = new NodeDouble();
  const form = configured ? new NodeDouble() : null;
  const group = configured ? new NodeDouble() : null;
  const choices = configured ? inquiryTypes.map(type => Object.assign(new NodeDouble(), { value: type.value })) : [];
  const selectedType = () => choices.find(choice => choice.checked)?.value ?? '';
  const choose = value => { choices.forEach(choice => { choice.checked = choice.value === value; }); };
  const links = [...inquiryTypes.map(type => {
    const link = new NodeDouble();
    link.dataset.inquiryType = type.value;
    return link;
  }), new NodeDouble(), new NodeDouble()];
  links.at(-1).dataset.inquiryType = 'unknown';
  section.querySelector = selector => ({
    '[data-inquiry-email]': emailLink,
    '[data-inquiry-form]': form,
    '[data-inquiry-choices]': group,
    '#inquiry-form-title': heading,
  })[selector] ?? null;
  section.querySelectorAll = () => choices;
  const frames = [];
  const flushFrames = () => frames.splice(0).forEach(callback => callback());
  section.ownerDocument = { querySelectorAll: () => links, defaultView: { requestAnimationFrame: callback => frames.push(callback) } };
  initInquiryNavigation(section);
  return { section, emailLink, heading, form, group, choices, selectedType, choose, links, flushFrames };
}

test('email subjects preserve all supplied inquiry types and generic/invalid contexts reset cleanly', () => {
  assert.equal(inquiryEmailHref(email).split('?')[0], 'mailto:' + email);
  assert.equal(subject(inquiryEmailHref(email)), 'Project inquiry');
  for (const type of inquiryTypes) {
    assert.equal(subject(inquiryEmailHref(email, type.value)), 'Project inquiry — ' + type.label);
  }
  assert.equal(subject(inquiryEmailHref(email, 'unknown')), 'Project inquiry');
  assert.equal(subject(inquiryEmailHref(email, '')), 'Project inquiry');
});

test('shortcuts preserve context even without a form element, and generic links reset it', () => {
  const view = fixture();
  for (let i = 0; i < inquiryTypes.length; i++) {
    assert.equal(click(view.links[i]).defaultPrevented, false);
    assert.equal(subject(view.emailLink.href), 'Project inquiry — ' + inquiryTypes[i].label);
    view.flushFrames();
    assert.deepEqual(view.heading.focusCalls.at(-1), { preventScroll: true });
    click(view.links.at(-2));
    assert.equal(subject(view.emailLink.href), 'Project inquiry');
  }
  click(view.links[0]);
  click(view.links.at(-1));
  assert.equal(subject(view.emailLink.href), 'Project inquiry');
});

test('form shortcuts update only the inquiry type, clear stale generic context, and notify validation', () => {
  const view = fixture({ configured: true });
  view.form.draft = { name: 'Visitor', message: 'Keep my current project notes.' };
  let changes = 0;
  view.group.addEventListener('inquiry-context', () => changes++);
  click(view.links[2]);
  assert.equal(view.selectedType(), 'custom-project');
  assert.equal(view.choices.filter(choice => choice.checked).length, 1);
  assert.equal(subject(view.emailLink.href), 'Project inquiry — Custom Project');
  click(view.links.at(-2));
  assert.equal(view.selectedType(), '');
  assert.equal(subject(view.emailLink.href), 'Project inquiry');
  assert.equal(changes, 2);
  assert.deepEqual(view.form.draft, { name: 'Visitor', message: 'Keep my current project notes.' });
});

test('manual form selection and successful reset keep the alternative email subject in sync', async () => {
  const view = fixture({ configured: true });
  view.choose('portfolio-request');
  view.choices[3].dispatchEvent(new Event('change'));
  assert.equal(subject(view.emailLink.href), 'Project inquiry — Portfolio Request');
  // Native reset fires before the browser restores each control's default value.
  view.form.dispatchEvent(new Event('reset'));
  view.choose('');
  await Promise.resolve();
  assert.equal(subject(view.emailLink.href), 'Project inquiry');
});

test('busy forms retain their current context while allowing focus and native anchor navigation', () => {
  const view = fixture({ configured: true });
  click(view.links[0]);
  view.form.attributes.set('aria-busy', 'true');
  click(view.links[2]);
  assert.equal(view.selectedType(), 'individual-service');
  assert.equal(subject(view.emailLink.href), 'Project inquiry — Individual Service');
  view.form.attributes.set('aria-busy', 'false');
  view.group.disabled = true;
  click(view.links.at(-2));
  assert.equal(view.selectedType(), 'individual-service');
});

test('each shortcut selects only its matching pill, while unknown context clears all pills', () => {
  const view = fixture({ configured: true });
  inquiryTypes.forEach((type, index) => {
    click(view.links[index]);
    assert.deepEqual(view.choices.filter(choice => choice.checked).map(choice => choice.value), [type.value]);
    assert.equal(subject(view.emailLink.href), 'Project inquiry — ' + type.label);
  });
  click(view.links.at(-1));
  assert.equal(view.selectedType(), '');
  assert.equal(subject(view.emailLink.href), 'Project inquiry');
});

test('modified and cancelled clicks do not change context or steal focus, and initialization is idempotent', () => {
  const view = fixture();
  for (const overrides of [{ ctrlKey: true }, { metaKey: true }, { shiftKey: true }, { altKey: true }, { button: 1 }]) {
    click(view.links[0], overrides);
    assert.equal(subject(view.emailLink.href), 'Project inquiry');
  }
  const cancelled = new Event('click', { cancelable: true });
  cancelled.preventDefault();
  view.links[0].dispatchEvent(cancelled);
  view.flushFrames();
  assert.equal(view.heading.focusCalls.length, 0);
  initInquiryNavigation(view.section);
  click(view.links[0]);
  assert.equal(view.heading.focusCalls.length, 0);
  view.flushFrames();
  assert.equal(view.heading.focusCalls.length, 1);
});
