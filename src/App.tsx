import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpDown,
  Check,
  ChevronDown,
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
import { DriverRatingModal } from './components/DriverRatingModal';
import { DriverScreen } from './components/DriverScreen';
import { Header } from './components/Header';
import { InstallPwaModal } from './components/InstallPwaModal';
import { MapView, type PinMode } from './components/MapView';
import { OrderChatSheet } from './components/OrderChatSheet';
import { RideOptions } from './components/RideOptions';
import { SideDrawer } from './components/SideDrawer';
import {
  getRecommendedPrice,
  MAP_CONFIG,
  PRICING_CONFIG,
} from './config/pricing';
import { SAURAN_SETTLEMENTS } from './data/defaultPlaces';
import { formatDuration, formatPrice, TRANSLATIONS } from './i18n/translations';
import { detectArea, normalizeText } from './services/placesService';
import { fetchRoute, haversineKm, reverseGeocode } from './services/routingService';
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
} from './services/supabaseApi';
import { isSupabaseConfigured } from './services/supabaseClient';
import {
  loadActiveOrderId,
  loadAdminSession,
  loadDriverProfile,
  loadLanguage,
  loadSettings,
  loadTripHistory,
  loadUserProfile,
  saveActiveOrderId,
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
  PlaceArea,
  RideFormat,
  RideScope,
  RouteInfo,
  TripOrder,
  UserProfile,
} from './types/taxi';
import {
  playChatMessageSound,
  playStatusSound,
  speakTripGreeting,
  unlockAudioPlayback,
} from './utils/sound';
import {
  isPwaStandalone,
  type BeforeInstallPromptEvent,
} from './utils/pwa';

