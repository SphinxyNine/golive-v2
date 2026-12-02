import { publicHttpsUrl } from '../lib/public-url';

export const contact = {
  email: 'hello@golivedigital.co',
  formEndpoint: publicHttpsUrl(import.meta.env.PUBLIC_INQUIRY_FORM_ENDPOINT),
  privacyPolicyUrl: publicHttpsUrl(import.meta.env.PUBLIC_PRIVACY_POLICY_URL) ?? '/privacy/',
};
