import { inquiryEndpoint, publicHttpsUrl } from '../lib/public-url';

const formEndpoint = inquiryEndpoint(import.meta.env.PUBLIC_INQUIRY_FORM_ENDPOINT);
const turnstileSiteKey = import.meta.env.PUBLIC_TURNSTILE_SITE_KEY?.trim();
if (formEndpoint === '/api/inquiry' && !turnstileSiteKey) {
  throw new Error('PUBLIC_TURNSTILE_SITE_KEY is required when using the Resend inquiry endpoint.');
}

export const contact = {
  email: 'hello@golivedigital.co',
  formEndpoint,
  usesResend: formEndpoint === '/api/inquiry',
  turnstileSiteKey,
  privacyPolicyUrl: publicHttpsUrl(import.meta.env.PUBLIC_PRIVACY_POLICY_URL) ?? '/privacy/',
};
