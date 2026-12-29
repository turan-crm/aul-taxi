import { extractKzDigits } from './phone';

export function buildTelLink(phone: string): string {
  const digits = extractKzDigits(phone);
  return `tel:+${digits}`;
}

export function buildWhatsAppLink(phone: string, text?: string): string {
  const digits = extractKzDigits(phone);
  const query = text ? `?text=${encodeURIComponent(text)}` : '';
  return `https://wa.me/${digits}${query}`;
}

export function normalizeInstagramUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (trimmed.startsWith('@')) {
    return `https://instagram.com/${trimmed.slice(1)}`;
  }
  return `https://instagram.com/${trimmed.replace(/^instagram\.com\//i, '')}`;
}
