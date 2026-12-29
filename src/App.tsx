import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpDown,
  Check,
  Clock,
  Download,
  Lock,
  MapPin,
  Navigation,
  Route,
  X,
} from 'lucide-react';
import { ActiveOrderCard } from './components/ActiveOrderCard';
import { AdBanner } from './components/AdBanner';
import { AdminScreen } from './components/AdminScreen';
import { AuthModal } from './components/AuthModal';
import { BottomSheet, type SheetSnap } from './components/BottomSheet';
import { DriverScreen } from './components/DriverScreen';
import { Header } from './components/Header';
import { InstallPwaModal } from './components/InstallPwaModal';
import { MapView, type PinMode } from './components/MapView';
import { OrderChatSheet } from './components/OrderChatSheet';
import { PointBSearch } from './components/PointBSearch';
import { RideOptions } from './components/RideOptions';
import { SideDrawer } from './components/SideDrawer';
import {
  getRecommendedPrice,
  MAP_CONFIG,
  PRICING_CONFIG,
} from './config/pricing';
import { formatDuration, formatPrice, TRANSLATIONS } from './i18n/translations';
import {
  createCustomPlace,
  detectArea,
  getPlaceName,
  getPlaceShortName,
  isDuplicatePlace,
  normalizeText,
} from './services/placesService';
import {
  fetchRoute,
  findNearestPlace,
  haversineKm,
  reverseGeocode,
} from './services/routingService';
import {
  createOrderDb,
  createOrderGpsChannel,
  fetchActiveAdsDb,
  fetchAppSettings,
  fetchDriverPublic,
  fetchOrderById,
  fetchOrderMessagesDb,
  fetchPlacesFromDb,
  markOrderMessagesReadDb,
  sendOrderMessageDb,
  subscribeToAds,
  subscribeToOrderMessages,
  subscribeToOrderUpdates,
  subscribeToSettings,
  syncPassengerProfileDb,
  updateOrderStatusDb,
  upsertOrIncrementPlaceDb,
} from './services/supabaseApi';
import { isSupabaseConfigured } from './services/supabaseClient';
import {
  loadActiveOrderId,
  loadAdminSession,
  loadDriverProfile,
  loadLanguage,
  loadPlaces,
  loadSettings,
  loadTripHistory,
  loadUserProfile,
  saveActiveOrderId,
  saveCustomPlaces,
  saveLanguage,
  saveSettings,
  saveSyncedPlaces,
  saveTripHistory,
  saveUserProfile,
  sortPlacesByRank,
} from './services/storage';
import type {
  AdBannerItem,
  AdminSession,
  AppSettings,
  Coordinates,
  DriverProfile,
  Language,
  LiveGpsPayload,
  OrderMessage,
  Place,
  RideFormat,
  RideScope,
  RouteInfo,
  TripOrder,
  UserProfile,
} from './types/taxi';
import { playChatMessageSound } from './utils/sound';
import {
  isPwaStandalone,
  type BeforeInstallPromptEvent,
} from './utils/pwa';

