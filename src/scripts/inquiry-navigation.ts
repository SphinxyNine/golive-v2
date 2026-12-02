import { inquiryTypes, inquiryEmailHref } from '../data/inquiries.ts';

/** Inquiry shortcuts work with the form and with the email-only fallback. */
export function initInquiryNavigation(section: HTMLElement) {
  if (section.dataset.inquiryNavigationReady === 'true') return;
  section.dataset.inquiryNavigationReady = 'true';
  const email = section.dataset.contactEmail;
  const emailLink = section.querySelector<HTMLAnchorElement>('[data-inquiry-email]');
  const form = section.querySelector<HTMLFormElement>('[data-inquiry-form]');
  const choices = Array.from(section.querySelectorAll<HTMLInputElement>('input[type="radio"][name="inquiry_type"]'));
  const group = section.querySelector<HTMLFieldSetElement>('[data-inquiry-choices]');
  const heading = section.querySelector<HTMLElement>('#inquiry-form-title');
  const selectedType = () => choices.find(choice => choice.checked)?.value;

  function updateEmail(type?: string) {
    if (email && emailLink) emailLink.href = inquiryEmailHref(email, type);
  }

  section.ownerDocument.querySelectorAll<HTMLAnchorElement>('a[href="#start-project"], a[href="/#start-project"]').forEach((link) => {
    link.addEventListener('click', (event) => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
      if (form?.getAttribute('aria-busy') !== 'true' && !group?.disabled && !choices.some(choice => choice.disabled)) {
        const type = inquiryTypes.find((item) => item.value === link.dataset.inquiryType)?.value ?? '';
        choices.forEach(choice => { choice.checked = choice.value === type; });
        group?.dispatchEvent(new Event('inquiry-context'));
        updateEmail(type);
      }
      // Wait for the native fragment navigation before focusing inside it.
      section.ownerDocument.defaultView?.requestAnimationFrame(() => {
        if (!event.defaultPrevented) heading?.focus({ preventScroll: true });
      });
    });
  });
  choices.forEach(choice => choice.addEventListener('change', () => updateEmail(selectedType())));
  form?.addEventListener('reset', () => queueMicrotask(() => updateEmail(selectedType())));
  updateEmail(selectedType());
}
