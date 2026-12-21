import { initProjectPicker } from './project-picker';
import { createInquirySender } from '../lib/inquiry-submission';
import { inquiryEndpoint } from '../lib/public-url';
import { inquiryEmailHref } from '../data/inquiries';

const dialog = document.querySelector<HTMLDialogElement>('#project-dialog')!;
const form = dialog.querySelector('form')!;
const syncPickers = initProjectPicker(dialog);
const find = (selector: string) => dialog.querySelector<HTMLElement>(selector)!;
const field = (name: string) => form.elements.namedItem(name) as HTMLInputElement | HTMLSelectElement | RadioNodeList;
const actionLabel = find('[data-action-label]');
const summary = find('[data-summary]');
const scrollArea = find('.project-body');
const value = (name: string) => field(name).value.trim();
const panels = Array.from(form.querySelectorAll<HTMLFieldSetElement>('[data-step]'));
const topics = Array.from(form.querySelectorAll<HTMLInputElement>('[name=topic]'));
const [packages, unsure] = topics.slice(-2);
const pack = field('package_id') as HTMLSelectElement;
const selected = () => topics.filter(topic => topic.checked);
const endpoint = inquiryEndpoint(form.dataset.endpoint);
const send = createInquirySender(endpoint);
const progress = dialog.querySelector('progress')!;
const submit = form.querySelector('button[type=submit]') as HTMLButtonElement;
const emailLink = form.querySelector<HTMLAnchorElement>('.project-email a')!;
const noteDrafts = new Map<string, string>();
let step = 0;
let context = '';
let busy = false;
let opener: HTMLElement | null = null;
const short = () => ['catalogue-request','portfolio-request'].includes(context);
const requestTitle = () => context === 'catalogue-request' ? 'Request the catalogue' : 'Request our portfolio';
const submitLabel = () => short() ? 'Send request' : 'Send inquiry';

async function celebrateInquiry() {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const { default: confetti } = await import('canvas-confetti');
  if (!dialog.open || find('[data-success]').hidden) return;

  const canvas = dialog.querySelector('canvas')!;
  const burst = confetti.create(canvas, { resize: true });
  dialog.addEventListener('close', () => burst.reset(), { once: true });
  const bounds = dialog.getBoundingClientRect();
  const compact = canvas.clientWidth <= 620;
  const x = (bounds.left + 8) / canvas.clientWidth;
  const y = Math.min(bounds.bottom / canvas.clientHeight, 0.62);
  const options = {
    colors: ['#0092fd', '#66befe', '#005898', '#27d7bd', '#ffbf47', '#ff6484'],
    particleCount: compact ? 26 : 42,
    spread: 74,
    startVelocity: compact ? 28 : 36,
    ticks: 100,
    scalar: 0.85,
  };
  const angle = compact ? 65 : 92;
  burst({ ...options, angle, origin: { x, y } });
  burst({ ...options, angle: 180 - angle, origin: { x: 1 - x, y } });
}

function projectDetails() {
  const rows = [
    ['Business', value('business_description')],
    ['Goal', value('goal')],
    ['Website', value('site')],
  ];
  for (const label of form.querySelectorAll<HTMLElement>('[data-follow]:not([hidden])')) {
    const area = label.dataset.follow!;
    rows.push([area + ' project', value(area)]);
  }
  if (!find('[data-budget]').hidden) rows.push(['Budget (USD)', value('budget')]);
  rows.push(['Timeline', value('timeline')]);
  return rows.filter(([, answer]) => answer);
}

function selectedGroup() {
  const group = pack.selectedOptions[0]?.parentElement;
  return packages.checked && group instanceof HTMLOptGroupElement ? group : null;
}

function selection() {
  const group = selectedGroup();
  if (group) return group.label + ' · ' + pack.selectedOptions[0].text;
  return selected().map(topic => topic.value).join(', ');
}

function details() {
  if (short()) return requestTitle();
  return [selection(), ...projectDetails().map(([name, answer]) => name + ': ' + answer)].join('\n');
}