export function App() {
  const [lang, setLang] = useState<Language>(() => loadLanguage());
  const t = TRANSLATIONS[lang];

  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [places, setPlaces] = useState<Place[]>(() => loadPlaces());
  const [ads, setAds] = useState<AdBannerItem[]>([]);
  const [profile, setProfile] = useState<UserProfile | null>(() =>
    loadUserProfile()
  );
  const [driverProfile, setDriverProfile] = useState<DriverProfile | null>(() =>
    loadDriverProfile()
  );
  const [adminSession, setAdminSession] = useState<AdminSession | null>(() =>
    loadAdminSession()
  );
  const [history, setHistory] = useState<TripOrder[]>(() => loadTripHistory());

  // Screen mode: always Passenger by default
  const [driverModeOpen, setDriverModeOpen] = useState(false);
  const [adminModeOpen, setAdminModeOpen] = useState(false);

  // Passenger Realtime Chat state
  const [chatOpen, setChatOpen] = useState(false);
  const [chatMessages, setChatMessages] = useState<OrderMessage[]>([]);
  const chatOpenRef = useRef(chatOpen);
  useEffect(() => {
    chatOpenRef.current = chatOpen;
  }, [chatOpen]);

  // Point A (default: Shornak center)
  const [fromCoords, setFromCoords] = useState<Coordinates>(
    MAP_CONFIG.DEFAULT_CENTER
  );
  const [fromLabel, setFromLabel] = useState<string>('');
  const [fromSelectedPlace, setFromSelectedPlace] = useState<Place | null>(
    () => loadPlaces()[0] ?? null
  );
  const [fromLandmark, setFromLandmark] = useState<string>('');

  // Point B
  const [toQuery, setToQuery] = useState<string>('');
  const [toPlace, setToPlace] = useState<Place | null>(null);
  const [toCoords, setToCoords] = useState<Coordinates | null>(null);

  // Map & Routing state
  const [route, setRoute] = useState<RouteInfo | null>(null);
  const [isRouting, setIsRouting] = useState(false);
  const [pinMode, setPinMode] = useState<PinMode>('A');
  const [isLocating, setIsLocating] = useState(false);
  const [bottomOffsetPx, setBottomOffsetPx] = useState(320);
  const [sheetSnap, setSheetSnap] = useState<SheetSnap>('default');
  const [fitBoundsTrigger, setFitBoundsTrigger] = useState(0);
  const [, setFlySeq] = useState(0);
  const [flyToTarget, setFlyToTarget] = useState<{
    coords: Coordinates;
    zoom?: number;
    seq: number;
  } | null>(null);

  // Ride options
  const [rideScope, setRideScope] = useState<RideScope>('district');
  const [rideFormat, setRideFormat] = useState<RideFormat>(1);
  const [customPrice, setCustomPrice] = useState<string | null>(null);
  const [isSubmittingOrder, setIsSubmittingOrder] = useState(false);

  // Active order + Live GPS tracking state
  const [activeOrder, setActiveOrder] = useState<TripOrder | null>(null);
  const [driverLocation, setDriverLocation] = useState<LiveGpsPayload | null>(null);
  const [driverRoute, setDriverRoute] = useState<RouteInfo | null>(null);
  const lastDriverOsrmRef = useRef<number>(0);

  // Modals / Drawers
  const [menuOpen, setMenuOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<'order' | 'edit'>('order');
  const [pendingOrderAfterAuth, setPendingOrderAfterAuth] = useState(false);

  // PWA Home Screen Install Gate
  const [isInstalledPwa, setIsInstalledPwa] = useState<boolean>(() =>
    isPwaStandalone()
  );
  const [deferredInstallPrompt, setDeferredInstallPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [justInstalledPwa, setJustInstalledPwa] = useState(false);
  const [installModalOpen, setInstallModalOpen] = useState(false);

  useEffect(() => {
    const media = window.matchMedia('(display-mode: standalone)');
    const checkStandalone = () => setIsInstalledPwa(isPwaStandalone());

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredInstallPrompt(e as BeforeInstallPromptEvent);
    };

    const onAppInstalled = () => {
      setDeferredInstallPrompt(null);
      setJustInstalledPwa(true);
      checkStandalone();
    };

    media.addEventListener('change', checkStandalone);
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onAppInstalled);

    return () => {
      media.removeEventListener('change', checkStandalone);
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, []);

  const handlePromptPwaInstall = useCallback(async () => {
    if (!deferredInstallPrompt) return;
    await deferredInstallPrompt.prompt();
    const choice = await deferredInstallPrompt.userChoice;
    if (choice.outcome === 'accepted') {
      setDeferredInstallPrompt(null);
      setJustInstalledPwa(true);
      setIsInstalledPwa(isPwaStandalone());
    }
  }, [deferredInstallPrompt]);

  // Toast feedback
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3000);
  }, []);

  // Sync <html lang> and keep selected Point B localized
  useEffect(() => {
    document.documentElement.lang = lang;
    saveLanguage(lang);
    if (toPlace) {
      setToQuery(getPlaceName(toPlace, lang));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang]);

  // ---------- Initial Supabase Sync: settings, ranked places, active order ----------
  useEffect(() => {
    if (!isSupabaseConfigured) return;

    let cancelled = false;

    fetchAppSettings().then((remoteSettings) => {
      if (cancelled) return;
      setSettings(remoteSettings);
      saveSettings(remoteSettings);
    });

    fetchPlacesFromDb().then((remotePlaces) => {
      if (cancelled || !remotePlaces || remotePlaces.length === 0) return;
      setPlaces(remotePlaces);
      saveSyncedPlaces(remotePlaces);
    });

    fetchActiveAdsDb().then((remoteAds) => {
      if (cancelled) return;
      setAds(remoteAds);
    });

    const savedOrderId = loadActiveOrderId();
    if (savedOrderId) {
      fetchOrderById(savedOrderId).then((ord) => {
        if (cancelled) return;
        if (
          ord &&
          ord.status !== 'completed' &&
          ord.status !== 'cancelled'
        ) {
          setActiveOrder(ord);
          setFromCoords(ord.fromCoords);
          setToCoords(ord.toCoords);
          setPinMode(null);
        } else {
          saveActiveOrderId(null);
        }
      });
    }

    const unsubscribeSettings = subscribeToSettings(() => {
      fetchAppSettings().then((remoteSettings) => {
        if (cancelled) return;
        setSettings(remoteSettings);
        saveSettings(remoteSettings);
      });
    });

    const unsubscribeAds = subscribeToAds(() => {
      fetchActiveAdsDb().then((remoteAds) => {
        if (cancelled) return;
        setAds(remoteAds);
      });
    });

    return () => {
      cancelled = true;
      unsubscribeSettings();
      unsubscribeAds();
    };
  }, []);

  // ---------- Passenger Realtime Chat Subscription ----------
  useEffect(() => {
    if (!activeOrder || !isSupabaseConfigured) {
      setChatMessages([]);
      return;
    }
    const isUuid = /^[0-9a-f-]{36}$/i.test(activeOrder.id);
    if (!isUuid) {
      setChatMessages([]);
      return;
    }

    let cancelled = false;
    fetchOrderMessagesDb(activeOrder.id).then((list) => {
      if (!cancelled) setChatMessages(list);
    });

    const unsubscribe = subscribeToOrderMessages(activeOrder.id, {
      onInsert: (msg) => {
        setChatMessages((prev) =>
          prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]
        );
        if (msg.senderRole === 'driver') {
          if (chatOpenRef.current) {
            void markOrderMessagesReadDb(activeOrder.id, 'passenger');
          } else {
            playChatMessageSound();
          }
        }
      },
      onUpdate: (msg) => {
        setChatMessages((prev) =>
          prev.map((m) => (m.id === msg.id ? msg : m))
        );
      },
    });

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [activeOrder?.id]);

  const unreadChatCount = useMemo(
    () => chatMessages.filter((m) => m.senderRole === 'driver' && !m.isRead).length,
    [chatMessages]
  );

  const handleOpenPassengerChat = useCallback(() => {
    setChatOpen(true);
    if (activeOrder && unreadChatCount > 0) {
      setChatMessages((prev) =>
        prev.map((m) =>
          m.senderRole === 'driver' ? { ...m, isRead: true } : m
        )
      );
      void markOrderMessagesReadDb(activeOrder.id, 'passenger');
    }
  }, [activeOrder, unreadChatCount]);

  const handleSendPassengerMessage = useCallback(
    async (text: string) => {
      if (!activeOrder) return;
      const saved = await sendOrderMessageDb(activeOrder.id, 'passenger', text);
      if (saved) {
        setChatMessages((prev) =>
          prev.some((m) => m.id === saved.id) ? prev : [...prev, saved]
        );
      }
    },
    [activeOrder]
  );

  // ---------- Active Order Realtime Status Subscription ----------
  useEffect(() => {
    if (!activeOrder || !isSupabaseConfigured) return;
    const isUuid = /^[0-9a-f-]{36}$/i.test(activeOrder.id);
    if (!isUuid) return;

    const unsubscribe = subscribeToOrderUpdates(activeOrder.id, async (updated) => {
      let driverInfo = activeOrder.driver ?? null;
      if (updated.driverId && (!driverInfo || driverInfo.id !== updated.driverId)) {
        driverInfo = await fetchDriverPublic(updated.driverId);
      }

      const merged: TripOrder = {
        ...activeOrder,
        ...updated,
        driver: driverInfo,
      };
      setActiveOrder(merged);

      setHistory((prev) => {
        const next = prev.map((item) => (item.id === merged.id ? merged : item));
        saveTripHistory(next);
        return next;
      });

      if (updated.status === 'completed' || updated.status === 'cancelled') {
        saveActiveOrderId(null);
        setDriverLocation(null);
        setDriverRoute(null);
      }
    });

    return unsubscribe;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeOrder?.id]);

  // ---------- Live GPS Broadcast Receiver (`order-gps-{order_id}`) ----------
  useEffect(() => {
    const shouldListen =
      Boolean(activeOrder) &&
      (activeOrder?.status === 'accepted' ||
        activeOrder?.status === 'arrived' ||
        activeOrder?.status === 'in_progress') &&
      isSupabaseConfigured;

    if (!shouldListen || !activeOrder) {
      setDriverLocation(null);
      setDriverRoute(null);
      return;
    }

    const gps = createOrderGpsChannel(activeOrder.id);
    gps.onLocation((payload) => {
      setDriverLocation(payload);

      // Determine live target: pickup while approaching, dropoff while in trip
      const targetCoords =
        activeOrder.status === 'in_progress'
          ? activeOrder.toCoords
          : activeOrder.fromCoords;

      // Instant distance/ETA update on every GPS ping (zero network cost)
      const straightKm = haversineKm(
        { lat: payload.lat, lng: payload.lng },
        targetCoords
      );
      const approxRoadKm = Number(Math.max(0.1, straightKm * 1.25).toFixed(1));
      const approxMin = Math.max(1, Math.round((approxRoadKm / (approxRoadKm > 8 ? 55 : 28)) * 60));

      setDriverRoute((prev) => ({
        coordinates:
          prev && prev.coordinates.length > 2
            ? [[payload.lat, payload.lng], ...prev.coordinates.slice(1)]
            : [
                [payload.lat, payload.lng],
                [targetCoords.lat, targetCoords.lng],
              ],
        distanceKm: approxRoadKm,
        durationMin: approxMin,
        isFallback: true,
      }));

      // Throttle full OSRM route refresh to max once every 8 seconds
      const now = Date.now();
      if (now - lastDriverOsrmRef.current >= 8000) {
        lastDriverOsrmRef.current = now;
        fetchRoute({ lat: payload.lat, lng: payload.lng }, targetCoords)
          .then((info) => {
            setDriverRoute(info);
          })
          .catch(() => {
            // keep instant Haversine estimate
          });
      }
    });
    gps.subscribe();

    return () => {
      gps.cleanup();
    };
  }, [activeOrder?.id, activeOrder?.status, activeOrder?.fromCoords, activeOrder?.toCoords]);

  // Derived area & recommended price (using live Supabase `settings`!)
  const fromArea = useMemo(
    () => fromSelectedPlace?.area ?? detectArea(fromCoords),
    [fromSelectedPlace, fromCoords]
  );
  const toArea = useMemo(
    () => toPlace?.area ?? (toCoords ? detectArea(toCoords) : 'turkestan'),
    [toPlace, toCoords]
  );
  const recommendedPrice = useMemo(
    () =>
      getRecommendedPrice(
        rideFormat,
        fromArea,
        toArea,
        route?.distanceKm,
        settings,
        rideScope
      ),
    [rideFormat, fromArea, toArea, route?.distanceKm, settings, rideScope]
  );

  const priceInputValue =
    customPrice !== null ? customPrice : String(recommendedPrice);
  const isPriceCustom =
    customPrice !== null &&
    customPrice.trim() !== '' &&
    Number(customPrice) !== recommendedPrice;

  const displayFromName = useMemo(() => {
    if (fromSelectedPlace) return getPlaceName(fromSelectedPlace, lang);
    if (fromLabel) return fromLabel;
    return `${fromCoords.lat.toFixed(4)}, ${fromCoords.lng.toFixed(4)}`;
  }, [fromSelectedPlace, fromLabel, fromCoords, lang]);

  // Quick popular chips ordered by area proximity, preserving pinned + usage ranking
  const quickChips = useMemo(() => {
    const ranked = sortPlacesByRank(places);
    const shornak = ranked.filter((p) => p.area === 'shornak');
    const turkestan = ranked.filter((p) => p.area === 'turkestan');
    const other = ranked.filter(
      (p) => p.area !== 'shornak' && p.area !== 'turkestan'
    );

    if (fromArea === 'turkestan') {
      return [...turkestan, ...shornak, ...other];
    }
    return [...shornak, ...turkestan, ...other];
  }, [places, fromArea]);

  const reverseAbortRef = useRef<AbortController | null>(null);

  const resolveCoordsName = useCallback(
    async (coords: Coordinates, target: 'A' | 'B') => {
      const nearby = findNearestPlace(coords, places, 0.35);
      if (nearby) {
        if (target === 'A') {
          setFromSelectedPlace(nearby);
          setFromLabel(getPlaceName(nearby, lang));
        } else {
          setToPlace(nearby);
          setToQuery(getPlaceName(nearby, lang));
        }
        return;
      }

      reverseAbortRef.current?.abort();
      const controller = new AbortController();
      reverseAbortRef.current = controller;

      const area = detectArea(coords);
      const fallback =
        area === 'shornak'
          ? `${t.areaShornak} (${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)})`
          : area === 'turkestan'
            ? `${t.areaTurkestan} (${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)})`
            : `${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)}`;

      if (target === 'A') {
        setFromSelectedPlace(null);
        setFromLabel(fallback);
      } else {
        setToPlace(null);
        setToQuery(fallback);
      }

      const addr = await reverseGeocode(coords, lang, controller.signal);
      if (controller.signal.aborted || !addr) return;

      if (target === 'A') {
        setFromLabel(addr);
      } else {
        setToQuery(addr);
        setToPlace({
          id: `pin-${Date.now()}`,
          nameKk: addr,
          nameRu: addr,
          area,
          lat: coords.lat,
          lng: coords.lng,
          source: 'nominatim',
        });
      }
    },
    [places, lang, t.areaShornak, t.areaTurkestan]
  );

  // Build OSRM route whenever both A and B coordinates exist
  useEffect(() => {
    if (!toCoords) {
      setRoute(null);
      setIsRouting(false);
      return;
    }

    const controller = new AbortController();
    setIsRouting(true);

    fetchRoute(fromCoords, toCoords, controller.signal)
      .then((info) => {
        if (controller.signal.aborted) return;
        setRoute(info);
        setFitBoundsTrigger((n) => n + 1);
      })
      .catch(() => {
        // aborted
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsRouting(false);
      });

    return () => controller.abort();
  }, [fromCoords, toCoords]);

  // Save a new place OR increment usage_count locally and in Supabase
  const recordPlaceUsage = useCallback(
    async (rawName: string, coords: Coordinates, silent = false): Promise<Place | null> => {
      const clean = rawName.trim();
      if (clean.length < 2) return null;

      const area = detectArea(coords);
      const isNew = !isDuplicatePlace(places, clean);

      if (isSupabaseConfigured) {
        const synced = await upsertOrIncrementPlaceDb(clean, area, coords);
        if (synced) {
          setPlaces((prev) => {
            const exists = prev.some((p) => p.id === synced.id);
            const next = sortPlacesByRank(
              exists
                ? prev.map((p) => (p.id === synced.id ? synced : p))
                : [...prev, synced]
            );
            saveSyncedPlaces(next);
            return next;
          });
          if (!silent && isNew) showToast(t.savedPlaceToast);
          return synced;
        }
      }

      // Local fallback
      if (isNew) {
        const newPlace = createCustomPlace(clean, coords, undefined, 'user');
        newPlace.usageCount = 1;
        newPlace.isPinned = false;
        setPlaces((prev) => {
          const next = sortPlacesByRank([...prev, newPlace]);
          saveCustomPlaces(next);
          return next;
        });
        if (!silent) showToast(t.savedPlaceToast);
        return newPlace;
      }

      setPlaces((prev) => {
        const target = normalizeText(clean);
        const next = sortPlacesByRank(
          prev.map((p) =>
            normalizeText(p.nameKk) === target || normalizeText(p.nameRu) === target
              ? { ...p, usageCount: (p.usageCount ?? 1) + 1 }
              : p
          )
        );
        saveCustomPlaces(next);
        return next;
      });
      return null;
    },
    [places, showToast, t.savedPlaceToast]
  );

  const flyTo = useCallback((coords: Coordinates, zoom?: number) => {
    setFlySeq((prev) => {
      const next = prev + 1;
      setFlyToTarget({ coords, zoom, seq: next });
      return next;
    });
  }, []);

  const handleCenterPinChange = useCallback(
    (coords: Coordinates, mode: 'A' | 'B') => {
      if (mode === 'A') {
        setFromCoords(coords);
        void resolveCoordsName(coords, 'A');
      } else {
        setToCoords(coords);
        void resolveCoordsName(coords, 'B');
      }
    },
    [resolveCoordsName]
  );

  const handleSelectChipA = (place: Place) => {
    const coords = { lat: place.lat, lng: place.lng };
    setFromCoords(coords);
    setFromSelectedPlace(place);
    setFromLabel(getPlaceName(place, lang));
    flyTo(coords, 15);
  };

  const handleLocateMe = () => {
    if (!navigator.geolocation) {
      showToast(t.locationError);
      return;
    }

    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setFromCoords(coords);
        setPinMode('A');
        flyTo(coords, 16);
        void resolveCoordsName(coords, 'A');
        setIsLocating(false);
      },
      (err) => {
        setIsLocating(false);
        showToast(
          err.code === err.PERMISSION_DENIED ? t.locationDenied : t.locationError
        );
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 15000 }
    );
  };

  const handleSelectPointB = (place: Place) => {
    const coords = { lat: place.lat, lng: place.lng };
    setToPlace(place);
    setToCoords(coords);
    setToQuery(getPlaceName(place, lang));
    setPinMode(null);
    setSheetSnap('default');
  };

  const handleAddCustomPointB = (name: string) => {
    const normalized = normalizeText(name);
    const guessedCoords: Coordinates = normalized.includes('турк')
      ? MAP_CONFIG.AREAS.turkestan.center
      : normalized.includes('шорн')
        ? MAP_CONFIG.AREAS.shornak.center
        : toCoords ?? fromCoords;

    const tempPlace: Place = {
      id: `custom-temp-${Date.now()}`,
      nameKk: name.trim(),
      nameRu: name.trim(),
      area: detectArea(guessedCoords),
      lat: guessedCoords.lat,
      lng: guessedCoords.lng,
      usageCount: 1,
      isPinned: false,
      isCustom: true,
      source: 'user',
    };

    setToPlace(tempPlace);
    setToCoords(guessedCoords);
    setToQuery(name.trim());
    setPinMode(null);
    setSheetSnap('default');
    void recordPlaceUsage(name, guessedCoords);
  };

  const handlePickBOnMap = () => {
    setPinMode('B');
    setSheetSnap('default');
    const startCoords = toCoords ?? {
      lat: fromCoords.lat + 0.002,
      lng: fromCoords.lng + 0.002,
    };
    setToCoords(startCoords);
    flyTo(startCoords, 15);
  };

  const handleConfirmPinMode = () => {
    setPinMode(null);
    if (toCoords) setFitBoundsTrigger((n) => n + 1);
  };

  const handleFormatChange = (fmt: RideFormat) => {
    setRideFormat(fmt);
    setCustomPrice(null);
  };

  const handleScopeChange = (scope: RideScope) => {
    setRideScope(scope);
    setCustomPrice(null);
    if (scope === 'village') {
      setToPlace(null);
      setToCoords(null);
      setRoute(null);
      setPinMode('A');
    }
  };

  const handleSwapPoints = () => {
    const nextFromCoords =
      toCoords ?? (toPlace ? { lat: toPlace.lat, lng: toPlace.lng } : null);
    if (!nextFromCoords) {
      showToast(t.orderNeedDestination);
      document.getElementById('input-point-b')?.focus();
      return;
    }

    const prevFromCoords = fromCoords;
    const prevFromPlace = fromSelectedPlace;
    const prevFromLabel = displayFromName;
    const prevToPlace = toPlace;
    const prevToQuery = toQuery;

    setFromCoords(nextFromCoords);
    setFromSelectedPlace(prevToPlace);
    setFromLabel(prevToPlace ? getPlaceName(prevToPlace, lang) : prevToQuery);

    setToCoords(prevFromCoords);
    setToPlace(prevFromPlace);
    setToQuery(prevFromLabel);

    setPinMode(null);
    setCustomPrice(null);
    setFitBoundsTrigger((n) => n + 1);
  };

  const finalizeOrder = useCallback(
    async (activeProfile: UserProfile) => {
      const trimmedB = toQuery.trim();
      const targetCoords =
        rideScope === 'village'
          ? fromCoords
          : toCoords ??
            (normalizeText(trimmedB).includes('турк')
              ? MAP_CONFIG.AREAS.turkestan.center
              : fromCoords);
      const dropoffName =
        rideScope === 'village'
          ? trimmedB
          : toPlace
            ? getPlaceName(toPlace, lang)
            : trimmedB;

      const numericPrice = Math.max(
        PRICING_CONFIG.minPrice,
        Math.min(
          PRICING_CONFIG.maxPrice,
          Number(customPrice || recommendedPrice) || recommendedPrice
        )
      );

      setIsSubmittingOrder(true);

      // Update usage_count / insert new landmark & dropoff places in background
      if (fromLandmark.trim().length >= 2) {
        const landmarkFull = `${
          fromArea === 'turkestan' ? t.areaTurkestan : t.areaShornak
        } — ${fromLandmark.trim()}`;
        void recordPlaceUsage(landmarkFull, fromCoords, true);
      } else if (fromSelectedPlace) {
        void recordPlaceUsage(getPlaceName(fromSelectedPlace, lang), fromCoords, true);
      }

      if (rideScope === 'district' && dropoffName.length >= 2) {
        void recordPlaceUsage(dropoffName, targetCoords, true);
      }

      // Sync passenger profile
      void syncPassengerProfileDb(activeProfile);

      let createdOrder: TripOrder | null = null;
      if (isSupabaseConfigured) {
        try {
          createdOrder = await createOrderDb({
            passengerName: activeProfile.name,
            passengerPhone: activeProfile.phone,
            fromCoords,
            fromName: displayFromName,
            fromLandmark: fromLandmark.trim(),
            toCoords: targetCoords,
            toName: dropoffName,
            rideFormat,
            price: numericPrice,
          });
        } catch {
          showToast(t.supabaseOrderError);
        }
      }

      const order: TripOrder = createdOrder
        ? {
            ...createdOrder,
            recommendedPrice,
            distanceKm: rideScope === 'village' ? undefined : route?.distanceKm,
            durationMin: rideScope === 'village' ? undefined : route?.durationMin,
          }
        : {
            id: `AT-${Date.now()}`,
            createdAt: new Date().toISOString(),
            status: 'searching',
            fromName: displayFromName,
            fromLandmark: fromLandmark.trim(),
            fromCoords,
            toName: dropoffName,
            toCoords: targetCoords,
            rideFormat,
            price: numericPrice,
            recommendedPrice,
            distanceKm: rideScope === 'village' ? undefined : route?.distanceKm,
            durationMin: rideScope === 'village' ? undefined : route?.durationMin,
            passengerName: activeProfile.name,
            passengerPhone: activeProfile.phone,
          };

      setIsSubmittingOrder(false);
      setActiveOrder(order);
      saveActiveOrderId(isSupabaseConfigured && createdOrder ? order.id : null);
      setPinMode(null);
      setSheetSnap('default');
      setHistory((prev) => {
        const next = [order, ...prev];
        saveTripHistory(next);
        return next;
      });
    },
    [
      toQuery,
      toCoords,
      fromCoords,
      toPlace,
      lang,
      rideScope,
      customPrice,
      recommendedPrice,
      fromLandmark,
      fromArea,
      t.areaTurkestan,
      t.areaShornak,
      t.supabaseOrderError,
      recordPlaceUsage,
      fromSelectedPlace,
      displayFromName,
      rideFormat,
      route?.distanceKm,
      route?.durationMin,
      showToast,
    ]
  );

  const handleOrderClick = () => {
    if (!isInstalledPwa) {
      setInstallModalOpen(true);
      return;
    }
    if (isSubmittingOrder) return;
    if (rideScope === 'village') {
      if (toQuery.trim().length < 2) {
        showToast(t.orderNeedDestination);
        document.getElementById('input-point-b-village')?.focus();
        return;
      }
    } else if (!toPlace && toQuery.trim().length < 2) {
      showToast(t.orderNeedDestination);
      document.getElementById('input-point-b')?.focus();
      return;
    }

    if (!profile) {
      setAuthModalMode('order');
      setPendingOrderAfterAuth(true);
      setAuthModalOpen(true);
      return;
    }

    void finalizeOrder(profile);
  };

  const handleAuthSubmit = (newProfile: UserProfile) => {
    saveUserProfile(newProfile);
    setProfile(newProfile);
    void syncPassengerProfileDb(newProfile);
    setAuthModalOpen(false);
    if (pendingOrderAfterAuth) {
      setPendingOrderAfterAuth(false);
      void finalizeOrder(newProfile);
    }
  };

  const handleCancelOrder = async () => {
    if (!activeOrder) return;
    if (isSupabaseConfigured && /^[0-9a-f-]{36}$/i.test(activeOrder.id)) {
      await updateOrderStatusDb(activeOrder.id, 'cancelled');
    }
    const cancelled: TripOrder = { ...activeOrder, status: 'cancelled' };
    setActiveOrder(cancelled);
    saveActiveOrderId(null);
    setDriverLocation(null);
    setDriverRoute(null);
    setHistory((prev) => {
      const next = prev.map((item) =>
        item.id === activeOrder.id ? cancelled : item
      );
      saveTripHistory(next);
      return next;
    });
  };

  const handleNewOrder = () => {
    setActiveOrder(null);
    saveActiveOrderId(null);
    setDriverLocation(null);
    setDriverRoute(null);
    setPinMode(toCoords ? null : 'A');
  };

  const handleRepeatOrder = (trip: TripOrder) => {
    setActiveOrder(null);
    setDriverLocation(null);
    setDriverRoute(null);
    setFromCoords(trip.fromCoords);
    setFromSelectedPlace(findNearestPlace(trip.fromCoords, places, 0.35));
    setFromLabel(trip.fromName);
    setFromLandmark(trip.fromLandmark);
    setToCoords(trip.toCoords);
    const matchedB = findNearestPlace(trip.toCoords, places, 0.35);
    setToPlace(
      matchedB ?? {
        id: `hist-${trip.id}`,
        nameKk: trip.toName,
        nameRu: trip.toName,
        area: detectArea(trip.toCoords),
        lat: trip.toCoords.lat,
        lng: trip.toCoords.lng,
      }
    );
    setToQuery(trip.toName);
    setRideFormat(trip.rideFormat);
    setCustomPrice(String(trip.price));
    setPinMode(null);
    setFitBoundsTrigger((n) => n + 1);
  };

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#E9EEF2]">
      <Header
        lang={lang}
        onLanguageChange={setLang}
        onOpenMenu={() => setMenuOpen(true)}
      />

      <MapView
        lang={lang}
        fromCoords={fromCoords}
        toCoords={toCoords}
        route={route}
        driverLocation={driverLocation}
        driverRoute={driverRoute}
        isRouting={isRouting}
        pinMode={pinMode}
        bottomOffsetPx={bottomOffsetPx}
        isLocating={isLocating}
        fitBoundsTrigger={fitBoundsTrigger}
        flyToTarget={flyToTarget}
        onCenterPinChange={handleCenterPinChange}
        onLocateMe={handleLocateMe}
      />

      {/* Toast notification */}
      {toast && (
        <div
          role="status"
          className="animate-fade-in pointer-events-none fixed inset-x-0 top-20 z-[600] flex justify-center px-4"
        >
          <div className="flex items-center gap-2 rounded-2xl bg-[#111827] px-4 py-2.5 text-[13px] font-semibold text-white shadow-[0_10px_28px_rgba(17,24,39,0.28)]">
            <span className="h-2 w-2 rounded-full bg-[#10B981]" />
            <span>{toast}</span>
          </div>
        </div>
      )}

      {/* Passenger Bottom Sheet */}
      <BottomSheet
        snap={sheetSnap}
        onSnapChange={setSheetSnap}
        onHeightChange={setBottomOffsetPx}
        expandLabel={t.sheetExpand}
        collapseLabel={t.sheetCollapse}
        collapsedContent={
          <button
            id="btn-sheet-collapsed-bar"
            type="button"
            onClick={() => setSheetSnap('default')}
            className="flex w-full items-center justify-between gap-3 py-1 text-left"
          >
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 text-[13px] font-bold text-[#111827]">
                <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-[#10B981]" />
                <span className="truncate">{displayFromName}</span>
              </div>
              <div className="mt-0.5 flex items-center gap-2 text-[12px] font-semibold text-gray-500">
                <span className="h-2.5 w-2.5 shrink-0 rounded-[3px] bg-[#111827]" />
                <span className="truncate">
                  {activeOrder ? activeOrder.toName : toQuery || t.toPlaceholder}
                </span>
              </div>
            </div>
            <span className="shrink-0 rounded-xl bg-[#10B981] px-3.5 py-2 text-[12px] font-extrabold text-white shadow-sm">
              {activeOrder
                ? formatPrice(activeOrder.price)
                : formatPrice(Number(priceInputValue) || recommendedPrice)}
            </span>
          </button>
        }
      >
        {activeOrder ? (
          <ActiveOrderCard
            lang={lang}
            order={activeOrder}
            driverRoute={driverRoute}
            hasLiveGps={Boolean(driverLocation)}
            unreadChatCount={unreadChatCount}
            onOpenChat={handleOpenPassengerChat}
            onCancel={handleCancelOrder}
            onNewOrder={handleNewOrder}
          />
        ) : pinMode === 'B' ? (
          <div className="space-y-3 pb-1">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#111827] text-white">
                <MapPin className="h-5 w-5" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="text-[11px] font-bold uppercase tracking-wider text-gray-400">
                  {t.toLabel}
                </div>
                <div className="truncate text-[15px] font-bold text-[#111827]">
                  {toQuery || t.dragHintB}
                </div>
              </div>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setPinMode(null)}
                className="h-12 flex-1 rounded-2xl border border-gray-200 bg-white text-[14px] font-bold text-[#111827] transition hover:bg-gray-50"
              >
                {t.cancelPinMode}
              </button>
              <button
                type="button"
                onClick={handleConfirmPinMode}
                className="flex h-12 flex-[2] items-center justify-center gap-1.5 rounded-2xl bg-[#10B981] text-[15px] font-bold text-white shadow-[0_6px_18px_rgba(16,185,129,0.3)] transition hover:bg-[#059669]"
              >
                <Check className="h-5 w-5" />
                <span>{t.confirmPin}</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-3 pb-1">
            <div className="flex items-center justify-between gap-2">
              <h1 className="text-[17px] font-extrabold tracking-tight text-[#111827]">
                {t.tagline}
              </h1>
              {rideScope === 'district' && route && (
                <div className="flex items-center gap-2 rounded-xl bg-[#ECFDF5] px-2.5 py-1 text-[11px] font-bold text-[#059669]">
                  <span className="inline-flex items-center gap-1">
                    <Route className="h-3 w-3" />
                    {route.distanceKm} {t.kmUnit}
                  </span>
                  <span className="h-2.5 w-px bg-[#10B981]/30" />
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3 w-3" />
                    {formatDuration(route.durationMin, lang)}
                  </span>
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-1.5 rounded-2xl bg-gray-100 p-1">
              <button
                id="btn-scope-district"
                type="button"
                onClick={() => handleScopeChange('district')}
                className={`rounded-xl px-2.5 py-2 text-[12px] font-bold transition ${
                  rideScope === 'district'
                    ? 'bg-white text-[#10B981] shadow-sm'
                    : 'text-gray-500 hover:text-[#111827]'
                }`}
              >
                {t.scopeDistrict}
              </button>
              <button
                id="btn-scope-village"
                type="button"
                onClick={() => handleScopeChange('village')}
                className={`rounded-xl px-2.5 py-2 text-[12px] font-bold transition ${
                  rideScope === 'village'
                    ? 'bg-white text-[#10B981] shadow-sm'
                    : 'text-gray-500 hover:text-[#111827]'
                }`}
              >
                {t.scopeVillage}
              </button>
            </div>

            <div className="space-y-2">
              <div className="flex items-center gap-2.5 rounded-2xl border border-[#10B981]/30 bg-[#ECFDF5]/45 px-3 py-2.5">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#10B981]">
                  <span className="h-2 w-2 rounded-full bg-white" />
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setPinMode('A');
                    flyTo(fromCoords, 15);
                  }}
                  className="min-w-0 flex-1 text-left"
                >
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#059669]">
                    {t.fromLabel}
                  </div>
                  <div className="truncate text-[14px] font-bold text-[#111827]">
                    {displayFromName}
                  </div>
                </button>
                <button
                  type="button"
                  onClick={handleLocateMe}
                  disabled={isLocating}
                  title={t.locateMe}
                  aria-label={t.locateMe}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white text-[#10B981] shadow-sm ring-1 ring-[#10B981]/20 transition hover:bg-[#ECFDF5] active:scale-95"
                >
                  <Navigation className="h-4 w-4" strokeWidth={2.2} />
                </button>
              </div>

              <div className="flex items-center gap-2 rounded-xl border border-gray-200 bg-[#F9FAFB] px-3 py-2 focus-within:border-[#10B981] focus-within:bg-white">
                <MapPin className="h-3.5 w-3.5 shrink-0 text-gray-400" />
                <input
                  id="input-landmark"
                  type="text"
                  value={fromLandmark}
                  onChange={(e) => setFromLandmark(e.target.value)}
                  placeholder={t.landmarkPlaceholder}
                  className="min-w-0 flex-1 bg-transparent text-[13px] font-medium text-[#111827] placeholder:text-gray-400 focus:outline-none"
                />
                {fromLandmark && (
                  <button
                    type="button"
                    onClick={() => setFromLandmark('')}
                    aria-label={t.clear}
                    className="text-gray-400 hover:text-[#111827]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5">
                {quickChips.map((place) => {
                  const isActive = fromSelectedPlace?.id === place.id;
                  const prefix =
                    place.area === 'turkestan' && fromArea !== 'turkestan'
                      ? `${t.areaTurkestan}: `
                      : place.area === 'shornak' && fromArea === 'turkestan'
                        ? `${t.areaShornak}: `
                        : '';
                  return (
                    <button
                      key={place.id}
                      type="button"
                      onClick={() => handleSelectChipA(place)}
                      className={`shrink-0 rounded-full px-3 py-1.5 text-[12px] font-semibold transition active:scale-95 ${
                        isActive
                          ? 'bg-[#10B981] text-white shadow-sm'
                          : 'bg-[#ECFDF5] text-[#059669] hover:bg-[#D1FAE5]'
                      }`}
                    >
                      {prefix}
                      {getPlaceShortName(place, lang)}
                    </button>
                  );
                })}
              </div>
            </div>

            {rideScope === 'district' ? (
              <>
                <div className="flex justify-center">
                  <button
                    id="btn-swap-points"
                    type="button"
                    onClick={handleSwapPoints}
                    aria-label={t.swapPoints}
                    title={t.swapPoints}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#10B981]/25 bg-[#ECFDF5] px-3 py-1 text-[11px] font-bold text-[#059669] transition hover:bg-[#D1FAE5] active:scale-95"
                  >
                    <ArrowUpDown className="h-3.5 w-3.5" />
                    <span>{t.swapPoints}</span>
                  </button>
                </div>

                <PointBSearch
                  lang={lang}
                  places={places}
                  value={toQuery}
                  selectedPlace={toPlace}
                  onInputChange={(val) => {
                    setToQuery(val);
                    if (toPlace && val !== getPlaceName(toPlace, lang)) {
                      setToPlace(null);
                      setToCoords(null);
                    }
                  }}
                  onSelectPlace={handleSelectPointB}
                  onAddCustomPlace={handleAddCustomPointB}
                  onPickOnMap={handlePickBOnMap}
                  onFocusChange={(focused) => {
                    if (focused) setSheetSnap('expanded');
                  }}
                />
              </>
            ) : (
              <div className="flex items-center gap-2.5 rounded-2xl border border-gray-200 bg-[#F9FAFB] px-3 py-2.5 focus-within:border-[#10B981] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#10B981]/15">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#111827]">
                  <span className="h-2 w-2 rounded-[2px] bg-white" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-gray-400">
                    {t.toLabel}
                  </div>
                  <input
                    id="input-point-b-village"
                    type="text"
                    value={toQuery}
                    onChange={(e) => setToQuery(e.target.value)}
                    placeholder={t.villageToPlaceholder}
                    className="w-full bg-transparent text-[14px] font-semibold text-[#111827] placeholder:text-gray-400 focus:outline-none"
                  />
                </div>
                {toQuery && (
                  <button
                    type="button"
                    onClick={() => setToQuery('')}
                    aria-label={t.clear}
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-gray-400 hover:bg-gray-200/70 hover:text-[#111827]"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>
            )}

            <RideOptions
              lang={lang}
              format={rideFormat}
              priceInput={priceInputValue}
              recommendedPrice={recommendedPrice}
              isPriceCustom={isPriceCustom}
              onFormatChange={handleFormatChange}
              onPriceChange={(raw) => setCustomPrice(raw)}
              onResetPrice={() => setCustomPrice(null)}
            />

            {!isInstalledPwa && (
              <div className="flex items-center justify-between gap-2.5 rounded-2xl border border-[#10B981]/30 bg-[#ECFDF5] px-3 py-2.5">
                <div className="flex min-w-0 items-center gap-2 text-[12px] font-bold text-[#059669]">
                  <Download className="h-4 w-4 shrink-0" />
                  <span className="leading-snug">{t.pwaGateBanner}</span>
                </div>
                <button
                  id="btn-open-pwa-install"
                  type="button"
                  onClick={() => setInstallModalOpen(true)}
                  className="shrink-0 rounded-xl bg-[#10B981] px-3 py-1.5 text-[11px] font-extrabold text-white shadow-sm transition hover:bg-[#059669] active:scale-95"
                >
                  {t.pwaGateButton}
                </button>
              </div>
            )}

            <button
              id="btn-order-taxi"
              type="button"
              onClick={handleOrderClick}
              disabled={isSubmittingOrder}
              className={`flex h-14 w-full items-center justify-center gap-2 rounded-2xl px-5 text-[16px] font-extrabold text-white transition active:scale-[0.98] disabled:opacity-70 ${
                isInstalledPwa
                  ? 'bg-[#10B981] shadow-[0_10px_24px_rgba(16,185,129,0.34)] hover:bg-[#059669]'
                  : 'bg-[#111827] shadow-[0_8px_20px_rgba(17,24,39,0.22)] hover:bg-[#1f2937]'
              }`}
            >
              {!isInstalledPwa && <Lock className="h-4 w-4 shrink-0 text-[#10B981]" />}
              <span>{isInstalledPwa ? t.orderButton : t.pwaModalTitle}</span>
              {isInstalledPwa && (
                <span className="rounded-lg bg-white/20 px-2 py-0.5 text-[13px] font-bold">
                  {formatPrice(Number(priceInputValue) || recommendedPrice)}
                </span>
              )}
            </button>

            {route?.isFallback && (
              <p className="text-center text-[10px] font-medium text-gray-400">
                {t.routeFallbackHint}
              </p>
            )}
          </div>
        )}
      </BottomSheet>

      {/* Passenger-only Ad Banner: center popup on open -> 3s -> bottom-left «Реклама / Жарнама» pill */}
      <AdBanner
        lang={lang}
        ads={ads}
        bottomOffsetPx={bottomOffsetPx}
        hidden={
          driverModeOpen ||
          adminModeOpen ||
          menuOpen ||
          authModalOpen ||
          chatOpen ||
          installModalOpen
        }
      />

      {/* Left slide-over navigation drawer */}
      <SideDrawer
        isOpen={menuOpen}
        lang={lang}
        profile={profile}
        history={history}
        savedPlacesCount={places.length}
        isDriverLoggedIn={Boolean(driverProfile)}
        onClose={() => setMenuOpen(false)}
        onLanguageChange={setLang}
        onEditProfile={() => {
          setAuthModalMode('edit');
          setPendingOrderAfterAuth(false);
          setAuthModalOpen(true);
        }}
        onBecomeDriver={() => setDriverModeOpen(true)}
        onRepeatOrder={handleRepeatOrder}
      />

      {/* First-order Name & +7 Phone modal */}
      <AuthModal
        isOpen={authModalOpen}
        lang={lang}
        mode={authModalMode}
        initialProfile={profile}
        onClose={() => {
          setAuthModalOpen(false);
          setPendingOrderAfterAuth(false);
        }}
        onSubmit={handleAuthSubmit}
      />

      {/* Required Home Screen Install Modal */}
      <InstallPwaModal
        isOpen={installModalOpen}
        lang={lang}
        deferredPrompt={deferredInstallPrompt}
        justInstalled={justInstalledPwa}
        onPromptInstall={handlePromptPwaInstall}
        onClose={() => setInstallModalOpen(false)}
      />

      {/* Passenger Realtime Chat Drawer */}
      {activeOrder && (
        <OrderChatSheet
          isOpen={chatOpen}
          lang={lang}
          role="passenger"
          orderId={activeOrder.id}
          orderStatus={activeOrder.status}
          peerName={activeOrder.driver?.name || t.chatTitle}
          messages={chatMessages}
          onClose={() => setChatOpen(false)}
          onSend={handleSendPassengerMessage}
        />
      )}

      {/* Full Driver Screen (Login/Register, Approval Pending/Rejected, Online Feed, Live GPS Broadcast, Chat) */}
      {driverModeOpen && (
        <DriverScreen
          lang={lang}
          driver={driverProfile}
          onLanguageChange={setLang}
          onDriverChange={setDriverProfile}
          onAdminLogin={(session) => {
            setAdminSession(session);
            setDriverModeOpen(false);
            setAdminModeOpen(true);
          }}
          onBackToPassenger={() => setDriverModeOpen(false)}
        />
      )}

      {/* Hidden Admin Panel (opened only after admin credentials in DriverScreen login) */}
      {adminModeOpen && adminSession && (
        <AdminScreen
          lang={lang}
          session={adminSession}
          currentSettings={settings}
          onLanguageChange={setLang}
          onSettingsUpdated={(next) => {
            setSettings(next);
            saveSettings(next);
          }}
          onPlacesUpdated={(next) => {
            const ranked = sortPlacesByRank(next);
            setPlaces(ranked);
            saveSyncedPlaces(ranked);
          }}
          onAdsUpdated={() => {
            void fetchActiveAdsDb().then((remoteAds) => setAds(remoteAds));
          }}
          onLogout={() => {
            setAdminSession(null);
            setAdminModeOpen(false);
          }}
          onBackToPassenger={() => setAdminModeOpen(false)}
        />
      )}
    </div>
  );
}

export default App;
