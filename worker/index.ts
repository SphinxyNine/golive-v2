import { inquiryTypes } from '../src/data/inquiries.ts';
import { inquiryFieldError } from '../src/lib/inquiry-submission.ts';

interface Env {
  ASSETS: { fetch(request: Request): Promise<Response> };
  RESEND_API_KEY?: string;
  TURNSTILE_SECRET_KEY?: string;
}

const inbox = 'hello@golivedigital.co';
const sender = `GoLive Digital Solutions <${inbox}>`;
const allowedHosts = new Set(['golivedigital.co', 'golive-v2.zyrnfausto.workers.dev']);
const fields = ['name', 'email', 'business_name', 'inquiry_type', 'message'] as const;
const maxBodyBytes = 32768;

function json(body: object, status = 200) {
  return Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
}

// Bound the bytes actually read, including requests without Content-Length.
async function readForm(request: Request) {
  const reader = request.body?.getReader();
  if (!reader) throw new Error('empty');
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > maxBodyBytes) {
      await reader.cancel();
      throw new Error('too_large');
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  return new Response(bytes, { headers: { 'Content-Type': request.headers.get('Content-Type')! } }).formData();
}

/** Injected fetch keeps tests completely separate from real email delivery. */
export async function handleInquiry(request: Request, env: Env, fetcher: typeof fetch = fetch) {
  if (request.method !== 'POST') {
    return new Response(null, { status: 405, headers: { Allow: 'POST', 'Cache-Control': 'no-store' } });
  }
  const url = new URL(request.url);
  if (url.protocol !== 'https:' || !allowedHosts.has(url.hostname) || request.headers.get('Origin') !== url.origin) {
    return json({ code: 'forbidden' }, 403);
  }
  if (!env.RESEND_API_KEY || !env.TURNSTILE_SECRET_KEY) return json({ code: 'unavailable' }, 503);
  if (Number(request.headers.get('Content-Length')) > maxBodyBytes) return json({ code: 'too_large' }, 413);
  if (!/^(multipart\/form-data|application\/x-www-form-urlencoded)(;|$)/i.test(request.headers.get('Content-Type') ?? '')) {
    return json({ code: 'unsupported_type' }, 415);
  }

  let data: FormData;
  try { data = await readForm(request); }
  catch (error) { return json({ code: 'invalid_body' }, error instanceof Error && error.message === 'too_large' ? 413 : 400); }
  for (const key of data.keys()) {
    if (data.getAll(key).length !== 1 || typeof data.get(key) !== 'string') return json({ code: 'invalid_body' }, 400);
  }
  if (data.get('_gotcha')) return json({ ok: true });

  const values = Object.fromEntries(fields.map(field => [field, String(data.get(field) ?? '').trim()])) as Record<typeof fields[number], string>;
  const errors = fields.flatMap(field => {
    const value = values[field];
    const invalidEmail = !/^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?)+$/.test(value);
    const message = inquiryFieldError(field, value, { typeMismatch: field === 'email' && invalidEmail });
    if (message) return [{ field, message }];
    if (/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(value) || (field !== 'message' && /[\r\n]/.test(value))) {
      return [{ field, message: 'Please remove unsupported characters.' }];
    }
    return [];
  });
  if (errors.length) return json({ errors }, 422);
  const submissionId = String(data.get('submission_id') ?? '');
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(submissionId)) {
    return json({ code: 'invalid_submission' }, 400);
  }
  const token = String(data.get('cf-turnstile-response') ?? '');
  if (!token || token.length > 2048) return json({ code: 'challenge_failed' }, 400);

  try {
    const verification = await fetcher('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(5000),
      body: JSON.stringify({ secret: env.TURNSTILE_SECRET_KEY, response: token, remoteip: request.headers.get('CF-Connecting-IP') ?? undefined }),
    });
    if (!verification.ok) return json({ code: 'unavailable' }, 503);
    const result = await verification.json() as { success?: boolean; hostname?: string; action?: string };
    if (result.success !== true || result.hostname !== url.hostname || result.action !== 'inquiry') {
      return json({ code: 'challenge_failed' }, 400);
    }

    const type = inquiryTypes.find(item => item.value === values.inquiry_type)!;
    const emails: { from: string; to: string[]; reply_to: string; subject: string; text: string; html?: string }[] = [{
      from: sender, to: [inbox], reply_to: values.email,
      subject: `New GoLive inquiry: ${type.label}`,
      text: `Name: ${values.name}\nEmail: ${values.email}\nBusiness: ${values.business_name || 'Not provided'}\nInquiry type: ${type.label}\n\n${values.message}`,
    }];
    if (values.inquiry_type === 'goforward-package') {
      emails.push({
        from: sender, to: [values.email], reply_to: inbox,
        subject: 'We received your GoForward inquiry',
        text: `Hi there,\n\nThanks for your interest in GoForward. We've received your inquiry and will review your project details to help you choose the right package.\n\nOur team will contact you with the next steps. If you have anything to add, reply to this email.\n\nGoLive Digital Solutions\n${inbox}`,
        html: `<html lang="en"><body style="margin:0;padding:24px;background:#f6f8fb;font-family:Arial,sans-serif;color:#262626"><main style="max-width:560px;margin:auto;background:#fff;padding:32px;border-radius:20px"><p style="font-weight:bold;color:#0092fd">GoLive Digital Solutions</p><h1 style="font-size:26px;line-height:1.3">We received your GoForward inquiry</h1><p style="line-height:1.6">Hi there,</p><p style="line-height:1.6">Thanks for your interest in GoForward. We've received your inquiry and will review your project details to help you choose the right package.</p><p style="line-height:1.6">Our team will contact you with the next steps. If you have anything to add, reply to this email.</p><p style="line-height:1.6">GoLive Digital Solutions<br><a href="mailto:${inbox}" style="color:#005898">${inbox}</a></p></main></body></html>`,
      });
    }
    // Bind the retry key to validated content. Challenge tokens can change on retry.
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(values)));
    const hash = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
    const response = await fetcher('https://api.resend.com/emails/batch', {
      method: 'POST', signal: AbortSignal.timeout(10000),
      headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json', 'Idempotency-Key': `inquiry-${submissionId}-${hash}` },
      body: JSON.stringify(emails),
    });
    if (!response.ok) return json({ code: 'delivery_failed' }, response.status === 429 ? 429 : 502);
    const sent = await response.json() as { data?: { id?: string }[] };
    if (!Array.isArray(sent.data) || sent.data.length !== emails.length || sent.data.some(email => !email.id)) {
      return json({ code: 'delivery_failed' }, 502);
    }
    return json({ ok: true });
  } catch {
    // Never expose provider errors, submitted details, or API keys to the browser/logs.
    return json({ code: 'unavailable' }, 503);
  }
}

export default {
  async fetch(request: Request, env: Env) {
    const path = new URL(request.url).pathname;
    if (path === '/api/inquiry') return handleInquiry(request, env);
    if (path.startsWith('/api/')) return json({ code: 'not_found' }, 404);
    return env.ASSETS.fetch(request);
  },
};
