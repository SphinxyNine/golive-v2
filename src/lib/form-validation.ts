export interface FieldValidity { typeMismatch?: boolean; tooLong?: boolean; }

export function emailFieldError(value: string, validity: FieldValidity) {
  if (!value.trim()) return 'Please enter your email address.';
  if (validity.typeMismatch) return 'Please enter a valid email address.';
  if (validity.tooLong || value.trim().length > 254) return 'Please shorten your email address to 254 characters or fewer.';
  return '';
}
