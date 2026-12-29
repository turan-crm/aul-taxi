import type { Coordinates, Language, Place, RouteInfo } from '../types/taxi';

/**
 * Расстояние по прямой между двумя точками (км, формула гаверсинусов).
 */
export function haversineKm(a: Coordinates, b: Coordinates): number {
  const R = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h =
    sinLat * sinLat +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLng * sinLng;
  return R * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

/**
 * Запасной расчёт маршрута, если OSRM недоступен или медленная сеть.
 */
function buildFallbackRoute(from: Coordinates, to: Coordinates): RouteInfo {
  const straightKm = haversineKm(from, to);
  const approxRoadKm = Math.max(0.2, straightKm * 1.28);
  const avgSpeedKmh = approxRoadKm > 10 ? 60 : 32;
  const approxMin = Math.max(2, (approxRoadKm / avgSpeedKmh) * 60);

  return {
    coordinates: [
      [from.lat, from.lng],
      [to.lat, to.lng],
    ],
    distanceKm: Number(approxRoadKm.toFixed(1)),
    durationMin: Math.round(approxMin),
    isFallback: true,
  };
}

interface OsrmRouteResponse {
  code: string;
  routes?: Array<{
    distance: number; // meters
    duration: number; // seconds
    geometry: {
      type: 'LineString';
      coordinates: [number, number][]; // [lng, lat]
    };
  }>;
}

/**
 * Построение маршрута через бесплатный OSRM API.
 */
export async function fetchRoute(
  from: Coordinates,
  to: Coordinates,
  signal?: AbortSignal
): Promise<RouteInfo> {
  const url = `https://router.project-osrm.org/route/v1/driving/${from.lng},${from.lat};${to.lng},${to.lat}?overview=full&geometries=geojson&alternatives=false`;

  try {
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 6500);

    const onParentAbort = () => controller.abort();
    signal?.addEventListener('abort', onParentAbort);

    const response = await fetch(url, { signal: controller.signal });
    window.clearTimeout(timeoutId);
    signal?.removeEventListener('abort', onParentAbort);

    if (!response.ok) {
      return buildFallbackRoute(from, to);
    }

    const data = (await response.json()) as OsrmRouteResponse;
    const route = data.routes?.[0];
    if (data.code !== 'Ok' || !route) {
      return buildFallbackRoute(from, to);
    }

    return {
      coordinates: route.geometry.coordinates.map(([lng, lat]) => [lat, lng]),
      distanceKm: Number((route.distance / 1000).toFixed(1)),
      durationMin: Math.max(1, Math.round(route.duration / 60)),
      isFallback: false,
    };
  } catch (err) {
    if (signal?.aborted) {
      throw err;
    }
    return buildFallbackRoute(from, to);
  }
}

/**
 * Поиск ближайшего популярного места из нашей базы в пределах заданного радиуса.
 */
export function findNearestPlace(
  coords: Coordinates,
  places: Place[],
  maxKm = 0.6
): Place | null {
  let best: Place | null = null;
  let bestDist = maxKm;
  for (const p of places) {
    const d = haversineKm(coords, { lat: p.lat, lng: p.lng });
    if (d <= bestDist) {
      bestDist = d;
      best = p;
    }
  }
  return best;
}

/**
 * Обратное геокодирование через Nominatim (с быстрым фолбэком по координатам).
 */
export async function reverseGeocode(
  coords: Coordinates,
  lang: Language,
  signal?: AbortSignal
): Promise<string | null> {
  const params = new URLSearchParams({
    lat: coords.lat.toFixed(6),
    lon: coords.lng.toFixed(6),
    format: 'jsonv2',
    zoom: '18',
    addressdetails: '1',
    'accept-language': lang === 'kk' ? 'kk,ru' : 'ru,kk',
  });

  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?${params.toString()}`,
      { signal }
    );
    if (!res.ok) return null;
    const data = (await res.json()) as {
      name?: string;
      address?: {
        road?: string;
        pedestrian?: string;
        residential?: string;
        house_number?: string;
        village?: string;
        town?: string;
        city?: string;
        hamlet?: string;
        suburb?: string;
        neighbourhood?: string;
      };
    };
    const addr = data.address ?? {};
    const locality =
      addr.village || addr.town || addr.city || addr.hamlet || '';
    const roadName =
      addr.road ||
      addr.pedestrian ||
      addr.residential ||
      data.name ||
      addr.neighbourhood ||
      addr.suburb ||
      '';
    const street = roadName
      ? addr.house_number
        ? `${roadName}, ${addr.house_number}`
        : roadName
      : '';

    if (locality && street && !street.includes(locality)) {
      return `${locality}, ${street}`;
    }
    return street || locality || null;
  } catch {
    return null;
  }
}
