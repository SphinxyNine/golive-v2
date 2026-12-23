import { inquiryEmailHref, serviceNames } from '../data/inquiries';
import { matchQuestion, suggestions } from '../data/liv-questions';
import { createInquirySender } from '../lib/inquiry-submission';
import { inquiryEndpoint } from '../lib/public-url';
import { celebrateInquiry } from './celebrate-inquiry';
import { track } from '../lib/analytics';

const liv = document.querySelector<HTMLDialogElement>('#liv-dialog')!;
const launch = document.querySelector<HTMLButtonElement>('#liv-launcher')!;
const faqLaunch = document.querySelector<HTMLButtonElement>('#faq-ask-liv')!;
const find = <T extends HTMLElement = HTMLElement>(selector: string) => liv.querySelector<T>(selector)!;
const thread = find('.liv-thread');
const transcript = find('.liv-history');
const back = find('[data-liv-back]');
const home = find('[data-liv-home]');
const message = find('footer [data-go]');
const form = find<HTMLFormElement>('#liv-form');
const notes = find<HTMLTextAreaElement>('textarea');
const subject = find('#liv-subject');
const submit = find<HTMLButtonElement>('footer [type=submit]');
const action = find('footer [type=submit] span');
const email = find<HTMLAnchorElement>('footer a');
const error = find('[role=alert]');
const endpoint = inquiryEndpoint(form.dataset.endpoint);
const send = createInquirySender(endpoint);
const drafts = new Map<string, string>();
const questions = find('[data-screen=questions]');
const answer = find('[data-screen=questions] .liv-bubble');
const typing = find('.liv-typing');
const choices = questions.querySelectorAll<HTMLButtonElement>('[data-ask]');
const more = find('[data-more]');
const ask = find<HTMLFormElement>('#liv-ask');
const input = find<HTMLInputElement>('#liv-ask input');
const askButton = find<HTMLButtonElement>('#liv-ask button');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const trail: {
  screen: HTMLElement; button: HTMLButtonElement; prompt: string; reply: string;
  faq?: ReturnType<typeof matchQuestion>; offset?: number;
}[] = [];
let replyTimer: number | undefined;
let current = find('[data-screen=home]');
let busy = false;
let draftKey = '';

function remember(button: HTMLButtonElement, reply = button.dataset.reply ?? button.textContent!) {
  const screen = button.closest<HTMLElement>('[data-screen]') ?? current;
  const prompt = screen.querySelector('.liv-bubble')!.textContent!;
  trail.push({ screen, button, prompt, reply });
}

function listQuestions(next = false) {
  const turn = trail.at(-1)!;
  const options = suggestions(trail.filter(entry => entry.screen === questions).map(entry => entry.faq?.id));
  let offset = turn.offset ?? 0;
  if (next) offset = offset + choices.length >= options.length ? 0 : offset + choices.length;
  turn.offset = offset;
  find('.liv-suggestions').hidden = !options.length;
  more.hidden = options.length <= choices.length;
  choices.forEach((button, index) => {
    const text = options[offset + index];
    button.hidden = !text;
    button.querySelector('span')!.textContent = text ?? '';
  });
}

function askQuestion(button: HTMLButtonElement, text: string) {
  if (!text || !typing.hidden) return;
  remember(button, text);
  trail.at(-1)!.faq = matchQuestion(text);
  show(questions);
}

more.onclick = () => {
  listQuestions(true);
  choices[0].focus();
};
choices.forEach(button => button.onclick = () => askQuestion(button, button.textContent!));
function updateAskButton() {
  askButton.disabled = !typing.hidden || !input.value.trim();
}
input.oninput = updateAskButton;
ask.onsubmit = event => {
  event.preventDefault();
  if (askButton.disabled) return;
  askQuestion(askButton, input.value.trim());
  input.value = '';
  askButton.disabled = true;
};

function prepareForm(button: HTMLButtonElement) {
  const { inquiryType: type, packageId, selection } = button.dataset;
  const services = type === 'custom-project' ? trail.at(-2)?.button.dataset.services : '';
  form.dataset.services = services || '';
  const catalogue = type === 'catalogue-request';
  const portfolio = type === 'portfolio-request';
  const question = type === 'question';
  const prompt = find('[data-screen=contact] .liv-bubble');
  prompt.textContent = catalogue ? 'Where should we send your GoForward catalogue?'
    : portfolio ? 'Where can we send examples of our work?'
    : question ? 'What would you like to ask our team?'
    : 'Tell us a little more and our team will reply by email.';
  subject.textContent = selection || services || (catalogue ? 'GoForward catalogue' : portfolio ? 'Portfolio samples' : 'Ask the GoLive team');
  find('[data-message]').hidden = catalogue;
  notes.disabled = catalogue;
  notes.required = !catalogue && !portfolio;
  find('[data-message] span').textContent = portfolio ? 'What would you like to see? (optional)'
    : services === serviceNames.funnels ? 'What would you like to build or automate?'
    : services ? 'What would you like to combine?' : question ? 'Your question' : 'Your message';
  notes.placeholder = portfolio ? 'A style, industry or type of project' : question ? 'Type your question here' : 'Share your goals or questions';
  const previous = trail.at(-2);
  const unanswered = question && current === questions && previous?.screen === questions && !previous.faq
    ? previous.reply : '';
  draftKey = unanswered ? 'question:' + unanswered : packageId || services || type!;
  notes.value = drafts.get(draftKey) ?? unanswered;
  error.textContent = '';
  action.textContent = question ? 'Send message' : catalogue || portfolio ? 'Send request' : 'Send inquiry';
  email.href = selection || services
    ? 'mailto:' + email.textContent + '?subject=' + encodeURIComponent('Project inquiry — ' + subject.textContent)
    : inquiryEmailHref(email.textContent!, type);
}

