export const inquiryTypes = [
  { value: 'individual-service', label: 'Individual Service' },
  { value: 'goforward-package', label: 'GoForward Package' },
  { value: 'custom-project', label: 'Custom Project' },
  { value: "catalogue-request", label: "Catalogue Request" },
  { value: 'portfolio-request', label: 'Portfolio Request' },
  { value: 'not-sure-yet', label: 'Not Sure Yet' },
  { value: 'question', label: 'Question for GoLive' },
] as const;

export type InquiryType = typeof inquiryTypes[number]['value'];

export const serviceNames = {
  branding: 'Branding & Visual Identity',
  website: 'Website Design & Development',
  funnels: 'Funnels & Digital Systems',
  creative: 'Creative Design',
} as const;

export function inquiryEmailHref(email: string, type?: string) {
  const inquiry = inquiryTypes.find((item) => item.value === type);
  const subject = inquiry ? `Project inquiry — ${inquiry.label}` : 'Project inquiry';
  return `mailto:${email}?subject=${encodeURIComponent(subject)}`;
}

export const inquiryCopy = {
  title: ["Tell us what you're", 'working on.'],
  description: "Share a few details about your business and what you need help with. We'll review your inquiry and get back to you to discuss the next steps.",
  messagePlaceholder: "Tell us a little about your project, what you need help with, or the work you'd like to see.",
  privacy: "We'll use your details to respond to your inquiry and follow up on your request.",
};
