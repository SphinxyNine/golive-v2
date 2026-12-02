export function setFieldError(error: HTMLElement | null, message: string) {
  if (!error) return;
  const text = error.querySelector<HTMLElement>('[data-field-error-text]') ?? error;
  text.textContent = message;
  error.hidden = !message;
}

export function setSubmitting(button: HTMLButtonElement, busy: boolean) {
  button.dataset.loading = String(busy);
  button.setAttribute('aria-disabled', String(button.disabled));
}
