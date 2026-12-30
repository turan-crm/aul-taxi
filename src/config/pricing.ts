import type { AppSettings, Coordinates, PlaceArea, RideFormat, RideScope } from '../types/taxi';

/**
 * Центральный конфиг карты, регионов и тарифов по умолчанию.
 * При подключении Supabase рекомендованные цены подгружаются из таблицы `settings`.
 */
export const MAP_CONFIG = {
  /** Центр по умолчанию: село Шорнак, Сауранский район, Туркестанская область */
  DEFAULT_CENTER: {
    lat: 43.40139,
    lng: 68.02493,
  } satisfies Coordinates,
  DEFAULT_ZOOM: 15,
  MIN_ZOOM: 9,
  MAX_ZOOM: 19,
  /** Ограничение поиска Nominatim границами Туркестанской области (west, north, east, south) */
  TURKESTAN_REGION_VIEWBOX: '66.8,44.4,71.2,40.4',
  /** Границы для определения населённого пункта по координатам */
  AREAS: {
    shornak: {
      center: { lat: 43.40139, lng: 68.02493 },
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
 * - «Ауыл арасында» (по аулу): 1000 ₸ (только весь салон)
 * - «Сауран ауданы бойынша»:
 *   - Для Туркестана (в Туркестан или из Туркестана): 500 ₸ за место, 2000 ₸ за весь салон
 *   - Для других направлений (село ↔ село без Туркестана): null — пассажир сам пишет цену.
 */
export function getRecommendedPrice(
  format: RideFormat,
  fromArea: PlaceArea = 'shornak',
  toArea: PlaceArea = 'turkestan',
  _distanceKm?: number,
  settings: AppSettings = DEFAULT_SETTINGS,
  rideScope: RideScope = 'district'
): number | null {
  if (rideScope === 'village') {
    return settings.priceLocal;
  }

  const involvesTurkestan =
    (fromArea === 'turkestan' || toArea === 'turkestan') &&
    fromArea !== toArea;

  if (!involvesTurkestan) {
    return null;
  }

  if (format === 'full') {
    return settings.priceFullCar;
  }

  return settings.pricePerSeat * format;
}
