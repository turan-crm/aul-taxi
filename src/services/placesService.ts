import { MAP_CONFIG } from '../config/pricing';
import type { Coordinates, Language, Place, PlaceArea } from '../types/taxi';
import { haversineKm } from './routingService';

/**
 * Нормализация казахских и русских букв для мгновенного умного поиска.
 * Например, запрос «Турк» найдёт «Түркістан», а «Тұр» — «Туран».
 */
export function normalizeText(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/ә/g, 'а')
    .replace(/ғ/g, 'г')
    .replace(/қ/g, 'к')
    .replace(/ң/g, 'н')
    .replace(/ө/g, 'о')
    .replace(/ұ/g, 'у')
    .replace(/ү/g, 'у')
    .replace(/һ/g, 'х')
    .replace(/і/g, 'и')
    .replace(/ё/g, 'е')
    .replace(/[-—–,./()]+/g, ' ')
    .replace(/\s+/g, ' ');
}

/**
 * Определить населённый пункт (Шорнак / Туркестан / другое) по координатам.
 */
export function detectArea(coords: Coordinates): PlaceArea {
  const distShornak = haversineKm(coords, MAP_CONFIG.AREAS.shornak.center);
  if (distShornak <= MAP_CONFIG.AREAS.shornak.radiusKm) return 'shornak';

  const distTurkestan = haversineKm(coords, MAP_CONFIG.AREAS.turkestan.center);
  if (distTurkestan <= MAP_CONFIG.AREAS.turkestan.radiusKm) return 'turkestan';

  return 'other';
}

export function getPlaceName(place: Place, lang: Language): string {
  return lang === 'kk' ? place.nameKk || place.nameRu : place.nameRu || place.nameKk;
}

export function getPlaceShortName(place: Place, lang: Language): string {
  if (lang === 'kk') return place.shortKk || place.nameKk || place.nameRu;
  return place.shortRu || place.nameRu || place.nameKk;
}

/**
 * Поиск по локальной (народной) базе мест.
 * Архитектура подготовлена к подключению Supabase (`places` table).
 */
export function searchLocalPlaces(places: Place[], query: string): Place[] {
  const q = normalizeText(query);
  const sortByRank = (a: Place, b: Place) => {
    const pinDiff = Number(Boolean(b.isPinned)) - Number(Boolean(a.isPinned));
    if (pinDiff !== 0) return pinDiff;
    return (b.usageCount ?? 1) - (a.usageCount ?? 1);
  };

  if (!q) return [...places].sort(sortByRank);

  // Синонимы популярных запросов
  const expanded = q
    .replace(/\bтурк\w*/g, 'туркист')
    .replace(/\bтуркест\w*/g, 'туркист')
    .replace(/\bшорн\w*/g, 'шорнак');

  const tokens = q.split(' ').filter(Boolean);
  const expTokens = expanded.split(' ').filter(Boolean);

  return places
    .map((place) => {
      const hay = normalizeText(
        [
          place.nameKk,
          place.nameRu,
          place.shortKk,
          place.shortRu,
          place.address,
          place.area === 'shornak' ? 'шорнак шорнақ аул' : '',
          place.area === 'turkestan' ? 'туркистан туркестан түркістан' : '',
        ]
          .filter(Boolean)
          .join(' ')
      );

      let score = 0;
      if (hay.includes(q)) score += 100;
      if (hay.includes(expanded)) score += 80;
      if (tokens.every((tok) => hay.includes(tok))) score += 60;
      else if (expTokens.every((tok) => hay.includes(tok))) score += 45;
      else return null;

      if (hay.startsWith(q) || hay.startsWith(expanded)) score += 25;
      if (place.isPinned || place.isDefault) score += 20;
      return { place, score };
    })
    .filter((item): item is { place: Place; score: number } => item !== null)
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return sortByRank(a.place, b.place);
    })
    .map((item) => item.place);
}

/**
 * Проверка дубликата перед сохранением нового адреса в народную базу.
 */
export function isDuplicatePlace(places: Place[], name: string): boolean {
  const target = normalizeText(name);
  if (!target) return true;
  return places.some(
    (p) =>
      normalizeText(p.nameKk) === target ||
      normalizeText(p.nameRu) === target ||
      (p.shortKk && normalizeText(p.shortKk) === target) ||
      (p.shortRu && normalizeText(p.shortRu) === target)
  );
}

export function createCustomPlace(
  rawName: string,
  coords: Coordinates,
  address?: string,
  source: 'user' | 'nominatim' = 'user'
): Place {
  const clean = rawName.trim();
  const area = detectArea(coords);
  return {
    id: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    nameKk: clean,
    nameRu: clean,
    shortKk: clean.length > 26 ? `${clean.slice(0, 26)}…` : clean,
    shortRu: clean.length > 26 ? `${clean.slice(0, 26)}…` : clean,
    area,
    lat: coords.lat,
    lng: coords.lng,
    isCustom: true,
    source,
    address,
    createdAt: new Date().toISOString(),
  };
}

interface NominatimItem {
  place_id: number;
  lat: string;
  lon: string;
  display_name: string;
  name?: string;
  address?: {
    road?: string;
    house_number?: string;
    village?: string;
    town?: string;
    city?: string;
    suburb?: string;
    neighbourhood?: string;
    county?: string;
    state?: string;
  };
}

/**
 * Подсказки адресов из OpenStreetMap Nominatim,
 * строго ограниченные Туркестанской областью.
 */
export async function searchNominatimTurkestan(
  query: string,
  lang: Language,
  signal?: AbortSignal
): Promise<Place[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) return [];

  const params = new URLSearchParams({
    q: trimmed,
    format: 'jsonv2',
    addressdetails: '1',
    limit: '6',
    countrycodes: 'kz',
    viewbox: MAP_CONFIG.TURKESTAN_REGION_VIEWBOX,
    bounded: '1',
    'accept-language': lang === 'kk' ? 'kk,ru' : 'ru,kk',
  });

  const response = await fetch(
    `https://nominatim.openstreetmap.org/search?${params.toString()}`,
    {
      signal,
      headers: {
        Accept: 'application/json',
      },
    }
  );

  if (!response.ok) {
    throw new Error(`Nominatim HTTP ${response.status}`);
  }

  const data = (await response.json()) as NominatimItem[];
  if (!Array.isArray(data)) return [];

  return data.map((item) => {
    const lat = parseFloat(item.lat);
    const lng = parseFloat(item.lon);
    const addr = item.address ?? {};
    const locality = addr.village || addr.town || addr.city || addr.county || '';
    const street = addr.road
      ? addr.house_number
        ? `${addr.road}, ${addr.house_number}`
        : addr.road
      : '';
    const primary =
      item.name ||
      street ||
      addr.neighbourhood ||
      addr.suburb ||
      item.display_name.split(',')[0].trim();

    const secondaryParts = [locality, street && street !== primary ? street : ''].filter(
      Boolean
    );
    const displayLabel =
      secondaryParts.length > 0 && !primary.includes(secondaryParts[0])
        ? `${primary}, ${secondaryParts[0]}`
        : primary;

    return {
      id: `osm-${item.place_id}`,
      nameKk: displayLabel,
      nameRu: displayLabel,
      shortKk: primary,
      shortRu: primary,
      area: detectArea({ lat, lng }),
      lat,
      lng,
      address: item.display_name,
      source: 'nominatim' as const,
    };
  });
}
