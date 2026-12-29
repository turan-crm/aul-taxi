import type { AppSettings, Coordinates, PlaceArea, RideFormat, RideScope } from '../types/taxi';

/**
 * Центральный конфиг карты, регионов и тарифов по умолчанию.
 * При подключении Supabase рекомендованные цены подгружаются из таблицы `settings`.
 */
export const MAP_CONFIG = {
  /** Центр по умолчанию: село Шорнак, Сауранский район, Туркестанская область */
  DEFAULT_CENTER: {
    lat: 43.47,
    lng: 68.095,
  } satisfies Coordinates,
  DEFAULT_ZOOM: 15,
  MIN_ZOOM: 9,
  MAX_ZOOM: 19,
  /** Ограничение поиска Nominatim границами Туркестанской области (west, north, east, south) */
  TURKESTAN_REGION_VIEWBOX: '66.8,44.4,71.2,40.4',
  /** Границы для определения населённого пункта по координатам */
  AREAS: {
    shornak: {
      center: { lat: 43.47, lng: 68.095 },
      radiusKm: 6,
    },
    turkestan: {
      center: { lat: 43.3019, lng: 68.2692 },
      radiusKm: 12,
    },
  },
} as const;

export const DEFAULT_SETTINGS: AppSettings = {
  pricePerSeat: 500,
  priceFullCar: 2000,
  priceLocal: 1000,
};

export const PRICING_CONFIG = {
  currency: '₸',
  intercityBaseKm: 30,
  extraKmRatePerSeat: 20,
  minPrice: 100,
  maxPrice: 100000,
} as const;

/**
 * Рассчитать рекомендованную цену поездки:
 * - «Ауыл арасында» (по аулу): 1000 ₸ (из settings.priceLocal)
 * - «Сауран ауданы бойынша» (между аулами / Шорнак ↔ Туркестан):
 *   500 ₸ за место, 2000 ₸ за весь салон.
 */
export function getRecommendedPrice(
  format: RideFormat,
  fromArea: PlaceArea = 'shornak',
  toArea: PlaceArea = 'turkestan',
  distanceKm?: number,
  settings: AppSettings = DEFAULT_SETTINGS,
  rideScope: RideScope = 'district'
): number {
  if (rideScope === 'village') {
    return settings.priceLocal;
  }

  const isLocalShornak = fromArea === 'shornak' && toArea === 'shornak';
  const isLocalTurkestan = fromArea === 'turkestan' && toArea === 'turkestan';

  if (isLocalShornak || isLocalTurkestan) {
    return settings.priceLocal;
  }

  const isLongRoute =
    typeof distanceKm === 'number' && distanceKm > PRICING_CONFIG.intercityBaseKm + 4;

  const extraPerSeat = isLongRoute
    ? Math.round(
        ((distanceKm - PRICING_CONFIG.intercityBaseKm) *
          PRICING_CONFIG.extraKmRatePerSeat) /
          100
      ) * 100
    : 0;

  if (format === 'full') {
    return settings.priceFullCar + extraPerSeat * 4;
  }

  return settings.pricePerSeat * format + extraPerSeat * format;
}
