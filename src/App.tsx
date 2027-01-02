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
import { WelcomeScreen } from './components/WelcomeScreen';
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
  enablePushNotifications,
  getNotificationPermission,
  syncExistingPushSubscription,
} from './services/pushService';
import {
  loadActiveOrderId,
  loadAdminSession,
  loadAppMode,
  loadDriverProfile,
  loadLanguage,
  loadSettings,
  loadTripHistory,
  loadUserProfile,
  saveActiveOrderId,
  saveAppMode,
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

  // Screen mode: isolated Driver Cabinet if driver is logged in and active
  const [driverModeOpen, setDriverModeOpen] = useState(
    () => loadAppMode() === 'driver' && Boolean(loadDriverProfile())
  );
  const [adminModeOpen, setAdminModeOpen] = useState(false);
  const [ratingOrder, setRatingOrder] = useState<TripOrder | null>(null);
  const [pushPermission, setPushPermission] = useState<NotificationPermission | 'unsupported'>(() => getNotificationPermission());

  // Passenger Realtime Chat state
  const [chatOpen, setChatOpen] = useState(false);
  const [chatMessages, setChatMessages] = useState<OrderMessage[]>([]);
  const chatOpenRef = useRef(chatOpen);
  useEffect(() => {
    chatOpenRef.current = chatOpen;
  }, [chatOpen]);

  // Point A (default: user's home village or Shornak)
  const [fromSettlementId, setFromSettlementId] = useState<string>(() => {
    const saved = loadUserProfile()?.homeSettlementId;
    if (saved && SAURAN_SETTLEMENTS.some((s) => s.id === saved)) return saved;
    return 'shornak';
  });
  const [fromCustomAddress, setFromCustomAddress] = useState<string | null>(null);
  const [fromCustomArea, setFromCustomArea] = useState<PlaceArea | null>(null);
  const [fromCoords, setFromCoords] = useState<Coordinates>(() => {
    const saved = loadUserProfile()?.homeSettlementId;
    const found = saved
      ? SAURAN_SETTLEMENTS.find((s) => s.id === saved)
      : undefined;
    return found ? { lat: found.lat, lng: found.lng } : MAP_CONFIG.DEFAULT_CENTER;
  });
  const [fromLandmark, setFromLandmark] = useState<string>('');

  // Point B (default: Turkestan, or Shornak if home village is Turkestan)
  const [toSettlementId, setToSettlementId] = useState<string>(() => {
    const saved = loadUserProfile()?.homeSettlementId;
    return saved === 'turkestan' ? 'shornak' : 'turkestan';
  });
  const [toLandmark, setToLandmark] = useState<string>('');
  const [villageToText, setVillageToText] = useState<string>('');
  const [toCoords, setToCoords] = useState<Coordinates | null>(() => {
    const saved = loadUserProfile()?.homeSettlementId;
    const targetId = saved === 'turkestan' ? 'shornak' : 'turkestan';
    const found =
      SAURAN_SETTLEMENTS.find((s) => s.id === targetId) ?? SAURAN_SETTLEMENTS[1];
    return { lat: found.lat, lng: found.lng };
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

  // Sync existing Web Push subscription when language / user / driver changes
  useEffect(() => {
    if (pushPermission !== 'granted') return;
    if (driverModeOpen && driverProfile) {
      void syncExistingPushSubscription({
        role: 'driver',
        lang,
        driverId: driverProfile.id,
      });
    } else if (profile?.phone) {
      void syncExistingPushSubscription({
        role: 'passenger',
        lang,
        passengerPhone: profile.phone,
      });
    }
  }, [lang, profile?.phone, driverProfile?.id, driverModeOpen, pushPermission]);

  // Listen for push notification taps posted by sw.js so MP3 greetings play on foreground
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
    const onSwMessage = (event: MessageEvent) => {
      const msg = event.data as { type?: string; status?: string } | undefined;
      if (msg?.type === 'PUSH_OPENED') {
        if (msg.status === 'in_progress') {
          speakTripGreeting('start', lang);
        } else if (msg.status === 'completed') {
          speakTripGreeting('end', lang);
        }
      }
    };
    navigator.serviceWorker.addEventListener('message', onSwMessage);
    return () => {
      navigator.serviceWorker.removeEventListener('message', onSwMessage);
    };
  }, [lang]);

  const handleEnablePush = useCallback(async () => {
    const result = await enablePushNotifications({
      role: driverModeOpen && driverProfile ? 'driver' : 'passenger',
      lang,
      passengerPhone: profile?.phone ?? null,
      driverId: driverProfile?.id ?? null,
    });
    setPushPermission(getNotificationPermission());
    if (result === 'granted') {
      showToast(
        lang === 'kk'
          ? 'Хабарландырулар қосылды!'
          : 'Уведомления включены!'
      );
    } else if (result === 'denied') {
      showToast(
        lang === 'kk'
          ? 'Телефон баптауларынан хабарландыруға рұқсат беріңіз'
          : 'Разрешите уведомления в настройках телефона'
      );
    }
  }, [driverModeOpen, driverProfile, lang, profile?.phone, showToast]);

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
  const homeSettlementId = profile?.homeSettlementId || 'shornak';

  const orderedSettlements = useMemo(() => {
    const priorityIds =
      homeSettlementId === 'turkestan'
        ? ['turkestan', 'shornak']
        : [homeSettlementId, 'turkestan'];
    const priority = priorityIds
      .map((id) => SAURAN_SETTLEMENTS.find((s) => s.id === id))
      .filter((s): s is (typeof SAURAN_SETTLEMENTS)[number] => Boolean(s));
    const rest = SAURAN_SETTLEMENTS.filter((s) => !priorityIds.includes(s.id));
    return [...priority, ...rest];
  }, [homeSettlementId]);

  const villageSettlements = useMemo(
    () => orderedSettlements.filter((s) => s.id !== 'turkestan'),
    [orderedSettlements]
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

  const applyHomeSettlementDefaults = useCallback(
    (homeId?: string) => {
      if (!homeId) return;
      const home = SAURAN_SETTLEMENTS.find((s) => s.id === homeId);
      if (!home) return;
      const oppositeId = homeId === 'turkestan' ? 'shornak' : 'turkestan';
      const opposite =
        SAURAN_SETTLEMENTS.find((s) => s.id === oppositeId) ??
        SAURAN_SETTLEMENTS[1];
      setFromSettlementId(home.id);
      setFromCustomAddress(null);
      setFromCustomArea(null);
      setFromCoords({ lat: home.lat, lng: home.lng });
      setToSettlementId(opposite.id);
      if (rideScope === 'district') {
        setToCoords({ lat: opposite.lat, lng: opposite.lng });
      }
      setCustomPrice(null);
      flyTo({ lat: home.lat, lng: home.lng }, 13);
    },
    [flyTo, rideScope]
  );

  const handleAuthSubmit = (newProfile: UserProfile) => {
    const prevHome = profile?.homeSettlementId;
    saveUserProfile(newProfile);
    setProfile(newProfile);
    if (newProfile.homeSettlementId && newProfile.homeSettlementId !== prevHome) {
      applyHomeSettlementDefaults(newProfile.homeSettlementId);
    }
    void syncPassengerProfileDb(newProfile);
    setAuthModalOpen(false);
    if (pendingOrderAfterAuth) {
      setPendingOrderAfterAuth(false);
      void finalizeOrder(newProfile);
    }
  };

  const handleWelcomeComplete = (newProfile: UserProfile) => {
    saveUserProfile(newProfile);
    setProfile(newProfile);
    applyHomeSettlementDefaults(newProfile.homeSettlementId);
    void syncPassengerProfileDb(newProfile);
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
          <div className="flex items-center gap-2 rounded-2xl bg-[#141414] px-4 py-2.5 text-[13px] font-semibold text-white shadow-[0_10px_28px_rgba(0,0,0,0.28)]">
            <span className="h-2 w-2 rounded-full bg-[#60B45A]" />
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
              <div className="flex items-center gap-2 text-[13px] font-bold text-[#141414]">
                <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-[#60B45A]" />
                <span className="truncate">{displayFromName}</span>
              </div>
              <div className="mt-0.5 flex items-center gap-2 text-[12px] font-semibold text-gray-500">
                <span className="h-2.5 w-2.5 shrink-0 rounded-[3px] bg-[#141414]" />
                <span className="truncate">
                  {activeOrder ? activeOrder.toName : displayToName}
                </span>
              </div>
            </div>
            <span className="shrink-0 rounded-xl bg-[#60B45A] px-3.5 py-2 text-[12px] font-extrabold text-white shadow-sm">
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
            pushPermission={pushPermission}
            onEnablePush={handleEnablePush}
            onOpenChat={handleOpenPassengerChat}
            onCancel={handleCancelOrder}
            onNewOrder={handleNewOrder}
          />
        ) : pinMode === 'B' ? (
          <div className="space-y-3 pb-1">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#141414] text-white">
                <MapPin className="h-5 w-5" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="text-[11px] font-bold uppercase tracking-wider text-gray-400">
                  {t.toLabel}
                </div>
                <div className="truncate text-[15px] font-bold text-[#141414]">
                  {displayToName}
                </div>
              </div>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setPinMode(null)}
                className="h-12 flex-1 rounded-2xl border border-[#E4E4E7] bg-white text-[14px] font-bold text-[#141414] transition hover:bg-[#F4F4F5]"
              >
                {t.cancelPinMode}
              </button>
              <button
                type="button"
                onClick={handleConfirmPinMode}
                className="flex h-12 flex-[2] items-center justify-center gap-1.5 rounded-2xl bg-[#60B45A] text-[15px] font-bold text-white shadow-[0_6px_18px_rgba(96,180,90,0.3)] transition hover:bg-[#367532]"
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
                <div className="flex items-center gap-2 rounded-xl bg-[#EEF7ED] px-2.5 py-1 text-[11px] font-bold text-[#367532]">
                  <span className="inline-flex items-center gap-1">
                    <Route className="h-3 w-3" />
                    {route.distanceKm} {t.kmUnit}
                  </span>
                  <span className="h-2.5 w-px bg-[#60B45A]/30" />
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3 w-3" />
                    {formatDuration(route.durationMin, lang)}
                  </span>
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-1.5 rounded-2xl bg-[#F4F4F5] p-1">
              <button
                id="btn-scope-district"
                type="button"
                onClick={() => {
                  setOpenSettlementPicker(null);
                  handleScopeChange('district');
                }}
                className={`rounded-xl px-2.5 py-2 text-[12px] font-bold transition ${
                  rideScope === 'district'
                    ? 'bg-white text-[#60B45A] shadow-sm'
                    : 'text-gray-500 hover:text-[#141414]'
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
                    ? 'bg-white text-[#60B45A] shadow-sm'
                    : 'text-gray-500 hover:text-[#141414]'
                }`}
              >
                {t.scopeVillage}
              </button>
            </div>

            {/* Точка А: встроенный список на сайте + GPS + ориентир снизу */}
            <div className="space-y-2">
              <div className="flex items-center gap-2.5 rounded-2xl border border-[#60B45A]/30 bg-[#EEF7ED]/45 px-3 py-2">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#60B45A]">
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
                    <div className="text-[10px] font-bold uppercase tracking-wider text-[#367532]">
                      {t.fromLabel} · {t.selectSettlementLabel}
                    </div>
                    <div className="truncate text-[15px] font-bold text-[#141414]">
                      {displayFromName}
                    </div>
                  </div>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 text-[#367532] transition-transform ${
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
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white text-[#60B45A] shadow-sm ring-1 ring-[#60B45A]/20 transition hover:bg-[#EEF7ED] active:scale-95"
                >
                  <Navigation className="h-4 w-4" strokeWidth={2.2} />
                </button>
              </div>

              {openSettlementPicker === 'A' && (
                <div
                  id="list-from-settlement"
                  className="max-h-56 overflow-y-auto rounded-2xl border border-[#60B45A]/25 bg-white p-1.5 shadow-[0_12px_32px_rgba(0,0,0,0.12)]"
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
                              ? 'bg-[#EEF7ED] text-[#367532]'
                              : 'text-[#141414] hover:bg-[#F4F4F5] active:bg-[#F4F4F5]'
                          }`}
                        >
                          <span>{lang === 'kk' ? s.nameKk : s.nameRu}</span>
                          {active && <Check className="h-4 w-4 shrink-0 text-[#60B45A]" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="flex items-center gap-2 rounded-xl border border-[#E4E4E7] bg-[#F4F4F5] px-3 py-2 focus-within:border-[#60B45A] focus-within:bg-white">
                <MapPin className="h-3.5 w-3.5 shrink-0 text-[#60B45A]" />
                <input
                  id="input-landmark"
                  type="text"
                  value={fromLandmark}
                  onChange={(e) => setFromLandmark(e.target.value)}
                  placeholder={t.landmarkPlaceholder}
                  className="min-w-0 flex-1 bg-transparent text-[13px] font-medium text-[#141414] placeholder:text-gray-400 focus:outline-none"
                />
                {fromLandmark && (
                  <button
                    type="button"
                    onClick={() => setFromLandmark('')}
                    aria-label={t.clear}
                    className="text-gray-400 hover:text-[#141414]"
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
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#60B45A]/25 bg-[#EEF7ED] px-3 py-1 text-[11px] font-bold text-[#367532] transition hover:bg-[#E2F2E0] active:scale-95"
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
                    className="flex w-full items-center gap-2.5 rounded-2xl border border-[#E4E4E7] bg-[#F4F4F5] px-3 py-2 text-left transition focus:border-[#60B45A] focus:bg-white"
                  >
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#141414]">
                      <span className="h-2 w-2 rounded-[2px] bg-white" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-gray-400">
                        {t.toLabel} · {t.selectSettlementLabel}
                      </div>
                      <div className="truncate text-[15px] font-bold text-[#141414]">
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
                      className="max-h-56 overflow-y-auto rounded-2xl border border-[#E4E4E7] bg-white p-1.5 shadow-[0_12px_32px_rgba(0,0,0,0.12)]"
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
                                  ? 'bg-[#EEF7ED] text-[#367532]'
                                  : 'text-[#141414] hover:bg-[#F4F4F5] active:bg-[#F4F4F5]'
                              }`}
                            >
                              <span>{lang === 'kk' ? s.nameKk : s.nameRu}</span>
                              {active && (
                                <Check className="h-4 w-4 shrink-0 text-[#60B45A]" />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  <div className="flex items-center gap-2 rounded-xl border border-[#E4E4E7] bg-[#F4F4F5] px-3 py-2 focus-within:border-[#60B45A] focus-within:bg-white">
                    <MapPin className="h-3.5 w-3.5 shrink-0 text-gray-400" />
                    <input
                      id="input-to-landmark"
                      type="text"
                      value={toLandmark}
                      onChange={(e) => setToLandmark(e.target.value)}
                      placeholder={t.toLandmarkPlaceholder}
                      className="min-w-0 flex-1 bg-transparent text-[13px] font-medium text-[#141414] placeholder:text-gray-400 focus:outline-none"
                    />
                    {toLandmark && (
                      <button
                        type="button"
                        onClick={() => setToLandmark('')}
                        aria-label={t.clear}
                        className="text-gray-400 hover:text-[#141414]"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </>
            ) : (
              <div className="flex items-center gap-2.5 rounded-2xl border border-[#E4E4E7] bg-[#F4F4F5] px-3 py-2.5 focus-within:border-[#60B45A] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#60B45A]/15">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#141414]">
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
                    className="w-full bg-transparent text-[14px] font-semibold text-[#141414] placeholder:text-gray-400 focus:outline-none"
                  />
                </div>
                {villageToText && (
                  <button
                    type="button"
                    onClick={() => setVillageToText('')}
                    aria-label={t.clear}
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-gray-400 hover:bg-[#E4E4E7]/70 hover:text-[#141414]"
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
              <div className="flex items-center justify-between gap-2.5 rounded-[20px] border border-[#C9E3C6] bg-[#EEF7ED] px-3.5 py-2.5">
                <div className="flex min-w-0 items-center gap-2 text-[12px] font-bold text-[#367532]">
                  <Download className="h-4 w-4 shrink-0" />
                  <span className="leading-snug">{t.pwaGateBanner}</span>
                </div>
                <button
                  id="btn-open-pwa-install"
                  type="button"
                  onClick={() => setInstallModalOpen(true)}
                  className="brand-btn shrink-0 rounded-full px-3.5 py-1.5 text-[11px] font-extrabold transition active:scale-95"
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
              className={`flex h-14 w-full items-center justify-center gap-2 rounded-full px-5 text-[16px] font-extrabold tracking-[-0.01em] text-white transition active:scale-[0.98] disabled:opacity-70 ${
                isInstalledPwa ? 'brand-btn' : 'ink-btn'
              }`}
            >
              {!isInstalledPwa && <Lock className="h-4 w-4 shrink-0 text-[#60B45A]" />}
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
          !profile?.homeSettlementId ||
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
        pushPermission={pushPermission}
        onEnablePush={handleEnablePush}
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

      {/* Full Driver Screen (isolated Driver Cabinet when logged in) */}
      {driverModeOpen && (
        <DriverScreen
          lang={lang}
          driver={driverProfile}
          onLanguageChange={setLang}
          onDriverChange={(next) => {
            setDriverProfile(next);
            if (next) {
              saveAppMode('driver');
              setDriverModeOpen(true);
            } else {
              saveAppMode('passenger');
              setDriverModeOpen(false);
            }
          }}
          onAdminLogin={(session) => {
            setAdminSession(session);
            saveAppMode('passenger');
            setDriverModeOpen(false);
            setAdminModeOpen(true);
          }}
          onBackToPassenger={() => {
            if (!driverProfile) {
              saveAppMode('passenger');
              setDriverModeOpen(false);
            }
          }}
        />
      )}

      {/* First-visit Welcome Onboarding (Name, Phone, Home Village) */}
      {!profile?.homeSettlementId && !driverModeOpen && !adminModeOpen && (
        <WelcomeScreen
          lang={lang}
          initialProfile={profile}
          onLanguageChange={setLang}
          onComplete={handleWelcomeComplete}
          onOpenDriverLogin={() => setDriverModeOpen(true)}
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
