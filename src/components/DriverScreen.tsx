import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Bell,
  CarFront,
  CheckCircle2,
  Clock,
  Flag,
  Loader2,
  Lock,
  LogOut,
  MapPin,
  MessageCircle,
  MessageSquareText,
  Phone,
  Power,
  Radio,
  RefreshCw,
  Send,
  User,
  Users,
  Volume2,
} from 'lucide-react';
import {
  formatPrice,
  formatRideFormat,
  TRANSLATIONS,
} from '../i18n/translations';
import {
  acceptOrderAtomicDb,
  createOrderGpsChannel,
  driverResubmitDb,
  fetchActiveDriverOrderDb,
  fetchOrderMessagesDb,
  fetchSearchingOrdersDb,
  markOrderMessagesReadDb,
  portalLoginDb,
  refreshDriverStatusDb,
  registerDriverDb,
  sendOrderMessageDb,
  setDriverOnlineDb,
  subscribeToDriverApproval,
  subscribeToOrderMessages,
  subscribeToSearchingOrders,
  updateOrderStatusDb,
} from '../services/supabaseApi';
import { isSupabaseConfigured } from '../services/supabaseClient';
import {
  clearDriverProfile,
  saveAdminSession,
  saveDriverProfile,
} from '../services/storage';
import type {
  AdminSession,
  Coordinates,
  DriverProfile,
  Language,
  OrderMessage,
  TripOrder,
} from '../types/taxi';
import { buildTelLink, buildWhatsAppLink } from '../utils/links';
import { formatKzPhone, isValidKzPhone } from '../utils/phone';
import {
  enablePushNotifications,
  getNotificationPermission,
} from '../services/pushService';
import { playChatMessageSound, playNewOrderSound } from '../utils/sound';
import { DriverRouteMap } from './DriverRouteMap';
import { OrderChatSheet } from './OrderChatSheet';

interface DriverScreenProps {
  lang: Language;
  driver: DriverProfile | null;
  onLanguageChange: (lang: Language) => void;
  onDriverChange: (driver: DriverProfile | null) => void;
  onAdminLogin: (session: AdminSession) => void;
  onBackToPassenger: () => void;
}

const GPS_BROADCAST_INTERVAL_MS = 3500;