export function App() {
  const [lang, setLang] = useState<Language>(() => loadLanguage());
  const t = TRANSLATIONS[lang];

  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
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
  const [ratingOrder, setRatingOrder] = useState<TripOrder | null>(null);

  // Passenger Realtime Chat state
  const [chatOpen, setChatOpen] = useState(false);
  const [chatMessages, setChatMessages] = useState<OrderMessage[]>([]);
  const chatOpenRef = useRef(chatOpen);
  useEffect(() => {
    chatOpenRef.current = chatOpen;
  }, [chatOpen]);

  // Point A (default: Shornak)
  const [fromSettlementId, setFromSettlementId] = useState<string>('shornak');
  const [fromCustomAddress, setFromCustomAddress] = useState<string | null>(null);
  const [fromCustomArea, setFromCustomArea] = useState<PlaceArea | null>(null);
  const [fromCoords, setFromCoords] = useState<Coordinates>(
    MAP_CONFIG.DEFAULT_CENTER
  );
  const [fromLandmark, setFromLandmark] = useState<string>('');

  // Point B (district: settlement ID + landmark; village: plain text)
  const [toSettlementId, setToSettlementId] = useState<string>('turkestan');
  const [toLandmark, setToLandmark] = useState<string>('');
  const [villageToText, setVillageToText] = useState<string>('');
  const [toCoords, setToCoords] = useState<Coordinates | null>({
    lat: SAURAN_SETTLEMENTS[1].lat,
    lng: SAURAN_SETTLEMENTS[1].lng,
  });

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
  const [openSettlementPicker, setOpenSettlementPicker] = useState<'A' | 'B' | null>(null);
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

  // Sync <html lang>
  useEffect(() => {
    document.documentElement.lang = lang;
    saveLanguage(lang);
  }, [lang]);

  // Unlock HTMLAudio & WebAudio on first user gesture for mobile browsers
  useEffect(() => {
    const unlock = () => {
      unlockAudioPlayback();
    };
    window.addEventListener('pointerdown', unlock, { passive: true, once: true });
    window.addEventListener('keydown', unlock, { passive: true, once: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);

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
      const prevStatus = activeOrder.status;
      setActiveOrder(merged);

      setHistory((prev) => {
        const next = prev.map((item) => (item.id === merged.id ? merged : item));
        saveTripHistory(next);
        return next;
      });

      if (updated.status !== prevStatus) {
        if (updated.status === 'accepted' || updated.status === 'arrived') {
          playStatusSound();
        } else if (updated.status === 'in_progress') {
          speakTripGreeting('start', lang);
        } else if (updated.status === 'completed') {
          speakTripGreeting('end', lang);
          setRatingOrder(merged);
        }
      }

      if (updated.status === 'completed' || updated.status === 'cancelled') {
        saveActiveOrderId(null);
        setDriverLocation(null);
        setDriverRoute(null);
      }
    });

    return unsubscribe;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeOrder?.id, lang]);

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

  // Derived settlements & recommended price
  const fromSettlement = useMemo(
    () =>
      SAURAN_SETTLEMENTS.find((s) => s.id === fromSettlementId) ??
      SAURAN_SETTLEMENTS[0],
    [fromSettlementId]
  );
  const toSettlement = useMemo(
    () =>
      SAURAN_SETTLEMENTS.find((s) => s.id === toSettlementId) ??
      SAURAN_SETTLEMENTS[1],
    [toSettlementId]
  );
  const villageSettlements = useMemo(
    () => SAURAN_SETTLEMENTS.filter((s) => s.id !== 'turkestan'),
    []
  );

  const fromArea = fromCustomArea ?? fromSettlement.area;
  const toArea = toSettlement.area;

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
    customPrice !== null
      ? customPrice
      : recommendedPrice !== null
        ? String(recommendedPrice)
        : '';
  const isPriceCustom =
    recommendedPrice !== null &&
    customPrice !== null &&
    customPrice.trim() !== '' &&
    Number(customPrice) !== recommendedPrice;

  const displayFromName = useMemo(
    () =>
      fromCustomAddress ??
      (lang === 'kk' ? fromSettlement.nameKk : fromSettlement.nameRu),
    [fromCustomAddress, fromSettlement, lang]
  );

  const displayToName = useMemo(() => {
    if (rideScope === 'village') {
      return villageToText.trim() || t.villageToPlaceholder;
    }
    const base = lang === 'kk' ? toSettlement.nameKk : toSettlement.nameRu;
    return toLandmark.trim() ? `${base} — ${toLandmark.trim()}` : base;
  }, [rideScope, villageToText, t.villageToPlaceholder, toSettlement, toLandmark, lang]);

  const findNearestSettlement = useCallback((coords: Coordinates) => {
    let best = SAURAN_SETTLEMENTS[0];
    let bestDist = Infinity;
    for (const s of SAURAN_SETTLEMENTS) {
      const d = haversineKm(coords, { lat: s.lat, lng: s.lng });
      if (d < bestDist) {
        bestDist = d;
        best = s;
      }
    }
    return bestDist <= 15 ? best : null;
  }, []);

  const skipNextFitBoundsRef = useRef(false);
  const reverseAbortRef = useRef<AbortController | null>(null);

  const resolvePointAAddress = useCallback(
    async (coords: Coordinates, notifyToast: boolean) => {
      reverseAbortRef.current?.abort();
      const controller = new AbortController();
      reverseAbortRef.current = controller;

      const geoArea = detectArea(coords);
      setFromCustomArea(geoArea);
      setFromCustomAddress(
        `${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)}`
      );

      const addr = await reverseGeocode(coords, lang, controller.signal);
      if (controller.signal.aborted) return;

      if (addr) {
        setFromCustomAddress(addr);
        const norm = normalizeText(addr);
        const detectedArea: PlaceArea = norm.includes('турк')
          ? 'turkestan'
          : norm.includes('шорн')
            ? 'shornak'
            : geoArea;
        setFromCustomArea(detectedArea);

        const matchedSettlement = SAURAN_SETTLEMENTS.find(
          (s) =>
            norm.includes(normalizeText(s.nameKk)) ||
            norm.includes(normalizeText(s.nameRu))
        );
        if (
          matchedSettlement &&
          !(rideScope === 'village' && matchedSettlement.id === 'turkestan')
        ) {
          setFromSettlementId(matchedSettlement.id);
        }

        if (notifyToast) {
          showToast(`${t.locationSuccess}: ${addr}`);
        }
      } else if (notifyToast) {
        showToast(t.locationSuccess);
      }
    },
    [lang, rideScope, showToast, t.locationSuccess]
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
        if (skipNextFitBoundsRef.current) {
          skipNextFitBoundsRef.current = false;
        } else {
          setFitBoundsTrigger((n) => n + 1);
        }
      })
      .catch(() => {
        // aborted
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsRouting(false);
      });

    return () => controller.abort();
  }, [fromCoords, toCoords]);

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
        skipNextFitBoundsRef.current = true;
        setFromCoords(coords);
        void resolvePointAAddress(coords, false);
      } else {
        setToCoords(coords);
      }
    },
    [resolvePointAAddress]
  );

  const handleSelectFromSettlement = (id: string) => {
    const found = SAURAN_SETTLEMENTS.find((s) => s.id === id);
    if (!found) return;
    const coords = { lat: found.lat, lng: found.lng };
    setFromSettlementId(id);
    setFromCustomAddress(null);
    setFromCustomArea(null);
    setFromCoords(coords);
    setCustomPrice(null);
    setOpenSettlementPicker(null);
    flyTo(coords, 14);
  };

  const handleSelectToSettlement = (id: string) => {
    const found = SAURAN_SETTLEMENTS.find((s) => s.id === id);
    if (!found) return;
    const coords = { lat: found.lat, lng: found.lng };
    setToSettlementId(id);
    setToCoords(coords);
    setCustomPrice(null);
    setOpenSettlementPicker(null);
    setPinMode(null);
    setFitBoundsTrigger((n) => n + 1);
  };

  const handleLocateMe = () => {
    if (!navigator.geolocation) {
      showToast(t.locationError);
      return;
    }

    setIsLocating(true);

    const onSuccess = (pos: GeolocationPosition) => {
      const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
      skipNextFitBoundsRef.current = true;
      setFromCoords(coords);
      setPinMode('A');
      setSheetSnap('default');
      setOpenSettlementPicker(null);
      flyTo(coords, 16);
      setIsLocating(false);
      void resolvePointAAddress(coords, true);
    };

    const onFinalError = (err: GeolocationPositionError) => {
      setIsLocating(false);
      showToast(
        err.code === err.PERMISSION_DENIED ? t.locationDenied : t.locationError
      );
    };

    navigator.geolocation.getCurrentPosition(
      onSuccess,
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          onFinalError(err);
          return;
        }
        // Fallback to network/Wi-Fi positioning if high-accuracy GPS times out
        navigator.geolocation.getCurrentPosition(onSuccess, onFinalError, {
          enableHighAccuracy: false,
          timeout: 12000,
          maximumAge: 60000,
        });
      },
      { enableHighAccuracy: true, timeout: 7000, maximumAge: 10000 }
    );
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
      setRideFormat('full');
      if (fromSettlementId === 'turkestan') {
        const shornak = SAURAN_SETTLEMENTS[0];
        setFromSettlementId(shornak.id);
        setFromCoords({ lat: shornak.lat, lng: shornak.lng });
      }
      setToCoords(null);
      setRoute(null);
      setPinMode('A');
    } else {
      setRideFormat(1);
      setToCoords({ lat: toSettlement.lat, lng: toSettlement.lng });
      setPinMode(null);
      setFitBoundsTrigger((n) => n + 1);
    }
  };

  const handleSwapPoints = () => {
    const prevFromId = fromSettlementId;
    const prevToId = toSettlementId;
    const prevFromLandmark = fromLandmark;
    const prevToLandmark = toLandmark;

    const nextFrom = SAURAN_SETTLEMENTS.find((s) => s.id === prevToId);
    const nextTo = SAURAN_SETTLEMENTS.find((s) => s.id === prevFromId);

    setFromSettlementId(prevToId);
    setToSettlementId(prevFromId);
    setFromCustomAddress(null);
    setFromCustomArea(null);
    setFromLandmark(prevToLandmark);
    setToLandmark(prevFromLandmark);

    if (nextFrom) setFromCoords({ lat: nextFrom.lat, lng: nextFrom.lng });
    if (nextTo) setToCoords({ lat: nextTo.lat, lng: nextTo.lng });

    setPinMode(null);
    setCustomPrice(null);
    setFitBoundsTrigger((n) => n + 1);
  };

  const finalizeOrder = useCallback(
    async (activeProfile: UserProfile) => {
      const targetCoords =
        rideScope === 'village'
          ? fromCoords
          : { lat: toSettlement.lat, lng: toSettlement.lng };
      const dropoffName =
        rideScope === 'village'
          ? villageToText.trim()
          : displayToName;

      const parsedPrice = Number(customPrice ?? recommendedPrice ?? 0);
      const numericPrice = Math.max(
        PRICING_CONFIG.minPrice,
        Math.min(PRICING_CONFIG.maxPrice, parsedPrice)
      );
      const effectiveRecommended = recommendedPrice ?? numericPrice;

      setIsSubmittingOrder(true);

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
            recommendedPrice: effectiveRecommended,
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
            recommendedPrice: effectiveRecommended,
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
      rideScope,
      fromCoords,
      toSettlement,
      villageToText,
      displayToName,
      customPrice,
      recommendedPrice,
      displayFromName,
      fromLandmark,
      rideFormat,
      t.supabaseOrderError,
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
    if (rideScope === 'village' && villageToText.trim().length < 2) {
      showToast(t.orderNeedDestination);
      document.getElementById('input-point-b-village')?.focus();
      return;
    }

    const activePrice = Number(customPrice ?? recommendedPrice ?? 0);
    if (!Number.isFinite(activePrice) || activePrice < PRICING_CONFIG.minPrice) {
      showToast(t.orderNeedPrice);
      document.getElementById('input-price')?.focus();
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
    const nearestA = findNearestSettlement(trip.fromCoords);
    if (nearestA) setFromSettlementId(nearestA.id);
    setFromLandmark(trip.fromLandmark);

    const nearestB = findNearestSettlement(trip.toCoords);
    if (nearestB) {
      setRideScope('district');
      setToSettlementId(nearestB.id);
      setToCoords(trip.toCoords);
      setToLandmark('');
    } else {
      setRideScope('village');
      setVillageToText(trip.toName);
      setToCoords(null);
    }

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
                  {activeOrder ? activeOrder.toName : displayToName}
                </span>
              </div>
            </div>
            <span className="shrink-0 rounded-xl bg-[#10B981] px-3.5 py-2 text-[12px] font-extrabold text-white shadow-sm">
              {activeOrder
                ? formatPrice(activeOrder.price)
                : Number(priceInputValue) > 0
                  ? formatPrice(Number(priceInputValue))
                  : t.priceLabel}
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
                  {displayToName}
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
            {rideScope === 'district' && route && (
              <div className="flex justify-end">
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
              </div>
            )}

            <div className="grid grid-cols-2 gap-1.5 rounded-2xl bg-gray-100 p-1">
              <button
                id="btn-scope-district"
                type="button"
                onClick={() => {
                  setOpenSettlementPicker(null);
                  handleScopeChange('district');
                }}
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
                onClick={() => {
                  setOpenSettlementPicker(null);
                  handleScopeChange('village');
                }}
                className={`rounded-xl px-2.5 py-2 text-[12px] font-bold transition ${
                  rideScope === 'village'
                    ? 'bg-white text-[#10B981] shadow-sm'
                    : 'text-gray-500 hover:text-[#111827]'
                }`}
              >
                {t.scopeVillage}
              </button>
            </div>

            {/* Точка А: встроенный список на сайте + GPS + ориентир снизу */}
            <div className="space-y-2">
              <div className="flex items-center gap-2.5 rounded-2xl border border-[#10B981]/30 bg-[#ECFDF5]/45 px-3 py-2">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#10B981]">
                  <span className="h-2 w-2 rounded-full bg-white" />
                </span>
                <button
                  id="select-from-settlement"
                  type="button"
                  onClick={() =>
                    setOpenSettlementPicker((prev) => (prev === 'A' ? null : 'A'))
                  }
                  className="flex min-w-0 flex-1 items-center justify-between gap-2 text-left"
                >
                  <div className="min-w-0 flex-1">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-[#059669]">
                      {t.fromLabel} · {t.selectSettlementLabel}
                    </div>
                    <div className="truncate text-[15px] font-bold text-[#111827]">
                      {displayFromName}
                    </div>
                  </div>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 text-[#059669] transition-transform ${
                      openSettlementPicker === 'A' ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                <button
                  id="btn-locate-me"
                  type="button"
                  onClick={handleLocateMe}
                  disabled={isLocating}
                  title={t.locateMe}
                  aria-label={t.locateMe}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white text-[#10B981] shadow-sm ring-1 ring-[#10B981]/20 transition hover:bg-[#ECFDF5] active:scale-95"
                >
                  <Navigation className="h-4 w-4" strokeWidth={2.2} />
                </button>
              </div>

              {openSettlementPicker === 'A' && (
                <div
                  id="list-from-settlement"
                  className="max-h-56 overflow-y-auto rounded-2xl border border-[#10B981]/25 bg-white p-1.5 shadow-[0_12px_32px_rgba(17,24,39,0.12)]"
                >
                  <div className="grid grid-cols-1 gap-1">
                    {(rideScope === 'village'
                      ? villageSettlements
                      : SAURAN_SETTLEMENTS
                    ).map((s) => {
                      const active = s.id === fromSettlementId;
                      return (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => handleSelectFromSettlement(s.id)}
                          className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-[14px] font-bold transition ${
                            active
                              ? 'bg-[#ECFDF5] text-[#059669]'
                              : 'text-[#111827] hover:bg-gray-50 active:bg-gray-100'
                          }`}
                        >
                          <span>{lang === 'kk' ? s.nameKk : s.nameRu}</span>
                          {active && <Check className="h-4 w-4 shrink-0 text-[#10B981]" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="flex items-center gap-2 rounded-xl border border-gray-200 bg-[#F9FAFB] px-3 py-2 focus-within:border-[#10B981] focus-within:bg-white">
                <MapPin className="h-3.5 w-3.5 shrink-0 text-[#10B981]" />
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

                {/* Точка Б: встроенный список на сайте + ориентир снизу */}
                <div className="space-y-2">
                  <button
                    id="select-to-settlement"
                    type="button"
                    onClick={() =>
                      setOpenSettlementPicker((prev) => (prev === 'B' ? null : 'B'))
                    }
                    className="flex w-full items-center gap-2.5 rounded-2xl border border-gray-200 bg-[#F9FAFB] px-3 py-2 text-left transition focus:border-[#10B981] focus:bg-white"
                  >
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#111827]">
                      <span className="h-2 w-2 rounded-[2px] bg-white" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-gray-400">
                        {t.toLabel} · {t.selectSettlementLabel}
                      </div>
                      <div className="truncate text-[15px] font-bold text-[#111827]">
                        {lang === 'kk' ? toSettlement.nameKk : toSettlement.nameRu}
                      </div>
                    </div>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-gray-400 transition-transform ${
                        openSettlementPicker === 'B' ? 'rotate-180' : ''
                      }`}
                    />
                  </button>

                  {openSettlementPicker === 'B' && (
                    <div
                      id="list-to-settlement"
                      className="max-h-56 overflow-y-auto rounded-2xl border border-gray-200 bg-white p-1.5 shadow-[0_12px_32px_rgba(17,24,39,0.12)]"
                    >
                      <div className="grid grid-cols-1 gap-1">
                        {SAURAN_SETTLEMENTS.map((s) => {
                          const active = s.id === toSettlementId;
                          return (
                            <button
                              key={s.id}
                              type="button"
                              onClick={() => handleSelectToSettlement(s.id)}
                              className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-[14px] font-bold transition ${
                                active
                                  ? 'bg-[#ECFDF5] text-[#059669]'
                                  : 'text-[#111827] hover:bg-gray-50 active:bg-gray-100'
                              }`}
                            >
                              <span>{lang === 'kk' ? s.nameKk : s.nameRu}</span>
                              {active && (
                                <Check className="h-4 w-4 shrink-0 text-[#10B981]" />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  <div className="flex items-center gap-2 rounded-xl border border-gray-200 bg-[#F9FAFB] px-3 py-2 focus-within:border-[#10B981] focus-within:bg-white">
                    <MapPin className="h-3.5 w-3.5 shrink-0 text-gray-400" />
                    <input
                      id="input-to-landmark"
                      type="text"
                      value={toLandmark}
                      onChange={(e) => setToLandmark(e.target.value)}
                      placeholder={t.toLandmarkPlaceholder}
                      className="min-w-0 flex-1 bg-transparent text-[13px] font-medium text-[#111827] placeholder:text-gray-400 focus:outline-none"
                    />
                    {toLandmark && (
                      <button
                        type="button"
                        onClick={() => setToLandmark('')}
                        aria-label={t.clear}
                        className="text-gray-400 hover:text-[#111827]"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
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
                    value={villageToText}
                    onChange={(e) => setVillageToText(e.target.value)}
                    placeholder={t.villageToPlaceholder}
                    className="w-full bg-transparent text-[14px] font-semibold text-[#111827] placeholder:text-gray-400 focus:outline-none"
                  />
                </div>
                {villageToText && (
                  <button
                    type="button"
                    onClick={() => setVillageToText('')}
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
              villageOnlyFullCabin={rideScope === 'village'}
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
              {isInstalledPwa &&
                (Number(priceInputValue) > 0 || recommendedPrice !== null) && (
                  <span className="rounded-lg bg-white/20 px-2 py-0.5 text-[13px] font-bold">
                    {formatPrice(Number(priceInputValue) || recommendedPrice || 0)}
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

      {/* Post-trip Driver Rating Modal */}
      <DriverRatingModal
        isOpen={Boolean(ratingOrder)}
        lang={lang}
        order={ratingOrder}
        onSubmit={(orderId, rating, comment) => {
          try {
            const raw = localStorage.getItem('aul_taxi_driver_ratings');
            const list = raw ? (JSON.parse(raw) as unknown[]) : [];
            list.push({
              orderId,
              driverId: ratingOrder?.driver?.id ?? null,
              rating,
              comment,
              createdAt: new Date().toISOString(),
            });
            localStorage.setItem('aul_taxi_driver_ratings', JSON.stringify(list));
          } catch {
            // Ignore storage errors
          }
          setRatingOrder(null);
          showToast(
            lang === 'kk'
              ? 'Бағаңыз үшін рақмет!'
              : 'Спасибо за вашу оценку!'
          );
        }}
        onClose={() => setRatingOrder(null)}
      />
    </div>
  );
}

export default App;
