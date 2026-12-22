import { inquiryTypes, type InquiryType } from '../src/data/inquiries.ts';
import { publicHttpsUrl } from '../src/lib/public-url.ts';

export interface InquiryLinks {
  CATALOGUE_URL?: string;
  PORTFOLIO_URL?: string;
}

const inbox = 'hello@golivedigital.co';
const sender = `GoLive Digital Solutions <${inbox}>`;

function escapeHtml(text: string) {
  return text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
}

function email(subject: string, paragraphs: string[], action?: string, url?: string) {
  const button = url && action
    ? `<p style="margin:28px 0"><a href="${escapeHtml(url)}" style="display:inline-block;padding:13px 24px;background:#0092FD;color:#fff;font-weight:bold;border-radius:32px;text-decoration:none">${action}</a></p>`
    : '';
  return {
    from: sender,
    subject,
    text: [...paragraphs, url && action && `${action}: ${url}`, `GoLive Digital Solutions\n${inbox}`].filter(Boolean).join('\n\n'),
    html: `<!doctype html><html lang="en"><body style="margin:0;background:#f6f8fb;padding:24px 12px;color:#262626;font:16px/1.55 Gabarito,Arial,sans-serif">
      <div style="max-width:540px;margin:auto;background:#fff;padding:28px;border-radius:18px;overflow-wrap:anywhere">
        <img src="https://golivedigital.co/assets/glds-logo_full-horizontal.png" width="160" alt="GoLive Digital Solutions">
        <h1 style="margin:26px 0 18px;font-size:24px;line-height:1.25">${escapeHtml(subject)}</h1>
        ${paragraphs.map(p => `<p>${escapeHtml(p).replace(/\r?\n/g, '<br>')}</p>`).join('')}
        ${button}
        <p style="margin-top:26px;font-size:14px">GoLive Digital Solutions<br><a href="mailto:${inbox}" style="color:#005898">${inbox}</a></p>
      </div></body></html>`,
  };
}

// Only catalogue data, known service labels and operator-configured links go to visitors.
function confirmation(type: InquiryType, url: string | undefined, services: string, plan?: string) {
  const reply = 'If a call would help, we’ll suggest available times by email. You can reply here to add anything.';
  switch (type) {
    case 'goforward-package':
      return email('We received your GoForward inquiry', [
        plan ? `Your selection\n${plan}\n\nWe’ll review your goals and confirm the scope and price with you before work begins.`
          : 'Thanks for telling us about your project. We’ll review your goals and suggest a GoForward package that fits.',
        reply,
      ]);
    case 'individual-service':
      return email('We received your service inquiry', [
        services ? `Thanks for reaching out about ${services}.` : 'Thanks for telling us what you need.',
        'We’ll review your goals and email you a suggested starting point.', reply,
      ]);
    case 'custom-project':
      return email('We received your custom project inquiry', [
        services ? `Thanks for sharing your plans for ${services}.` : 'Thanks for sharing your plans.',
        'We’ll get in touch to discuss your priorities, timeline and project scope.', reply,
      ]);
    case 'question':
      return email('We received your question', [
        'Thanks for getting in touch. Our team will review your message and reply by email.', reply,
      ]);
    case 'not-sure-yet':
      return email('Let’s find the right starting point', [
        'You don’t need to choose a service yet. We’ll read through what you shared and email you our recommendation.', reply,
      ]);
    case 'catalogue-request': {
      return email(url ? 'Your GoForward catalogue' : 'We received your catalogue request', [
        url ? 'Use the catalogue to compare starting prices, what’s included and available add-ons.'
          : 'Thanks for your interest in GoForward. We’ll follow up by email to help you compare packages and add-ons.',
        'If you’re deciding between packages, reply and tell us what you have in mind.',
      ], 'View catalogue', url);
    }
    case 'portfolio-request': {
      return email(url ? 'Your GoLive portfolio link' : 'We received your portfolio request', [
        url ? 'Here’s a selection of our work. If a project catches your eye, reply and tell us what you liked about it.'
          : 'Thanks for asking to see our work. We’ll follow up by email about examples relevant to your project.',
      ], 'Explore our work', url);
    }
  }
}

export function inquiryEmails(
  values: { name: string; email: string; business_name: string; inquiry_type: string; message: string },
  links: InquiryLinks, services: string, plan?: { category: string; name: string; price: string },
) {
  const type = inquiryTypes.find(item => item.value === values.inquiry_type)!;
  const url = type.value === 'catalogue-request' ? publicHttpsUrl(links.CATALOGUE_URL)
    : type.value === 'portfolio-request' ? publicHttpsUrl(links.PORTFOLIO_URL) : undefined;
  const followUp = type.value.endsWith('-request') && !url;
  const subject = plan ? `${plan.category} | ${plan.name}` : type.label;
  const selection = plan && `${plan.category} · ${plan.name} · From ${plan.price}`;
  const message = values.message.replaceAll('\r\n', '\n');
  const details = selection && message.startsWith(selection + '\n') ? message.slice(selection.length + 1) : message;
  const notification = email(`${followUp ? 'Follow-up needed' : 'New inquiry'} | ${subject}`, [
    ...(followUp ? ['The confirmation includes no download link. Reply to this email to follow up with the visitor.'] : []),
    `Name: ${values.name}\nEmail: ${values.email}\nBusiness: ${values.business_name || 'Not provided'}`,
    plan ? `Category: ${plan.category}\nPackage: ${plan.name}\nStarting price: ${plan.price}` : `Inquiry type: ${type.label}`,
    ...(type.value === 'custom-project' && services ? [`Services: ${services}`] : []),
    details,
  ]);
  return [
    { ...notification, to: [inbox], reply_to: values.email },
    { ...confirmation(type.value, url, services, selection), to: [values.email], reply_to: inbox },
  ];
}