function showReview() {
  find('[data-selection]').textContent = selection();
  summary.replaceChildren();
  for (const [name, answer] of projectDetails()) {
    const term = document.createElement('dt');
    const description = document.createElement('dd');
    term.textContent = name;
    description.textContent = answer;
    summary.append(term, description);
  }
}

function render(focus = true) {
  panels.forEach((panel, i) => { panel.hidden = i !== step; });
  const group = selectedGroup();
  find('.selected-package').hidden = !group || step === 3;
  if (group) {
    const [name, price] = pack.selectedOptions[0].text.split(' · ');
    find('[data-category]').textContent = group.label;
    find('[data-offer]').textContent = name;
    find('[data-price]').textContent = price;
  }
  panels[0].querySelector<HTMLElement>('.project-hint')!.hidden = Boolean(group);
  find('.topic-grid').hidden = Boolean(group);
  find('[data-packages]').hidden = !packages.checked;
  find('#package-label').hidden = Boolean(group);
  find('[data-services]').hidden = !group;
  const areas = group?.dataset.areas?.split(' ') ?? [];
  dialog.querySelectorAll<HTMLElement>('[data-follow]').forEach(label => {
    const area = label.dataset.follow!;
    label.hidden = !areas.includes(area) && !selected().some(t => t.value.startsWith(area));
  });
  find('[data-budget]').hidden = Boolean(group);
  find('[data-review]').hidden = short();
  find('[data-request-hint]').hidden = !short();
  find('[data-business]').hidden = short();
  if (step === 3 && !short() && focus) showReview();
  find('[data-back]').hidden = short() || step === 0;
  progress.hidden = short();
  progress.value = step + 1;
  find('#step-label').textContent = short() ? 'Get in touch' : 'Step ' + (step + 1) + ' of 4';
  find('#project-title').textContent = short() ? requestTitle()
    : step === 0 && group ? 'Your selected package' : panels[step].dataset.step!;
  actionLabel.textContent = step === 3 ? submitLabel() : 'Continue';
  submit.disabled = step === 3 && !endpoint;
  find('[data-email-prompt]').textContent = submit.disabled ? 'To inquire, email' : 'Prefer email?';
  find('[data-error]').textContent = '';
  if (focus) {
    dialog.scrollTop = 0;
    scrollArea.scrollTop = 0;
    dialog.querySelector('details')!.open = false;
    find('#project-title').focus({ preventScroll: true });
  }
}

form.addEventListener('input', event => {
  if (event.target instanceof HTMLElement) event.target.removeAttribute('aria-invalid');
});

form.addEventListener('change', event => {
  const changed = event.target;
  if (changed === pack) return render(false);
  if (!(changed instanceof HTMLInputElement) || !topics.includes(changed)) return;
  if (changed.checked) {
    if (changed === unsure || changed === packages) topics.forEach(t => { t.checked = t === changed; });
    else { packages.checked = false; unsure.checked = false; }
  }
  render(false);
  if (packages.checked) find('[data-packages]').scrollIntoView({ block: 'nearest' });
});

function clearPackage() {
  packages.checked = false;
  pack.value = '';
  context = '';
  step = 0;
  syncPickers();
}

find('[data-services]').onclick = () => {
  clearPackage();
  render();
};

