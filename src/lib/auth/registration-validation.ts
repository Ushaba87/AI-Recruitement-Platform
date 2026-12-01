const EMAIL_LOCAL_PART_PATTERN = /^[A-Z0-9.!#$%&'*+/=?^_`{|}~-]+$/i;
const EMAIL_DOMAIN_LABEL_PATTERN = /^[A-Z0-9](?:[A-Z0-9-]{0,61}[A-Z0-9])?$/i;
const EMAIL_TLD_PATTERN = /^[A-Z]{2,63}$/i;

export function isValidRegistrationEmail(value: string): boolean {
  const email = value.trim();
  if (!email || email.length > 254) return false;

  const atIndex = email.indexOf('@');
  if (atIndex <= 0 || atIndex !== email.lastIndexOf('@')) return false;

  const localPart = email.slice(0, atIndex);
  const domain = email.slice(atIndex + 1);
  if (
    localPart.length > 64 ||
    localPart.startsWith('.') ||
    localPart.endsWith('.') ||
    localPart.includes('..') ||
    !EMAIL_LOCAL_PART_PATTERN.test(localPart) ||
    domain.length > 253
  ) return false;

  const labels = domain.split('.');
  if (labels.length < 2 || labels.some((label) => !EMAIL_DOMAIN_LABEL_PATTERN.test(label))) return false;
  return EMAIL_TLD_PATTERN.test(labels[labels.length - 1]);
}

export function isValidPhoneNumber(value: string): boolean {
  const phone = value.trim();
  const digitCount = phone.replace(/\D/g, '').length;
  return digitCount >= 7 && digitCount <= 15 && /^\+?[\d\s().-]+$/.test(phone);
}

export function getRegistrationPasswordError(password: string): string | null {
  if (password.length < 8) return 'Your password must contain at least 8 characters.';
  if (new TextEncoder().encode(password).length > 72) return 'Your password must be no longer than 72 bytes.';
  if (!/[A-Z]/.test(password)) return 'Add at least one uppercase letter to your password.';
  if (!/[a-z]/.test(password)) return 'Add at least one lowercase letter to your password.';
  if (!/[0-9]/.test(password)) return 'Add at least one number to your password.';
  if (!/[^A-Za-z0-9\s]/.test(password)) return 'Add at least one special character to your password.';
  return null;
}