function show(screen: HTMLElement, restore?: HTMLButtonElement) {
  clearTimeout(replyTimer);
  typing.hidden = true;
  const contact = screen.dataset.screen === 'contact';
  const sent = screen.dataset.screen === 'sent';
  if (current.dataset.screen === 'contact' && !sent) drafts.set(draftKey, notes.value);
  current.hidden = true;
  current = screen;
  current.hidden = false;
  back.hidden = !trail.length || sent;
  home.hidden = contact || !trail.length;
  message.hidden = contact || sent;
  submit.hidden = !contact || !endpoint;
  find('footer small').hidden = !contact;

  // Keep past choices readable without leaving duplicate controls in the tab order.
  transcript.replaceChildren();
  for (const entry of trail) {
    const prompt = document.createElement('p');
    prompt.className = 'liv-bubble';
    prompt.textContent = entry.prompt;
    const reply = document.createElement('p');
    reply.className = 'liv-reply';
    reply.textContent = entry.reply;
    transcript.append(prompt, reply);
  }
  const bubble = current.querySelector<HTMLElement>('.liv-bubble')!;
  const animate = !restore && !sent && !reducedMotion.matches;
  if (current === questions) {
    const turn = trail.at(-1)!;
    const followUp = turn.screen === questions;
    answer.textContent = !followUp ? 'What would you like to know? Pick a question or type your own.'
      : turn.faq?.answer ?? 'I don’t have an answer for that yet. Choose “Leave a message” and I’ll copy your question into the form for our team.';
    listQuestions();
    if (followUp && animate) {
      typing.hidden = false;
      replyTimer = window.setTimeout(() => {
        const focused = document.activeElement === typing;
        typing.hidden = true;
        updateAskButton();
        if (focused) answer.focus({ preventScroll: true });
      }, 700);
    }
    updateAskButton();
  }
  const target = restore === askButton ? input : restore ?? (typing.hidden ? bubble : typing);
  target.focus({ preventScroll: true });
  const context = current === questions ? transcript.lastElementChild!.clientHeight + 12 : 0;
  thread.scrollTo({ top: transcript.offsetHeight - Math.min(context, thread.clientHeight / 3), behavior: animate ? 'smooth' : 'instant' });
  if (restore) target.scrollIntoView({ block: 'nearest' });
}

for (const trigger of [launch, faqLaunch]) {
  trigger.hidden = false;
  trigger.onclick = () => {
    trigger.focus({ preventScroll: true });
    liv.showModal();
    track('liv_open');
    if (trigger === faqLaunch && current !== questions) {
      trail.length = 0;
      remember(find<HTMLButtonElement>('[data-go=questions]'));
      show(questions);
    }
  };
}
liv.oncancel = event => { if (busy) event.preventDefault(); };
find('[data-liv-close]').onclick = () => { if (!busy) liv.close(); };
back.onclick = () => {
  const last = trail.pop()!;
  show(last.screen, last.button);
};
home.onclick = () => {
  trail.length = 0;
  ask.reset();
  askButton.disabled = true;
  show(find('[data-screen=home]'));
};
liv.onclick = event => {
  if (busy || !(event.target instanceof Element)) return;
  if (event.target === liv) {
    const box = liv.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) liv.close();
    return;
  }
  if (event.target.closest('a[href="#work"]')) liv.close();
  const button = event.target.closest<HTMLButtonElement>('[data-go]');
  if (!button) return;
  const screen = find('[data-screen="' + button.dataset.go + '"]');
  const previous = trail.findIndex(entry => entry.screen === screen);
  if (previous === -1) remember(button);
  else trail.splice(previous);
  if (button.dataset.go === 'contact') prepareForm(button);
  show(screen);
};

form.onsubmit = async event => {
  event.preventDefault();
  if (busy || !endpoint) return;
  for (const input of form.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('[required]')) input.value = input.value.trim();
  if (!form.reportValidity()) return;

  const { inquiryType, packageId } = trail.at(-1)!.button.dataset;
  const data = new FormData(form);
  if (endpoint === '/api/inquiry' && !data.get('cf-turnstile-response')) {
    error.textContent = 'Please complete the security check, then try again.';
    error.scrollIntoView({ block: 'nearest' });
    return;
  }
  data.set('inquiry_type', inquiryType!);
  data.set('business_name', '');
  if (packageId) data.set('package_id', packageId);
  if (form.dataset.services) data.set('services', form.dataset.services);
  if (!data.get('message')) data.set('message', 'Request for ' + subject.textContent);
  busy = true;
  form.inert = true;
  back.inert = submit.disabled = true;
  error.textContent = '';
  const label = action.textContent;
  action.textContent = 'Sending…';
  const result = await send(data);
  busy = false;
  form.inert = false;
  back.inert = submit.disabled = false;
  action.textContent = label;
  const widget = form.querySelector<HTMLElement>('.cf-turnstile');
  try { if (widget) window.turnstile?.reset(widget); } catch { /* Email remains available. */ }
  if (result.status !== 'success') {
    error.textContent = result.status === 'error' ? Object.values(result.fieldErrors)[0] || result.message : 'Please use the email link below.';
    error.scrollIntoView({ block: 'nearest' });
    return;
  }
  form.reset();
  drafts.clear();
  find('[data-success] .liv-bubble').textContent = 'Thanks! We’ve received your ' +
    (inquiryType === 'question' ? 'message' : inquiryType?.endsWith('-request') ? inquiryType.replace('-', ' ') : 'inquiry about ' + subject.textContent) +
    '. We’ll follow up by email.';
  show(find('[data-success]'));
  void celebrateInquiry(liv).catch(() => { /* The confirmation still works. */ });
};
