import type { Coordinates } from '../types/taxi';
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

export function build2GisLink(coords: Coordinates): string {
  return `https://2gis.kz/routeSearch/rsType/car/to/${coords.lng.toFixed(6)},${coords.lat.toFixed(6)}`;
}

export function buildGoogleMapsLink(coords: Coordinates): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${coords.lat.toFixed(6)},${coords.lng.toFixed(6)}&travelmode=driving`;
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