function openInquiry(link: HTMLElement) {
  if (busy) return;
  opener = link.closest('[inert]') ? document.querySelector('.menu-toggle') : link;
  const next = link.dataset.inquiryType || '';
  const id = link.closest<HTMLElement>('[data-package-details]')?.dataset.packageDetails;
  if (next !== context && (short() || next.endsWith('-request'))) {
    noteDrafts.set(short() ? context : 'project', field('notes').value);
    field('notes').value = noteDrafts.get(next.endsWith('-request') ? next : 'project') ?? '';
  }
  emailLink.href = inquiryEmailHref(emailLink.textContent!.trim(), next);
  if (!next && packages.checked) clearPackage();
  const switchingContext = Boolean(next) && next !== context;
  if (short() || next.endsWith('-request') || switchingContext || id) {
    step = next.endsWith('-request') ? 3 : 0;
  }
  if (switchingContext && next !== 'goforward-package') {
    topics.forEach(topic => { topic.checked = false; });
    pack.value = '';
  }
  if (next || short()) context = next;
  if (next === 'goforward-package') {
    topics.forEach(t => { t.checked = t === packages; });
    pack.value = id || '';
  }
  syncPickers();
  form.hidden = false;
  find('[data-success]').hidden = true;
  dialog.showModal();
  render();
}
document.addEventListener('click', event => {
  if (!(event.target instanceof Element) || event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const link = event.target.closest<HTMLAnchorElement>('a[href="#start-project"], a[href="/#start-project"]');
  if (link) { event.preventDefault(); openInquiry(link); }
});
dialog.addEventListener('close', () => opener?.focus({preventScroll:true}));
dialog.addEventListener('cancel', event => { if (busy) event.preventDefault(); });
find('[data-close]').onclick = () => { if (!busy) dialog.close(); };
find('[data-back]').onclick = () => { step--; render(); };
find('[data-edit]').onclick = () => { step = 0; render(); };
form.addEventListener('submit', async event => {
  event.preventDefault();
  if (busy) return;
  if (step === 0 && !selected().length) {
    find('[data-error]').textContent = 'Choose a service, a package, or “I’m not sure yet”.';
    topics[0].focus();
    return;
  }
  for (const input of panels[step].querySelectorAll<HTMLInputElement>('input[required],textarea[required]')) {
    input.value = input.value.trim();
    if (!input.validity.valid) {
      input.setAttribute('aria-invalid', 'true');
      input.reportValidity();
      return;
    }
  }
  if (step < 3) { step++; render(); return; }

  const data = new FormData(form);
  const type = short() ? context : packages.checked ? 'goforward-package' : unsure.checked ? 'not-sure-yet' : context === 'custom-project' ? context : 'individual-service';
  const payload = new FormData();
  for (const name of ['name','email','_gotcha','cf-turnstile-response']) payload.set(name, data.get(name) || '');
  payload.set('business_name', short() ? '' : value('business_name'));
  payload.set('inquiry_type', type);
  if (type === 'individual-service') payload.set('services', selection());
  payload.set('message', [details(),value('notes')].filter(Boolean).join('\n\n'));
  if (!short() && packages.checked && pack.value) payload.set('package_id',pack.value);
  const error = find('[data-error]');
  if (endpoint === '/api/inquiry' && !payload.get('cf-turnstile-response')) {
    error.textContent = 'Please complete the security check, then send your inquiry.';
    return;
  }
  busy = true;
  form.inert = true;
  form.setAttribute('aria-busy', 'true');
  error.textContent = '';
  actionLabel.textContent = 'Sending…';
  const result = await send(payload);
  busy = false;
  form.inert = false;
  form.removeAttribute('aria-busy');
  const widget = form.querySelector<HTMLElement>('.cf-turnstile');
  try { if (widget) window.turnstile?.reset(widget); } catch { /* Email fallback remains available. */ }
  if (result.status === 'success') {
    const received = short() ? context.replace('-', ' ') : 'inquiry';
    form.reset();
    noteDrafts.clear();
    form.querySelectorAll('[aria-invalid]').forEach(control => control.removeAttribute('aria-invalid'));
    context = '';
    step = 0;
    form.hidden = true;
    progress.hidden = true;
    find('#step-label').textContent = 'GoLive Digital Solutions';
    find('#project-title').textContent = `We’ve received your ${received}.`;
    find('[data-success]').hidden = false;
    find('#project-title').focus();
    void celebrateInquiry().catch(() => { /* The confirmation works without animation. */ });
  } else {
    actionLabel.textContent = submitLabel();
    error.textContent = result.status === 'error' ? Object.values(result.fieldErrors)[0] || result.message : 'Please email us using the link below.';
  }
});