export function DriverScreen({
  lang,
  driver,
  onLanguageChange,
  onDriverChange,
  onAdminLogin,
  onBackToPassenger,
}: DriverScreenProps) {
  const t = TRANSLATIONS[lang];

  // Auth form state (text-only registration, no photo uploads)
  const [authTab, setAuthTab] = useState<'login' | 'register'>('login');
  const [loginValue, setLoginValue] = useState('');
  const [password, setPassword] = useState('');
  const [regName, setRegName] = useState('');
  const [regPhone, setRegPhone] = useState('+7 ');
  const [regCarModel, setRegCarModel] = useState('');
  const [regCarColor, setRegCarColor] = useState('');
  const [regCarNumber, setRegCarNumber] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);

  // Rejected driver resubmission form
  const [isResubmitting, setIsResubmitting] = useState(false);
  const [resubmitName, setResubmitName] = useState('');
  const [resubmitCarModel, setResubmitCarModel] = useState('');
  const [resubmitCarColor, setResubmitCarColor] = useState('');
  const [resubmitCarNumber, setResubmitCarNumber] = useState('');
  const [resubmitBusy, setResubmitBusy] = useState(false);
  const [resubmitError, setResubmitError] = useState<string | null>(null);

  // Driver dashboard state
  const [isTogglingOnline, setIsTogglingOnline] = useState(false);
  const [isCheckingStatus, setIsCheckingStatus] = useState(false);
  const [searchingOrders, setSearchingOrders] = useState<TripOrder[]>([]);
  const [activeOrder, setActiveOrder] = useState<TripOrder | null>(null);
  const [acceptingId, setAcceptingId] = useState<string | null>(null);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [feedToast, setFeedToast] = useState<string | null>(null);
  const [driverCoords, setDriverCoords] = useState<Coordinates | null>(null);

  // Realtime chat state
  const [chatOpen, setChatOpen] = useState(false);
  const [confirmLogoutOpen, setConfirmLogoutOpen] = useState(false);
  const [pushPerm, setPushPerm] = useState<NotificationPermission | 'unsupported'>(() => getNotificationPermission());
  const [chatMessages, setChatMessages] = useState<OrderMessage[]>([]);
  const chatOpenRef = useRef(chatOpen);
  useEffect(() => {
    chatOpenRef.current = chatOpen;
  }, [chatOpen]);

  // Live GPS broadcasting state
  const [gpsActive, setGpsActive] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const lastGpsSentRef = useRef<number>(0);

  const toastTimerRef = useRef<number | null>(null);
  const showNotice = useCallback((msg: string) => {
    setFeedToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setFeedToast(null), 3000);
  }, []);

  // Pre-fill resubmit fields when rejected
  useEffect(() => {
    if (driver?.approvalStatus === 'rejected') {
      setResubmitName(driver.name);
      setResubmitCarModel(driver.carModel);
      setResubmitCarColor(driver.carColor);
      setResubmitCarNumber(driver.carNumber);
    }
  }, [driver]);

  // ---------- Approval status live sync ----------
  useEffect(() => {
    if (!driver || !isSupabaseConfigured) return;

    const unsubscribe = subscribeToDriverApproval(driver.id, (state) => {
      const updated: DriverProfile = {
        ...driver,
        isApproved: state.isApproved,
        approvalStatus: state.approvalStatus,
        rejectionReason: state.rejectionReason,
        isOnline: state.isOnline,
      };
      saveDriverProfile(updated);
      onDriverChange(updated);
      if (state.approvalStatus === 'pending') {
        setIsResubmitting(false);
      }
    });

    return unsubscribe;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [driver?.id]);

  const isDriverApproved =
    Boolean(driver) &&
    (driver?.approvalStatus === 'approved' || Boolean(driver?.isApproved));

  // ---------- Load active order & live searching feed when approved ----------
  useEffect(() => {
    if (!driver || !isDriverApproved || !isSupabaseConfigured) return;

    let cancelled = false;
    fetchActiveDriverOrderDb(driver.id).then((ord) => {
      if (!cancelled && ord) setActiveOrder(ord);
    });

    if (driver.isOnline) {
      fetchSearchingOrdersDb().then((list) => {
        if (!cancelled) setSearchingOrders(list);
      });
    } else {
      setSearchingOrders([]);
    }

    const unsubscribe = subscribeToSearchingOrders({
      onInsert: (order) => {
        if (!driver.isOnline) return;
        setSearchingOrders((prev) => {
          if (prev.some((o) => o.id === order.id)) return prev;
          playNewOrderSound();
          return [order, ...prev];
        });
      },
      onUpdate: (order) => {
        if (order.status !== 'searching') {
          setSearchingOrders((prev) => prev.filter((o) => o.id !== order.id));
        } else if (driver.isOnline) {
          setSearchingOrders((prev) => {
            if (prev.some((o) => o.id === order.id)) {
              return prev.map((o) => (o.id === order.id ? order : o));
            }
            return [order, ...prev];
          });
        }

        setActiveOrder((curr) => {
          if (!curr || curr.id !== order.id) return curr;
          if (order.status === 'cancelled' || order.status === 'completed') {
            if (order.status === 'cancelled') showNotice(t.orderStatusCancelled);
            setChatOpen(false);
            return null;
          }
          return order;
        });
      },
    });

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [driver, isDriverApproved, showNotice, t.orderStatusCancelled]);

  // ---------- Realtime Chat Messages for Active Order ----------
  useEffect(() => {
    if (!activeOrder || !isSupabaseConfigured) {
      setChatMessages([]);
      return;
    }

    let cancelled = false;
    fetchOrderMessagesDb(activeOrder.id).then((list) => {
      if (!cancelled) setChatMessages(list);
    });

    const unsubscribe = subscribeToOrderMessages(activeOrder.id, {
      onInsert: (msg) => {
        setChatMessages((prev) => {
          if (prev.some((m) => m.id === msg.id)) return prev;
          return [...prev, msg];
        });
        if (msg.senderRole === 'passenger') {
          if (chatOpenRef.current) {
            void markOrderMessagesReadDb(activeOrder.id, 'driver');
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

  const unreadChatCount = chatMessages.filter(
    (m) => m.senderRole === 'passenger' && !m.isRead
  ).length;

  const handleOpenChat = () => {
    setChatOpen(true);
    if (activeOrder && unreadChatCount > 0) {
      setChatMessages((prev) =>
        prev.map((m) =>
          m.senderRole === 'passenger' ? { ...m, isRead: true } : m
        )
      );
      void markOrderMessagesReadDb(activeOrder.id, 'driver');
    }
  };

  const handleSendChatMessage = async (text: string) => {
    if (!activeOrder) return;
    const saved = await sendOrderMessageDb(activeOrder.id, 'driver', text);
    if (saved) {
      setChatMessages((prev) =>
        prev.some((m) => m.id === saved.id) ? prev : [...prev, saved]
      );
    }
  };

  // ---------- Live GPS Broadcast every 3–4 seconds on accepted / in_progress ----------
  useEffect(() => {
    const shouldBroadcast =
      Boolean(activeOrder) &&
      (activeOrder?.status === 'accepted' || activeOrder?.status === 'in_progress') &&
      isSupabaseConfigured;

    if (!shouldBroadcast || !activeOrder) {
      setGpsActive(false);
      setGpsError(null);
      return;
    }

    if (!navigator.geolocation) {
      setGpsActive(false);
      setGpsError(t.driverGpsError);
      return;
    }

    const gps = createOrderGpsChannel(activeOrder.id);
    gps.subscribe();
    lastGpsSentRef.current = 0;
    setGpsActive(true);
    setGpsError(null);

    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        setDriverCoords({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        });
        const now = Date.now();
        if (now - lastGpsSentRef.current < GPS_BROADCAST_INTERVAL_MS) return;
        lastGpsSentRef.current = now;

        gps.sendLocation({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          heading:
            typeof pos.coords.heading === 'number' && !Number.isNaN(pos.coords.heading)
              ? pos.coords.heading
              : null,
          ts: now,
        });
        setGpsError(null);
      },
      () => {
        setGpsError(t.driverGpsError);
      },
      {
        enableHighAccuracy: true,
        maximumAge: 2500,
        timeout: 10000,
      }
    );

    return () => {
      navigator.geolocation.clearWatch(watchId);
      gps.cleanup();
      setGpsActive(false);
      setDriverCoords(null);
    };
  }, [activeOrder?.id, activeOrder?.status, t.driverGpsError]);

  // ---------- Auth Handlers ----------
  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (!isSupabaseConfigured) {
      setAuthError(t.driverSupabaseNotice);
      return;
    }
    if (!loginValue.trim() || password.length < 4) {
      setAuthError(t.driverInvalidCredentials);
      return;
    }

    setAuthBusy(true);
    try {
      const result = await portalLoginDb(loginValue, password);
      if (!result) {
        setAuthError(t.driverInvalidCredentials);
        return;
      }
      if (result.role === 'admin') {
        saveAdminSession(result.session);
        onAdminLogin(result.session);
        return;
      }
      saveDriverProfile(result.driver);
      onDriverChange(result.driver);
    } catch {
      setAuthError(t.driverInvalidCredentials);
    } finally {
      setAuthBusy(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (!isSupabaseConfigured) {
      setAuthError(t.driverSupabaseNotice);
      return;
    }
    if (regName.trim().length < 2) {
      setAuthError(t.authNameError);
      return;
    }
    if (!isValidKzPhone(regPhone)) {
      setAuthError(t.authPhoneError);
      return;
    }
    if (!regCarModel.trim() || !regCarNumber.trim()) {
      setAuthError(t.driverFieldRequired);
      return;
    }
    if (password.length < 4) {
      setAuthError(t.driverPasswordError);
      return;
    }

    setAuthBusy(true);
    try {
      const registered = await registerDriverDb({
        name: regName.trim(),
        phone: formatKzPhone(regPhone),
        carModel: regCarModel.trim(),
        carColor: regCarColor.trim(),
        carNumber: regCarNumber.trim().toUpperCase(),
        password,
      });
      saveDriverProfile(registered);
      onDriverChange(registered);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('PHONE_EXISTS')) {
        setAuthError(t.driverPhoneExists);
      } else {
        setAuthError(t.driverFieldRequired);
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleResubmitSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!driver) return;
    setResubmitError(null);
    if (resubmitName.trim().length < 2 || !resubmitCarModel.trim() || !resubmitCarNumber.trim()) {
      setResubmitError(t.driverFieldRequired);
      return;
    }
    setResubmitBusy(true);
    try {
      const updated = await driverResubmitDb({
        driverId: driver.id,
        name: resubmitName.trim(),
        carModel: resubmitCarModel.trim(),
        carColor: resubmitCarColor.trim(),
        carNumber: resubmitCarNumber.trim().toUpperCase(),
      });
      saveDriverProfile(updated);
      onDriverChange(updated);
      setIsResubmitting(false);
    } catch {
      setResubmitError(t.driverFieldRequired);
    } finally {
      setResubmitBusy(false);
    }
  };

  const handleRefreshApproval = async () => {
    if (!driver) return;
    setIsCheckingStatus(true);
    const status = await refreshDriverStatusDb(driver.id);
    if (status) {
      const updated = { ...driver, ...status };
      saveDriverProfile(updated);
      onDriverChange(updated);
    }
    setIsCheckingStatus(false);
  };

  const handleToggleOnline = async () => {
    if (!driver || isTogglingOnline) return;
    const nextOnline = !driver.isOnline;
    setIsTogglingOnline(true);
    const ok = await setDriverOnlineDb(driver.id, nextOnline);
    if (ok) {
      const updated = { ...driver, isOnline: nextOnline };
      saveDriverProfile(updated);
      onDriverChange(updated);
      if (nextOnline) {
        playNewOrderSound();
        const list = await fetchSearchingOrdersDb();
        setSearchingOrders(list);
      } else {
        setSearchingOrders([]);
      }
    }
    setIsTogglingOnline(false);
  };

  const handleAcceptOrder = async (order: TripOrder) => {
    if (!driver) return;
    setAcceptingId(order.id);
    const accepted = await acceptOrderAtomicDb(order.id, driver.id);
    setAcceptingId(null);

    if (!accepted) {
      setSearchingOrders((prev) => prev.filter((o) => o.id !== order.id));
      showNotice(t.driverOrderTaken);
      return;
    }

    setSearchingOrders((prev) => prev.filter((o) => o.id !== order.id));
    setActiveOrder(accepted);
  };

  const handleAdvanceStatus = async () => {
    if (!activeOrder || updatingStatus) return;
    const nextStatus =
      activeOrder.status === 'accepted'
        ? 'arrived'
        : activeOrder.status === 'arrived'
          ? 'in_progress'
          : activeOrder.status === 'in_progress'
            ? 'completed'
            : null;
    if (!nextStatus) return;

    setUpdatingStatus(true);
    const updated = await updateOrderStatusDb(activeOrder.id, nextStatus);
    setUpdatingStatus(false);

    if (nextStatus === 'completed') {
      setChatOpen(false);
      setActiveOrder(null);
      showNotice(t.orderStatusCompleted);
    } else if (updated) {
      setActiveOrder(updated);
    }
  };

  const handleLogout = async () => {
    if (driver?.isOnline && isSupabaseConfigured) {
      await setDriverOnlineDb(driver.id, false);
    }
    clearDriverProfile();
    setConfirmLogoutOpen(false);
    setChatOpen(false);
    setActiveOrder(null);
    setSearchingOrders([]);
    onDriverChange(null);
  };

  const isLoggedIn = Boolean(driver);

  return (
    <div className="fixed inset-0 z-[750] flex flex-col bg-[#F4F4F5] text-[#141414]">
      {/* Top Bar: dark Yandex Pro bar when logged in, clean white when on login form */}
      <header
        className={
          isLoggedIn
            ? 'bg-[#141414] text-white shadow-[0_2px_12px_rgba(0,0,0,0.16)] pt-safe'
            : 'border-b border-[#E4E4E7] bg-white pt-safe'
        }
      >
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-2 px-3 pb-3 sm:px-4">
          {!isLoggedIn ? (
            <button
              type="button"
              onClick={onBackToPassenger}
              aria-label={t.driverBackToPassenger}
              className="flex h-10 items-center gap-1.5 rounded-full bg-[#F4F4F5] px-3 text-[13px] font-bold text-[#141414] transition hover:bg-[#E4E4E7] active:scale-95"
            >
              <ArrowLeft className="h-4 w-4" />
              <span className="hidden sm:inline">{t.driverBackToPassenger}</span>
            </button>
          ) : (
            <div className="flex min-w-0 items-center gap-2.5">
              <img
                src="/logo.png"
                alt={t.appName}
                className="h-9 w-9 shrink-0 rounded-full bg-white p-0.5 object-contain"
              />
              <div className="min-w-0 leading-tight">
                <div className="truncate text-[13px] font-extrabold text-white sm:text-[14px]">
                  {t.appName}
                </div>
                <div className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[#60B45A]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#60B45A]" />
                  <span>{lang === 'kk' ? 'Жүргізуші кабинеті' : 'Кабинет водителя'}</span>
                </div>
              </div>
            </div>
          )}

          {!isLoggedIn && (
            <div className="flex min-w-0 items-center gap-2">
              <img
                src="/logo.png"
                alt={t.appName}
                className="h-9 w-9 shrink-0 rounded-full object-contain"
              />
              <span className="truncate text-[13px] font-extrabold tracking-[-0.02em] text-[#141414] sm:text-[15px]">
                {t.appName}
              </span>
            </div>
          )}

          <div className="flex shrink-0 items-center gap-1.5">
            <div
              className={`flex items-center rounded-full p-0.5 ${
                isLoggedIn ? 'bg-white/10' : 'bg-[#F4F4F5]'
              }`}
            >
              <button
                type="button"
                onClick={() => onLanguageChange('kk')}
                className={`rounded-full px-2.5 py-1 text-[11px] font-extrabold transition ${
                  lang === 'kk'
                    ? isLoggedIn
                      ? 'bg-[#60B45A] text-white'
                      : 'bg-[#141414] text-white'
                    : isLoggedIn
                      ? 'text-white/65'
                      : 'text-[#71717A]'
                }`}
              >
                ҚАЗ
              </button>
              <button
                type="button"
                onClick={() => onLanguageChange('ru')}
                className={`rounded-full px-2.5 py-1 text-[11px] font-extrabold transition ${
                  lang === 'ru'
                    ? isLoggedIn
                      ? 'bg-[#60B45A] text-white'
                      : 'bg-[#141414] text-white'
                    : isLoggedIn
                      ? 'text-white/65'
                      : 'text-[#71717A]'
                }`}
              >
                РУС
              </button>
            </div>
            {driver && (
              <button
                id="btn-driver-logout"
                type="button"
                onClick={() => setConfirmLogoutOpen(true)}
                title={t.driverLogout}
                aria-label={t.driverLogout}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-white/90 transition hover:bg-rose-500 hover:text-white active:scale-95"
              >
                <LogOut className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Safe exit confirmation modal */}
      {confirmLogoutOpen && (
        <div
          className="animate-fade-in fixed inset-0 z-[820] flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
          onClick={() => setConfirmLogoutOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-slide-up w-full max-w-xs rounded-[24px] bg-white p-5 text-center shadow-2xl"
          >
            <h3 className="text-[18px] font-extrabold text-[#141414]">
              {lang === 'kk' ? 'Жүргізуші режимінен шығу?' : 'Выйти из кабинета водителя?'}
            </h3>
            <p className="mt-1.5 text-[13px] font-medium text-[#71717A]">
              {lang === 'kk'
                ? 'Қайта кіру үшін телефон мен құпиясөз қажет болады.'
                : 'Для возврата потребуется снова войти по номеру и паролю.'}
            </p>
            <div className="mt-5 flex gap-2">
              <button
                type="button"
                onClick={() => setConfirmLogoutOpen(false)}
                className="flex-1 rounded-2xl bg-[#F4F4F5] py-3 text-[14px] font-bold text-[#141414] transition hover:bg-[#E4E4E7]"
              >
                {lang === 'kk' ? 'Болдырмау' : 'Отмена'}
              </button>
              <button
                type="button"
                onClick={handleLogout}
                className="flex-1 rounded-2xl bg-rose-600 py-3 text-[14px] font-extrabold text-white transition hover:bg-rose-700"
              >
                {t.driverLogout}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main scrollable area */}
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col overflow-y-auto p-4 pb-safe">
        {feedToast && (
          <div className="animate-fade-in mb-3 flex items-center gap-2 rounded-2xl bg-[#141414] px-4 py-2.5 text-[13px] font-semibold text-white shadow-md">
            <span className="h-2 w-2 rounded-full bg-[#60B45A]" />
            <span>{feedToast}</span>
          </div>
        )}

        {!isSupabaseConfigured && (
          <div className="mb-4 rounded-2xl border border-[#60B45A]/30 bg-[#EEF7ED] p-3.5 text-[12px] font-medium text-[#367532]">
            {t.driverSupabaseNotice}
          </div>
        )}

        {!driver ? (
          /* ---------------- LOGIN / TEXT-ONLY REGISTER ---------------- */
          <div className="mx-auto w-full max-w-md rounded-3xl bg-white p-5 shadow-[0_12px_36px_rgba(0,0,0,0.08)] ring-1 ring-black/5">
            <div className="mb-4 grid grid-cols-2 rounded-2xl bg-[#F4F4F5] p-1">
              <button
                id="tab-driver-login"
                type="button"
                onClick={() => {
                  setAuthTab('login');
                  setAuthError(null);
                }}
                className={`rounded-xl py-2 text-[13px] font-bold transition ${
                  authTab === 'login'
                    ? 'bg-white text-[#141414] shadow-sm'
                    : 'text-gray-500'
                }`}
              >
                {t.driverLoginTab}
              </button>
              <button
                id="tab-driver-register"
                type="button"
                onClick={() => {
                  setAuthTab('register');
                  setAuthError(null);
                }}
                className={`rounded-xl py-2 text-[13px] font-bold transition ${
                  authTab === 'register'
                    ? 'bg-white text-[#141414] shadow-sm'
                    : 'text-gray-500'
                }`}
              >
                {t.driverRegisterTab}
              </button>
            </div>

            {authTab === 'login' ? (
              <form onSubmit={handleLoginSubmit} className="space-y-3">
                <h1 className="text-[19px] font-extrabold text-[#141414]">
                  {t.driverLoginTitle}
                </h1>

                <div className="flex items-center gap-2.5 rounded-2xl border border-[#E4E4E7] bg-[#F4F4F5] px-3.5 py-3 focus-within:border-[#60B45A] focus-within:bg-white">
                  <Phone className="h-4 w-4 shrink-0 text-gray-400" />
                  <input
                    id="driver-login-phone"
                    type="text"
                    value={loginValue}
                    onChange={(e) => setLoginValue(e.target.value)}
                    placeholder={t.driverLoginOrPhonePlaceholder}
                    className="min-w-0 flex-1 bg-transparent text-[14px] font-semibold focus:outline-none"
                  />
                </div>

                <div className="flex items-center gap-2.5 rounded-2xl border border-[#E4E4E7] bg-[#F4F4F5] px-3.5 py-3 focus-within:border-[#60B45A] focus-within:bg-white">
                  <Lock className="h-4 w-4 shrink-0 text-gray-400" />
                  <input
                    id="driver-login-password"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={t.driverPasswordPlaceholder}
                    className="min-w-0 flex-1 bg-transparent text-[14px] font-semibold focus:outline-none"
                  />
                </div>

                {authError && (
                  <p className="rounded-xl bg-rose-50 px-3 py-2 text-[12px] font-semibold text-rose-600">
                    {authError}
                  </p>
                )}

                <button
                  id="btn-driver-login-submit"
                  type="submit"
                  disabled={authBusy}
                  className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[#60B45A] text-[15px] font-bold text-white shadow-[0_6px_18px_rgba(96,180,90,0.3)] transition hover:bg-[#367532] disabled:opacity-60"
                >
                  {authBusy && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>{t.driverLoginBtn}</span>
                </button>
              </form>
            ) : (
              <form onSubmit={handleRegisterSubmit} className="space-y-3">
                <h1 className="text-[19px] font-extrabold text-[#141414]">
                  {t.driverRegisterTitle}
                </h1>

                <div className="flex items-center gap-2.5 rounded-2xl border border-[#E4E4E7] bg-[#F4F4F5] px-3.5 py-2.5 focus-within:border-[#60B45A] focus-within:bg-white">
                  <User className="h-4 w-4 shrink-0 text-gray-400" />
                  <input
                    type="text"
                    value={regName}
                    onChange={(e) => setRegName(e.target.value)}
                    placeholder={t.driverFullNamePlaceholder}
                    className="min-w-0 flex-1 bg-transparent text-[14px] font-semibold focus:outline-none"
                  />
                </div>

                <div className="flex items-center gap-2.5 rounded-2xl border border-[#E4E4E7] bg-[#F4F4F5] px-3.5 py-2.5 focus-within:border-[#60B45A] focus-within:bg-white">
                  <Phone className="h-4 w-4 shrink-0 text-gray-400" />
                  <input
                    type="tel"
                    inputMode="tel"
                    value={regPhone}
                    onChange={(e) => setRegPhone(formatKzPhone(e.target.value))}
                    placeholder={t.authPhonePlaceholder}
                    className="min-w-0 flex-1 bg-transparent text-[14px] font-semibold focus:outline-none"
                  />
                </div>

                <input
                  type="text"
                  value={regCarModel}
                  onChange={(e) => setRegCarModel(e.target.value)}
                  placeholder={t.driverCarModelPlaceholder}
                  className="w-full rounded-2xl border border-[#E4E4E7] bg-[#F4F4F5] px-3.5 py-2.5 text-[14px] font-semibold focus:border-[#60B45A] focus:bg-white focus:outline-none"
                />

                <div className="grid grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    value={regCarColor}
                    onChange={(e) => setRegCarColor(e.target.value)}
                    placeholder={t.driverCarColorPlaceholder}
                    className="w-full rounded-2xl border border-[#E4E4E7] bg-[#F4F4F5] px-3.5 py-2.5 text-[14px] font-semibold focus:border-[#60B45A] focus:bg-white focus:outline-none"
                  />
                  <input
                    type="text"
                    value={regCarNumber}
                    onChange={(e) => setRegCarNumber(e.target.value.toUpperCase())}
                    placeholder={t.driverPlatePlaceholder}
                    className="w-full rounded-2xl border border-[#E4E4E7] bg-[#F4F4F5] px-3.5 py-2.5 text-[14px] font-semibold uppercase placeholder:normal-case focus:border-[#60B45A] focus:bg-white focus:outline-none"
                  />
                </div>

                <div className="flex items-center gap-2.5 rounded-2xl border border-[#E4E4E7] bg-[#F4F4F5] px-3.5 py-2.5 focus-within:border-[#60B45A] focus-within:bg-white">
                  <Lock className="h-4 w-4 shrink-0 text-gray-400" />
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={t.driverPasswordPlaceholder}
                    className="min-w-0 flex-1 bg-transparent text-[14px] font-semibold focus:outline-none"
                  />
                </div>

                {authError && (
                  <p className="rounded-xl bg-rose-50 px-3 py-2 text-[12px] font-semibold text-rose-600">
                    {authError}
                  </p>
                )}

                <button
                  id="btn-driver-register-submit"
                  type="submit"
                  disabled={authBusy}
                  className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[#60B45A] text-[15px] font-bold text-white shadow-[0_6px_18px_rgba(96,180,90,0.3)] transition hover:bg-[#367532] disabled:opacity-60"
                >
                  {authBusy && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>{t.driverRegisterBtn}</span>
                </button>
              </form>
            )}
          </div>
        ) : driver.approvalStatus === 'rejected' && !isDriverApproved ? (
          /* ---------------- REJECTED APPLICATION + RESUBMIT ---------------- */
          <div className="mx-auto mt-3 w-full max-w-md rounded-3xl bg-white p-6 shadow-[0_12px_36px_rgba(0,0,0,0.08)] ring-1 ring-black/5">
            {!isResubmitting ? (
              <div className="text-center">
                <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-rose-50 text-rose-600">
                  <AlertCircle className="h-8 w-8" />
                </span>
                <h1 className="mt-4 text-[20px] font-extrabold text-[#141414]">
                  {t.driverRejectedTitle}
                </h1>
                {driver.rejectionReason && (
                  <div className="mt-3 rounded-2xl bg-rose-50 p-3.5 text-left text-[13px]">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-rose-500">
                      {t.driverRejectedReasonLabel}
                    </div>
                    <div className="mt-1 font-semibold text-rose-700">
                      {driver.rejectionReason}
                    </div>
                  </div>
                )}

                <div className="mt-4 rounded-2xl bg-[#F4F4F5] p-3.5 text-left text-[13px]">
                  <div className="font-bold text-[#141414]">{driver.name}</div>
                  <div className="text-gray-500">{driver.phone}</div>
                  <div className="mt-1.5 inline-flex items-center gap-1.5 rounded-lg bg-white px-2.5 py-1 text-[12px] font-bold text-[#141414] ring-1 ring-gray-200">
                    <CarFront className="h-3.5 w-3.5 text-[#60B45A]" />
                    <span>
                      {driver.carModel}
                      {driver.carColor ? ` · ${driver.carColor}` : ''} · {driver.carNumber}
                    </span>
                  </div>
                </div>

                <div className="mt-5 flex gap-2">
                  <button
                    type="button"
                    onClick={() => setIsResubmitting(true)}
                    className="flex h-12 flex-1 items-center justify-center gap-2 rounded-2xl bg-[#60B45A] text-[14px] font-bold text-white transition hover:bg-[#367532]"
                  >
                    <Send className="h-4 w-4" />
                    <span>{t.driverResubmitBtn}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="h-12 rounded-2xl border border-[#E4E4E7] bg-white px-4 text-[14px] font-bold text-[#141414] hover:bg-[#F4F4F5]"
                  >
                    {t.driverLogout}
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleResubmitSubmit} className="space-y-3">
                <h2 className="text-[18px] font-extrabold text-[#141414]">
                  {t.driverResubmitTitle}
                </h2>
                <input
                  type="text"
                  value={resubmitName}
                  onChange={(e) => setResubmitName(e.target.value)}
                  placeholder={t.driverFullNamePlaceholder}
                  className="w-full rounded-2xl border border-[#E4E4E7] bg-[#F4F4F5] px-3.5 py-2.5 text-[14px] font-semibold focus:border-[#60B45A] focus:bg-white focus:outline-none"
                />
                <input
                  type="text"
                  value={resubmitCarModel}
                  onChange={(e) => setResubmitCarModel(e.target.value)}
                  placeholder={t.driverCarModelPlaceholder}
                  className="w-full rounded-2xl border border-[#E4E4E7] bg-[#F4F4F5] px-3.5 py-2.5 text-[14px] font-semibold focus:border-[#60B45A] focus:bg-white focus:outline-none"
                />
                <div className="grid grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    value={resubmitCarColor}
                    onChange={(e) => setResubmitCarColor(e.target.value)}
                    placeholder={t.driverCarColorPlaceholder}
                    className="w-full rounded-2xl border border-[#E4E4E7] bg-[#F4F4F5] px-3.5 py-2.5 text-[14px] font-semibold focus:border-[#60B45A] focus:bg-white focus:outline-none"
                  />
                  <input
                    type="text"
                    value={resubmitCarNumber}
                    onChange={(e) => setResubmitCarNumber(e.target.value.toUpperCase())}
                    placeholder={t.driverPlatePlaceholder}
                    className="w-full rounded-2xl border border-[#E4E4E7] bg-[#F4F4F5] px-3.5 py-2.5 text-[14px] font-semibold uppercase placeholder:normal-case focus:border-[#60B45A] focus:bg-white focus:outline-none"
                  />
                </div>
                {resubmitError && (
                  <p className="rounded-xl bg-rose-50 px-3 py-2 text-[12px] font-semibold text-rose-600">
                    {resubmitError}
                  </p>
                )}
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setIsResubmitting(false)}
                    className="h-12 flex-1 rounded-2xl border border-[#E4E4E7] bg-white text-[14px] font-bold text-[#141414]"
                  >
                    {t.cancelPinMode}
                  </button>
                  <button
                    type="submit"
                    disabled={resubmitBusy}
                    className="flex h-12 flex-[2] items-center justify-center gap-2 rounded-2xl bg-[#60B45A] text-[14px] font-bold text-white hover:bg-[#367532] disabled:opacity-60"
                  >
                    {resubmitBusy && <Loader2 className="h-4 w-4 animate-spin" />}
                    <span>{t.driverResubmitBtn}</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        ) : !isDriverApproved ? (
          /* ---------------- PENDING REVIEW VIEW ---------------- */
          <div className="mx-auto mt-4 w-full max-w-md rounded-3xl bg-white p-6 text-center shadow-[0_12px_36px_rgba(0,0,0,0.08)] ring-1 ring-black/5">
            <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#EEF7ED] text-[#367532]">
              <Clock className="h-8 w-8" />
            </span>
            <h1 className="mt-4 text-[20px] font-extrabold text-[#141414]">
              {t.driverPendingReviewTitle}
            </h1>
            <p className="mt-2 text-[13px] font-medium leading-relaxed text-gray-500">
              {t.driverPendingReviewDesc}
            </p>

            <div className="mt-5 rounded-2xl bg-[#F4F4F5] p-3.5 text-left text-[13px]">
              <div className="font-bold text-[#141414]">{driver.name}</div>
              <div className="text-gray-500">{driver.phone}</div>
              <div className="mt-1.5 inline-flex items-center gap-1.5 rounded-lg bg-[#EEF7ED] px-2.5 py-1 text-[12px] font-bold text-[#367532]">
                <CarFront className="h-3.5 w-3.5" />
                <span>
                  {driver.carModel}
                  {driver.carColor ? ` · ${driver.carColor}` : ''} · {driver.carNumber}
                </span>
              </div>
            </div>

            <div className="mt-5 flex gap-2">
              <button
                type="button"
                onClick={handleRefreshApproval}
                disabled={isCheckingStatus}
                className="flex h-12 flex-1 items-center justify-center gap-2 rounded-2xl bg-[#60B45A] text-[14px] font-bold text-white transition hover:bg-[#367532] disabled:opacity-60"
              >
                <RefreshCw className={`h-4 w-4 ${isCheckingStatus ? 'animate-spin' : ''}`} />
                <span>{t.driverCheckStatus}</span>
              </button>
              <button
                type="button"
                onClick={handleLogout}
                className="h-12 rounded-2xl border border-[#E4E4E7] bg-white px-4 text-[14px] font-bold text-[#141414] hover:bg-[#F4F4F5]"
              >
                {t.driverLogout}
              </button>
            </div>
          </div>
        ) : (
          /* ---------------- APPROVED DRIVER DASHBOARD (NO ADS) ---------------- */
          <div className="space-y-4">
            {pushPerm === 'default' && (
              <button
                id="btn-driver-enable-push"
                type="button"
                onClick={async () => {
                  const res = await enablePushNotifications({
                    role: 'driver',
                    lang,
                    driverId: driver.id,
                  });
                  setPushPerm(getNotificationPermission());
                  if (res === 'granted') {
                    showNotice(
                      lang === 'kk'
                        ? 'Фондық хабарландырулар қосылды!'
                        : 'Фоновые уведомления о заказах включены!'
                    );
                  }
                }}
                className="flex w-full items-center justify-between gap-3 rounded-2xl border border-[#C9E3C6] bg-[#EEF7ED] px-4 py-3 text-left transition hover:bg-[#E2F2E0] active:scale-[0.99]"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-[#60B45A] shadow-sm">
                    <Bell className="h-4 w-4" strokeWidth={2.3} />
                  </span>
                  <div className="min-w-0">
                    <div className="text-[13px] font-extrabold text-[#141414]">
                      {lang === 'kk'
                        ? 'Фондық хабарландыруды қосу'
                        : 'Включить уведомления о заказах'}
                    </div>
                    <div className="text-[11px] font-medium text-[#52525B]">
                      {lang === 'kk'
                        ? 'Қолданба жабық кезде де тапсырысты естисіз'
                        : 'Вы услышите новый заказ даже при свёрнутом экране'}
                    </div>
                  </div>
                </div>
                <span className="shrink-0 rounded-xl bg-[#60B45A] px-3 py-1.5 text-[11px] font-extrabold text-white">
                  {lang === 'kk' ? 'Қосу' : 'Вкл'}
                </span>
              </button>
            )}

            <div className="rounded-3xl bg-white p-4 shadow-[0_6px_24px_rgba(0,0,0,0.06)] ring-1 ring-black/5">
              <div className="mb-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="truncate text-[16px] font-extrabold text-[#141414]">
                    {driver.name}
                  </div>
                  <div className="truncate text-[12px] font-semibold text-gray-500">
                    {driver.carModel}
                    {driver.carColor ? ` · ${driver.carColor}` : ''} ·{' '}
                    <span className="text-[#141414]">{driver.carNumber}</span>
                  </div>
                </div>
                <span className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-[#EEF7ED] px-2.5 py-1 text-[11px] font-bold text-[#367532]">
                  <Volume2 className="h-3.5 w-3.5" />
                  LIVE
                </span>
              </div>

              <button
                id="btn-driver-online-toggle"
                type="button"
                onClick={handleToggleOnline}
                disabled={isTogglingOnline}
                className={`flex h-14 w-full items-center justify-center gap-2.5 rounded-2xl text-[16px] font-extrabold transition active:scale-[0.98] ${
                  driver.isOnline
                    ? 'brand-btn hover:bg-[#367532]'
                    : 'bg-[#F4F4F5] text-[#141414] hover:bg-[#E4E4E7]'
                }`}
              >
                <Power className="h-5 w-5" strokeWidth={2.5} />
                <span>{driver.isOnline ? t.driverOnline : t.driverOffline}</span>
              </button>
            </div>

            {activeOrder ? (
              <div className="space-y-3 rounded-3xl bg-white p-4 shadow-[0_10px_30px_rgba(0,0,0,0.08)] ring-1 ring-[#60B45A]/25">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 rounded-xl bg-[#EEF7ED] px-2.5 py-1 text-[12px] font-bold text-[#367532]">
                    <span
                      className={`h-2 w-2 rounded-full ${
                        gpsActive ? 'animate-pulse bg-[#60B45A]' : 'bg-gray-400'
                      }`}
                    />
                    {gpsActive ? t.driverGpsSending : `${t.orderNumber} #${activeOrder.id.slice(-4).toUpperCase()}`}
                  </span>
                  <span className="text-[18px] font-extrabold text-[#367532]">
                    {formatPrice(activeOrder.price)}
                  </span>
                </div>

                {gpsError && (
                  <p className="rounded-xl bg-rose-50 px-3 py-2 text-[12px] font-semibold text-rose-600">
                    {gpsError}
                  </p>
                )}

                <div className="flex items-center justify-between rounded-2xl bg-[#F4F4F5] px-3.5 py-2.5">
                  <div>
                    <div className="text-[14px] font-bold text-[#141414]">
                      {activeOrder.passengerName}
                    </div>
                    <div className="text-[12px] font-medium text-gray-500">
                      {activeOrder.passengerPhone}
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-xl bg-white px-2.5 py-1 text-[12px] font-bold text-[#141414] ring-1 ring-gray-200">
                    <Users className="h-3.5 w-3.5 text-[#60B45A]" />
                    {formatRideFormat(activeOrder.rideFormat, lang)}
                  </span>
                </div>

                <div className="space-y-2 rounded-2xl border border-[#F4F4F5] p-3">
                  <div className="flex items-start gap-2.5">
                    <span className="mt-1 h-3 w-3 shrink-0 rounded-full bg-[#60B45A]" />
                    <div className="min-w-0">
                      <div className="text-[14px] font-bold text-[#141414]">
                        {activeOrder.fromName}
                      </div>
                      {activeOrder.fromLandmark && (
                        <div className="flex items-center gap-1 text-[12px] text-gray-500">
                          <MapPin className="h-3 w-3 text-[#60B45A]" />
                          <span>{activeOrder.fromLandmark}</span>
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="ml-1.5 h-3 border-l-2 border-dashed border-[#E4E4E7]" />
                  <div className="flex items-start gap-2.5">
                    <span className="mt-1 h-3 w-3 shrink-0 rounded-[3px] bg-[#141414]" />
                    <div className="text-[14px] font-bold text-[#141414]">
                      {activeOrder.toName}
                    </div>
                  </div>
                </div>

                {/* In-app free OpenStreetMap + OSRM route map (no external navigators) */}
                <DriverRouteMap
                  lang={lang}
                  fromCoords={activeOrder.fromCoords}
                  toCoords={activeOrder.toCoords}
                  driverCoords={driverCoords}
                  orderStatus={activeOrder.status}
                />

                {/* Chat button with unread badge */}
                <button
                  id="btn-driver-open-chat"
                  type="button"
                  onClick={handleOpenChat}
                  className="relative flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[#EEF7ED] text-[14px] font-extrabold text-[#367532] ring-1 ring-[#60B45A]/25 transition hover:bg-[#E2F2E0] active:scale-[0.98]"
                >
                  <MessageSquareText className="h-4.5 w-4.5" />
                  <span>{t.chatBtn}</span>
                  {unreadChatCount > 0 && (
                    <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#60B45A] px-1.5 text-[11px] font-extrabold text-white">
                      {unreadChatCount}
                    </span>
                  )}
                </button>

                {/* Quick actions: Call & WhatsApp */}
                <div className="grid grid-cols-2 gap-2">
                  <a
                    href={buildTelLink(activeOrder.passengerPhone)}
                    className="flex h-11 items-center justify-center gap-1.5 rounded-2xl bg-[#F4F4F5] text-[13px] font-bold text-[#141414] transition hover:bg-[#EEF7ED] hover:text-[#367532]"
                  >
                    <Phone className="h-4 w-4 text-[#60B45A]" />
                    <span>{t.callBtn}</span>
                  </a>
                  <a
                    href={buildWhatsAppLink(activeOrder.passengerPhone)}
                    target="_blank"
                    rel="noreferrer"
                    className="flex h-11 items-center justify-center gap-1.5 rounded-2xl bg-[#EEF7ED] text-[13px] font-bold text-[#367532] transition hover:bg-[#E2F2E0]"
                  >
                    <MessageCircle className="h-4 w-4" />
                    <span>{t.whatsappBtn}</span>
                  </a>
                </div>

                <button
                  id="btn-driver-next-status"
                  type="button"
                  onClick={handleAdvanceStatus}
                  disabled={updatingStatus}
                  className="flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-[#60B45A] text-[16px] font-extrabold text-white shadow-[0_8px_22px_rgba(96,180,90,0.34)] transition hover:bg-[#367532] active:scale-[0.98] disabled:opacity-60"
                >
                  {updatingStatus ? (
                    <Loader2 className="h-5 w-5 animate-spin" />
                  ) : activeOrder.status === 'accepted' ? (
                    <MapPin className="h-5 w-5" />
                  ) : activeOrder.status === 'arrived' ? (
                    <CarFront className="h-5 w-5" />
                  ) : (
                    <Flag className="h-5 w-5" />
                  )}
                  <span>
                    {activeOrder.status === 'accepted'
                      ? t.driverStatusBtnArrived
                      : activeOrder.status === 'arrived'
                        ? t.driverStatusBtnStart
                        : t.driverStatusBtnFinish}
                  </span>
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center justify-between px-1">
                  <h2 className="text-[14px] font-extrabold text-[#141414]">
                    {t.driverFeedTitle}
                  </h2>
                  {driver.isOnline && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#367532]">
                      <Radio className="h-3.5 w-3.5 animate-pulse" />
                      {searchingOrders.length}
                    </span>
                  )}
                </div>

                {!driver.isOnline ? (
                  <div className="rounded-3xl bg-white p-8 text-center shadow-sm ring-1 ring-black/5">
                    <Power className="mx-auto h-9 w-9 text-gray-300" />
                    <p className="mt-3 text-[13px] font-semibold text-gray-500">
                      {t.driverFeedOfflineHint}
                    </p>
                  </div>
                ) : searchingOrders.length === 0 ? (
                  <div className="rounded-3xl bg-white p-8 text-center shadow-sm ring-1 ring-black/5">
                    <CheckCircle2 className="mx-auto h-9 w-9 text-[#60B45A]/50" />
                    <p className="mt-3 text-[13px] font-semibold text-gray-500">
                      {t.driverFeedEmpty}
                    </p>
                  </div>
                ) : (
                  searchingOrders.map((order) => (
                    <div
                      key={order.id}
                      className="space-y-3 rounded-3xl bg-white p-4 shadow-[0_6px_22px_rgba(0,0,0,0.07)] ring-1 ring-black/5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 rounded-xl bg-[#EEF7ED] px-2.5 py-1 text-[12px] font-bold text-[#367532]">
                          <Users className="h-3.5 w-3.5" />
                          {formatRideFormat(order.rideFormat, lang)}
                        </span>
                        <span className="text-[20px] font-extrabold text-[#141414]">
                          {formatPrice(order.price)}
                        </span>
                      </div>

                      <div className="space-y-1.5 text-[14px] font-bold text-[#141414]">
                        <div className="flex items-start gap-2">
                          <span className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full bg-[#60B45A]" />
                          <div className="min-w-0">
                            <div>{order.fromName}</div>
                            {order.fromLandmark && (
                              <div className="text-[12px] font-medium text-gray-500">
                                {order.fromLandmark}
                              </div>
                            )}
                          </div>
                        </div>
                        <div className="flex items-start gap-2">
                          <span className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-[2px] bg-[#141414]" />
                          <div>{order.toName}</div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleAcceptOrder(order)}
                        disabled={acceptingId === order.id}
                        className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[#60B45A] text-[15px] font-extrabold text-white shadow-[0_6px_16px_rgba(96,180,90,0.28)] transition hover:bg-[#367532] active:scale-[0.98] disabled:opacity-60"
                      >
                        {acceptingId === order.id && (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        )}
                        <span>{t.driverAcceptBtn}</span>
                      </button>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        )}
      </main>

      {/* Driver side Realtime Chat drawer */}
      {activeOrder && (
        <OrderChatSheet
          isOpen={chatOpen}
          lang={lang}
          role="driver"
          orderId={activeOrder.id}
          orderStatus={activeOrder.status}
          peerName={activeOrder.passengerName}
          messages={chatMessages}
          onClose={() => setChatOpen(false)}
          onSend={handleSendChatMessage}
        />
      )}
    </div>
  );
}
