import { emailFieldError, type FieldValidity } from './form-validation.ts';
import { inquiryTypes } from '../data/inquiries.ts';

export type InquiryResult =
  | { status: 'success' }
  | { status: 'unavailable' | 'busy' }
  | { status: 'error'; message: string; fieldErrors: Record<string, string> };

export function inquiryFieldError(name: string, value: string, validity: FieldValidity) {
  if (name === 'email') return emailFieldError(value, validity);
  if (name !== 'business_name' && !value.trim()) {
    const required: Record<string, string> = {
      name: 'Please enter your name.',
      email: 'Please enter your email address.',
      inquiry_type: 'Please select an inquiry type.',
      message: 'Please tell us a little about your inquiry.',
    };
    return required[name] ?? '';
  }
  if (name === 'inquiry_type' && !inquiryTypes.some(type => type.value === value)) return 'Please select one of the available inquiry types.';
  const limits: Record<string, number> = { name: 100, business_name: 150, message: 5000 };
  if (validity.tooLong || (limits[name] && value.trim().length > limits[name])) return 'Please shorten this entry to the allowed length.';
  return '';
}

/** One sender per form prevents duplicate requests. No inquiry is stored locally. */
export function createInquirySender(endpoint: string | undefined, fetcher: typeof fetch = fetch) {
  let busy = false;
  return async (data: FormData): Promise<InquiryResult> => {
    if (!endpoint) return { status: 'unavailable' };
    if (busy) return { status: 'busy' };
    busy = true;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 20000);
    const message = "We couldn't send your inquiry. Please try again or use the email option below.";
    try {
      const response = await fetcher(endpoint, {
        method: 'POST', body: data, headers: { Accept: 'application/json' }, signal: controller.signal,
      });
      if (response.ok) return { status: 'success' };
      const body = await response.json().catch(() => null);
      const fieldErrors: Record<string, string> = {};
      const fields = ['name', 'email', 'business_name', 'inquiry_type', 'message'];
      if (Array.isArray(body?.errors)) {
        for (const error of body.errors) {
          if (fields.includes(error?.field) && typeof error.message === 'string') fieldErrors[error.field] = error.message;
        }
      }
      return {
        status: 'error', fieldErrors,
        message: response.status === 429 ? 'Please wait a moment before trying again, or use the email option below.' : message,
      };
    } catch {
      return { status: 'error', message, fieldErrors: {} };
    } finally {
      clearTimeout(timeout);
      busy = false;
    }
  };
}

