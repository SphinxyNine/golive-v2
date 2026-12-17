/** Public form and policy destinations must not contain credentials. */
export function publicHttpsUrl(value: string | undefined) {
  if (!value?.trim()) return undefined;
  try {
    const url = new URL(value.trim());
    return url.protocol === 'https:' && !url.username && !url.password ? url.href : undefined;
  } catch {
    return undefined;
  }
}

/** Only the built-in inquiry route may use a relative URL. */
export function inquiryEndpoint(value: string | undefined) {
  return value?.trim() === '/api/inquiry' ? '/api/inquiry' : publicHttpsUrl(value);
}
