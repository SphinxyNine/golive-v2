import { createInquirySender, inquiryFieldError } from '../lib/inquiry-submission.ts';
import { setFieldError as setInlineError, setSubmitting } from '../lib/form-feedback.ts';
import { notify } from '../lib/notifications.ts';
import { inquiryEndpoint } from '../lib/public-url.ts';

export function initInquiryForm(form: HTMLFormElement) {
  if (form.dataset.inquiryReady) return;
  form.dataset.inquiryReady = 'true';
  const endpoint = inquiryEndpoint(form.dataset.endpoint);
  const send = createInquirySender(endpoint);
  const fields = Array.from(form.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('.inquiry-field input, .inquiry-field textarea'));
  const choices = fields.filter((field): field is HTMLInputElement => field.type === 'radio');
  const entries = fields.filter(field => field.type !== 'radio');
  // Treat the native radio group as one field, in its document-order position.
  const targets = fields.filter(field => field.type !== 'radio' || field === choices[0]);
  const group = form.querySelector<HTMLFieldSetElement>('[data-inquiry-choices]')!;
  const selectedType = () => choices.find(choice => choice.checked)?.value ?? '';
  const submit = form.querySelector<HTMLButtonElement>('button[type="submit"]')!;
  const label = submit.querySelector<HTMLElement>('[data-submit-label]')!;
  const status = form.querySelector<HTMLElement>('[data-inquiry-status]')!;
  let busy = false;
  const touched = new Set<typeof fields[number]>();
  const notificationId = 'project-inquiry';
  form.noValidate = true;
  submit.disabled = !endpoint;

  function setFieldError(field: typeof fields[number], message: string) {
    const error = form.querySelector<HTMLElement>('[data-field-error="' + field.name + '"]');
    const controls = field.type === 'radio' ? [...choices, group] : [field];
    controls.forEach(control => control.setAttribute('aria-invalid', String(Boolean(message))));
    setInlineError(error, message);
  }

  function validate(field: typeof fields[number]) {
    const message = inquiryFieldError(field.name, field.type === 'radio' ? selectedType() : field.value, field.validity);
    setFieldError(field, message);
    return !message;
  }

  function feedback(message: string, state: 'sending' | 'success' | 'error') {
    status.textContent = message;
    status.dataset.state = state;
    status.hidden = false;
  }

  function focusInvalid(options?: FocusOptions) {
    const invalid = targets.find(field => field.getAttribute('aria-invalid') === 'true');
    const control = invalid?.type === 'radio' ? choices.find(choice => choice.checked) ?? choices[0] : invalid;
    control?.focus(options);
  }

  entries.forEach((field) => {
    field.addEventListener('blur', () => { touched.add(field); validate(field); });
    field.addEventListener('input', () => {
      if (touched.has(field)) validate(field);
      if (!busy) status.hidden = true;
    });
    field.addEventListener('change', () => { touched.add(field); validate(field); });
  });

  choices.forEach(choice => choice.addEventListener('change', () => {
    touched.add(choices[0]);
    validate(choices[0]);
    if (!busy) status.hidden = true;
  }));
  group.addEventListener('focusout', event => {
    // Moving between options is still interaction with the same field.
    if (!group.contains(event.relatedTarget as Node | null) && !busy) {
      touched.add(choices[0]);
      validate(choices[0]);
    }
  });

  group.addEventListener('inquiry-context', () => {
    if (busy) return;
    if (selectedType()) validate(choices[0]);
    else {
      setFieldError(choices[0], '');
      touched.delete(choices[0]);
    }
    status.hidden = true;
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (busy) return;
    if (!endpoint) {
      notify.warning('Use the email link beneath the form.', { id: notificationId });
      form.closest('[data-inquiry-section]')?.querySelector<HTMLAnchorElement>('[data-inquiry-email]')?.focus();
      return;
    }
    targets.forEach(field => touched.add(field));
    const valid = targets.map(validate).every(Boolean);
    if (!valid) {
      focusInvalid();
      return;
    }
    // Freeze the fields while sending so success cannot clear newer unsent edits.
    const data = new FormData(form);
    for (const field of entries) data.set(field.name, field.value.trim());
    data.set('inquiry_type', selectedType());
    if (endpoint === '/api/inquiry' && !data.get('cf-turnstile-response')) {
      const message = 'Please complete the security check before sending. If it does not load, refresh the page or use the email link below.';
      feedback(message, 'error');
      notify.error('Security check needed', { id: notificationId, message });
      return;
    }
    busy = true;
    submit.disabled = true;
    setSubmitting(submit, true);
    entries.forEach(field => { field.readOnly = true; });
    choices.forEach(choice => { choice.disabled = true; });
    group.disabled = true;
    form.setAttribute('aria-busy', 'true');
    label.textContent = 'Sending…';
    feedback('Sending your inquiry…', 'sending');
    notify.loading('Sending your inquiry', { id: notificationId });

    const result = await send(data);
    const challenge = form.querySelector<HTMLElement>('.cf-turnstile');
    // A blocked widget must not leave the form frozen after a completed request.
    try { if (challenge) window.turnstile?.reset(challenge); } catch { /* The visitor can refresh or email us. */ }
    busy = false;
    entries.forEach(field => { field.readOnly = false; });
    choices.forEach(choice => { choice.disabled = false; });
    group.disabled = false;
    submit.disabled = !endpoint;
    setSubmitting(submit, false);
    form.setAttribute('aria-busy', 'false');
    label.textContent = 'Send Inquiry';
    if (result.status === 'success') {
      form.reset();
      targets.forEach((field) => setFieldError(field, ''));
      touched.clear();
      const message = "Thanks for your inquiry. We'll review your details and get back to you to discuss the next steps.";
      feedback(message, 'success');
      notify.success('Inquiry submitted', { id: notificationId, message });
    } else if (result.status === 'error') {
      targets.forEach((field) => setFieldError(field, result.fieldErrors[field.name] ?? ''));
      feedback(result.message, 'error');
      notify.error('Inquiry could not be submitted', { id: notificationId, message: result.message });
      focusInvalid({ preventScroll: true });
    }
  });
}
