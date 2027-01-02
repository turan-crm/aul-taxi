import { DEFAULT_SETTINGS } from '../config/pricing';
import { DEFAULT_PLACES } from '../data/defaultPlaces';
import type {
  AdminSession,
  AppSettings,
  DriverApplication,
  DriverProfile,
  Language,
  Place,
  TripOrder,
  UserProfile,
} from '../types/taxi';

const KEYS = {
  lang: 'aul_taxi_lang',
  profile: 'aul_taxi_profile',
  driver: 'aul_taxi_driver',
  adminSession: 'aul_taxi_panel_session',
  places: 'aul_taxi_places',
  history: 'aul_taxi_history',
  activeOrderId: 'aul_taxi_active_order_id',
  settings: 'aul_taxi_settings',
  driverApps: 'aul_taxi_driver_apps',
  appMode: 'aul_taxi_app_mode',
} as const;

function safeParse<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function loadLanguage(): Language {
  try {
    const val = localStorage.getItem(KEYS.lang);
    return val === 'ru' ? 'ru' : 'kk';
  } catch {
    return 'kk';
  }
}

export function saveLanguage(lang: Language): void {
  try {
    localStorage.setItem(KEYS.lang, lang);
  } catch {
    // ignore
  }
}

export function loadUserProfile(): UserProfile | null {
  try {
    const parsed = safeParse<UserProfile | null>(
      localStorage.getItem(KEYS.profile),
      null
    );
    if (!parsed || !parsed.name?.trim() || !parsed.phone?.trim()) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveUserProfile(profile: UserProfile): void {
  try {
    localStorage.setItem(KEYS.profile, JSON.stringify(profile));
  } catch {
    // ignore
  }
}

export function loadDriverProfile(): DriverProfile | null {
  try {
    const parsed = safeParse<Partial<DriverProfile> | null>(
      localStorage.getItem(KEYS.driver),
      null
    );
    if (!parsed || !parsed.id || !parsed.phone) return null;
    const isApproved =
      parsed.approvalStatus === 'approved' || Boolean(parsed.isApproved);
    return {
      id: parsed.id,
      userId: parsed.userId,
      name: parsed.name ?? '',
      phone: parsed.phone,
      carModel: parsed.carModel ?? '',
      carColor: parsed.carColor ?? '',
      carNumber: parsed.carNumber ?? '',
      isApproved,
      approvalStatus:
        parsed.approvalStatus ?? (isApproved ? 'approved' : 'pending'),
      rejectionReason: parsed.rejectionReason ?? null,
      isOnline: Boolean(parsed.isOnline),
      createdAt: parsed.createdAt,
    };
  } catch {
    return null;
  }
}

export function saveDriverProfile(driver: DriverProfile): void {
  try {
    localStorage.setItem(KEYS.driver, JSON.stringify(driver));
  } catch {
    // ignore
  }
}

export function clearDriverProfile(): void {
  try {
    localStorage.removeItem(KEYS.driver);
  } catch {
    // ignore
  }
}

export function loadAppMode(): 'passenger' | 'driver' {
  try {
    return localStorage.getItem(KEYS.appMode) === 'driver'
      ? 'driver'
      : 'passenger';
  } catch {
    return 'passenger';
  }
}

export function saveAppMode(mode: 'passenger' | 'driver'): void {
  try {
    localStorage.setItem(KEYS.appMode, mode);
  } catch {
    // ignore
  }
}

export function loadAdminSession(): AdminSession | null {
  try {
    const parsed = safeParse<AdminSession | null>(
      localStorage.getItem(KEYS.adminSession),
      null
    );
    if (!parsed || !parsed.token) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveAdminSession(session: AdminSession): void {
  try {
    localStorage.setItem(KEYS.adminSession, JSON.stringify(session));
  } catch {
    // ignore
  }
}

export function clearAdminSession(): void {
  try {
    localStorage.removeItem(KEYS.adminSession);
  } catch {
    // ignore
  }
}

export function loadActiveOrderId(): string | null {
  try {
    return localStorage.getItem(KEYS.activeOrderId) || null;
  } catch {
    return null;
  }
}

export function saveActiveOrderId(orderId: string | null): void {
  try {
    if (orderId) {
      localStorage.setItem(KEYS.activeOrderId, orderId);
    } else {
      localStorage.removeItem(KEYS.activeOrderId);
    }
  } catch {
    // ignore
  }
}

export function loadSettings(): AppSettings {
  try {
    const parsed = safeParse<Partial<AppSettings>>(
      localStorage.getItem(KEYS.settings),
      {}
    );
    return {
      pricePerSeat:
        typeof parsed.pricePerSeat === 'number' && parsed.pricePerSeat > 0
          ? parsed.pricePerSeat
          : DEFAULT_SETTINGS.pricePerSeat,
      priceFullCar:
        typeof parsed.priceFullCar === 'number' && parsed.priceFullCar > 0
          ? parsed.priceFullCar
          : DEFAULT_SETTINGS.priceFullCar,
      priceLocal:
        typeof parsed.priceLocal === 'number' && parsed.priceLocal > 0
          ? parsed.priceLocal
          : DEFAULT_SETTINGS.priceLocal,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: AppSettings): void {
  try {
    localStorage.setItem(KEYS.settings, JSON.stringify(settings));
  } catch {
    // ignore
  }
}

export function sortPlacesByRank(list: Place[]): Place[] {
  return [...list].sort((a, b) => {
    const pinDiff = Number(Boolean(b.isPinned)) - Number(Boolean(a.isPinned));
    if (pinDiff !== 0) return pinDiff;
    return (b.usageCount ?? 1) - (a.usageCount ?? 1);
  });
}

export function loadPlaces(): Place[] {
  try {
    const cached = safeParse<Place[]>(localStorage.getItem(KEYS.places), []);
    if (!Array.isArray(cached) || cached.length === 0) {
      return sortPlacesByRank(DEFAULT_PLACES);
    }
    const defaultIds = new Set(DEFAULT_PLACES.map((p) => p.id));
    const uniqueCustom = cached.filter(
      (p) => p && typeof p.id === 'string' && !defaultIds.has(p.id)
    );
    return sortPlacesByRank([...DEFAULT_PLACES, ...uniqueCustom]);
  } catch {
    return sortPlacesByRank(DEFAULT_PLACES);
  }
}

export function saveCustomPlaces(allPlaces: Place[]): void {
  try {
    const defaultIds = new Set(DEFAULT_PLACES.map((p) => p.id));
    const customOnly = allPlaces.filter((p) => !defaultIds.has(p.id));
    localStorage.setItem(KEYS.places, JSON.stringify(customOnly));
  } catch {
    // ignore
  }
}

export function saveSyncedPlaces(allPlaces: Place[]): void {
  try {
    localStorage.setItem(KEYS.places, JSON.stringify(allPlaces));
  } catch {
    // ignore
  }
}

export function loadTripHistory(): TripOrder[] {
  try {
    const list = safeParse<TripOrder[]>(localStorage.getItem(KEYS.history), []);
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export function saveTripHistory(trips: TripOrder[]): void {
  try {
    localStorage.setItem(KEYS.history, JSON.stringify(trips.slice(0, 50)));
  } catch {
    // ignore
  }
}

export function loadDriverApplications(): DriverApplication[] {
  try {
    const list = safeParse<DriverApplication[]>(
      localStorage.getItem(KEYS.driverApps),
      []
    );
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export function saveDriverApplication(app: DriverApplication): void {
  try {
    const existing = loadDriverApplications();
    localStorage.setItem(
      KEYS.driverApps,
      JSON.stringify([app, ...existing].slice(0, 20))
    );
  } catch {
    // ignore
  }
}
