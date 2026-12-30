import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  CarFront,
  Check,
  CheckCircle2,
  ClipboardList,
  Coins,
  ImagePlus,
  Loader2,
  LogOut,
  MapPin,
  Megaphone,
  MessageCircle,
  MousePointerClick,
  Pencil,
  Phone,
  Pin,
  PinOff,
  Power,
  RefreshCw,
  Search,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { InstagramIcon } from './InstagramIcon';
import {
  formatOrderStatus,
  formatPrice,
  formatRideFormat,
  TRANSLATIONS,
} from '../i18n/translations';
import {
  adminCreateAdDb,
  adminDeleteAdDb,
  adminDeletePlaceDb,
  adminListAdsDb,
  adminListDriversDb,
  adminListOrdersDb,
  adminLogoutDb,
  adminModerateDriverDb,
  adminUpdateAdDb,
  adminUpdatePlaceDb,
  adminUpdateSettingsDb,
  fetchAppSettings,
  fetchPlacesFromDb,
  uploadAdBannerImage,
} from '../services/supabaseApi';
import { isSupabaseConfigured } from '../services/supabaseClient';
import { clearAdminSession } from '../services/storage';
import type {
  AdBannerItem,
  AdminSession,
  AppSettings,
  DriverApprovalStatus,
  DriverProfile,
  Language,
  Place,
  PlaceArea,
  TripOrder,
} from '../types/taxi';

type AdminTab = 'drivers' | 'tariffs' | 'places' | 'orders' | 'ads';
type OrderFilter = 'all' | 'searching' | 'active' | 'completed' | 'cancelled';

interface AdminScreenProps {
  lang: Language;
  session: AdminSession;
  currentSettings: AppSettings;
  onLanguageChange: (lang: Language) => void;
  onSettingsUpdated: (settings: AppSettings) => void;
  onPlacesUpdated: (places: Place[]) => void;
  onAdsUpdated: () => void;
  onLogout: () => void;
  onBackToPassenger: () => void;
}

export function AdminScreen({
  lang,
  session,
  currentSettings,
  onLanguageChange,
  onSettingsUpdated,
  onPlacesUpdated,
  onAdsUpdated,
  onLogout,
  onBackToPassenger,
}: AdminScreenProps) {
  const t = TRANSLATIONS[lang];
  const [tab, setTab] = useState<AdminTab>('drivers');
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // Drivers tab state (3 sub-tabs: pending / approved / rejected)
  const [drivers, setDrivers] = useState<DriverProfile[]>([]);
  const [driverSubTab, setDriverSubTab] = useState<DriverApprovalStatus>('pending');
  const [driverQuery, setDriverQuery] = useState('');
  const [actingDriverId, setActingDriverId] = useState<string | null>(null);
  const [rejectTarget, setRejectTarget] = useState<DriverProfile | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  // Tariffs tab state
  const [pricePerSeat, setPricePerSeat] = useState(String(currentSettings.pricePerSeat));
  const [priceFullCar, setPriceFullCar] = useState(String(currentSettings.priceFullCar));
  const [priceLocal, setPriceLocal] = useState(String(currentSettings.priceLocal));
  const [savingTariffs, setSavingTariffs] = useState(false);

  // Places tab state
  const [places, setPlaces] = useState<Place[]>([]);
  const [placeQuery, setPlaceQuery] = useState('');
  const [editingPlaceId, setEditingPlaceId] = useState<string | null>(null);
  const [editPlaceTitle, setEditPlaceTitle] = useState('');
  const [editPlaceArea, setEditPlaceArea] = useState<PlaceArea>('shornak');

  // Orders tab state
  const [orders, setOrders] = useState<TripOrder[]>([]);
  const [orderFilter, setOrderFilter] = useState<OrderFilter>('all');

  // Ads tab state
  const [ads, setAds] = useState<AdBannerItem[]>([]);
  const [editingAd, setEditingAd] = useState<AdBannerItem | null>(null);
  const [adTitle, setAdTitle] = useState('');
  const [adImageUrl, setAdImageUrl] = useState('');
  const [adWhatsapp, setAdWhatsapp] = useState('');
  const [adCall, setAdCall] = useState('');
  const [adInstagram, setAdInstagram] = useState('');
  const [adSortOrder, setAdSortOrder] = useState('0');
  const [adIsActive, setAdIsActive] = useState(true);
  const [uploadingAdPhoto, setUploadingAdPhoto] = useState(false);
  const [savingAd, setSavingAd] = useState(false);
  const [adFormError, setAdFormError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const showNotice = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2600);
  }, []);

  const handleUnauthorized = useCallback(() => {
    clearAdminSession();
    showNotice(t.adminSessionExpired);
    onLogout();
  }, [onLogout, showNotice, t.adminSessionExpired]);

  const loadDrivers = useCallback(async () => {
    if (!isSupabaseConfigured) return;
    try {
      const list = await adminListDriversDb(session.token);
      setDrivers(list);
    } catch (err) {
      if (err instanceof Error && err.message.includes('UNAUTHORIZED_ADMIN')) {
        handleUnauthorized();
      }
    }
  }, [session.token, handleUnauthorized]);

  const loadPlaces = useCallback(async () => {
    if (!isSupabaseConfigured) return;
    const list = await fetchPlacesFromDb();
    if (list) {
      setPlaces(list);
      onPlacesUpdated(list);
    }
  }, [onPlacesUpdated]);

  const loadOrders = useCallback(async () => {
    if (!isSupabaseConfigured) return;
    try {
      const list = await adminListOrdersDb(session.token);
      setOrders(list);
    } catch (err) {
      if (err instanceof Error && err.message.includes('UNAUTHORIZED_ADMIN')) {
        handleUnauthorized();
      }
    }
  }, [session.token, handleUnauthorized]);

  const loadTariffs = useCallback(async () => {
    if (!isSupabaseConfigured) return;
    const fresh = await fetchAppSettings();
    setPricePerSeat(String(fresh.pricePerSeat));
    setPriceFullCar(String(fresh.priceFullCar));
    setPriceLocal(String(fresh.priceLocal));
    onSettingsUpdated(fresh);
  }, [onSettingsUpdated]);

  const loadAds = useCallback(async () => {
    if (!isSupabaseConfigured) return;
    try {
      const list = await adminListAdsDb(session.token);
      setAds(list);
    } catch (err) {
      if (err instanceof Error && err.message.includes('UNAUTHORIZED_ADMIN')) {
        handleUnauthorized();
      }
    }
  }, [session.token, handleUnauthorized]);

  const refreshActiveTab = useCallback(async () => {
    setBusy(true);
    try {
      if (tab === 'drivers') await loadDrivers();
      else if (tab === 'tariffs') await loadTariffs();
      else if (tab === 'places') await loadPlaces();
      else if (tab === 'orders') await loadOrders();
      else if (tab === 'ads') await loadAds();
    } finally {
      setBusy(false);
    }
  }, [tab, loadDrivers, loadTariffs, loadPlaces, loadOrders, loadAds]);

  useEffect(() => {
    void refreshActiveTab();
  }, [refreshActiveTab]);

  // ---------- Driver Moderation ----------
  const handleModerateDriver = async (
    driverId: string,
    status: DriverApprovalStatus,
    reason?: string
  ) => {
    setActingDriverId(driverId);
    try {
      await adminModerateDriverDb(session.token, driverId, status, reason);
      setDrivers((prev) =>
        prev.map((d) =>
          d.id === driverId
            ? {
                ...d,
                approvalStatus: status,
                isApproved: status === 'approved',
                rejectionReason: status === 'rejected' ? reason?.trim() || null : null,
                isOnline: status === 'approved' ? d.isOnline : false,
              }
            : d
        )
      );
      setRejectTarget(null);
      setRejectReason('');
    } catch (err) {
      if (err instanceof Error && err.message.includes('UNAUTHORIZED_ADMIN')) {
        handleUnauthorized();
      }
    } finally {
      setActingDriverId(null);
    }
  };

  // ---------- Tariffs ----------
  const handleSaveTariffs = async (e: React.FormEvent) => {
    e.preventDefault();
    const next: AppSettings = {
      pricePerSeat: Math.max(100, Number(pricePerSeat) || 500),
      priceFullCar: Math.max(100, Number(priceFullCar) || 2000),
      priceLocal: Math.max(100, Number(priceLocal) || 300),
    };
    setSavingTariffs(true);
    try {
      await adminUpdateSettingsDb(session.token, next);
      onSettingsUpdated(next);
      showNotice(t.adminTariffsSaved);
    } catch (err) {
      if (err instanceof Error && err.message.includes('UNAUTHORIZED_ADMIN')) {
        handleUnauthorized();
      }
    } finally {
      setSavingTariffs(false);
    }
  };

  // ---------- Places ----------
  const handleTogglePin = async (place: Place) => {
    const nextPinned = !place.isPinned;
    try {
      const updated = await adminUpdatePlaceDb(
        session.token,
        place.id,
        place.nameKk,
        place.area,
        nextPinned
      );
      if (updated) {
        const nextList = places
          .map((p) => (p.id === updated.id ? updated : p))
          .sort((a, b) => {
            const pd = Number(Boolean(b.isPinned)) - Number(Boolean(a.isPinned));
            return pd !== 0 ? pd : (b.usageCount ?? 1) - (a.usageCount ?? 1);
          });
        setPlaces(nextList);
        onPlacesUpdated(nextList);
      }
    } catch (err) {
      if (err instanceof Error && err.message.includes('UNAUTHORIZED_ADMIN')) {
        handleUnauthorized();
      }
    }
  };

  const handleSavePlaceEdit = async (place: Place) => {
    if (editPlaceTitle.trim().length < 2) return;
    try {
      const updated = await adminUpdatePlaceDb(
        session.token,
        place.id,
        editPlaceTitle.trim(),
        editPlaceArea,
        Boolean(place.isPinned)
      );
      if (updated) {
        const nextList = places.map((p) => (p.id === updated.id ? updated : p));
        setPlaces(nextList);
        onPlacesUpdated(nextList);
      }
      setEditingPlaceId(null);
    } catch (err) {
      if (err instanceof Error && err.message.includes('UNAUTHORIZED_ADMIN')) {
        handleUnauthorized();
      }
    }
  };

  const handleDeletePlace = async (place: Place) => {
    if (!window.confirm(`${t.adminConfirmDelete}\n${place.nameKk}`)) return;
    try {
      await adminDeletePlaceDb(session.token, place.id);
      const nextList = places.filter((p) => p.id !== place.id);
      setPlaces(nextList);
      onPlacesUpdated(nextList);
    } catch (err) {
      if (err instanceof Error && err.message.includes('UNAUTHORIZED_ADMIN')) {
        handleUnauthorized();
      }
    }
  };

  // ---------- Ads CRUD ----------
  const resetAdForm = () => {
    setEditingAd(null);
    setAdTitle('');
    setAdImageUrl('');
    setAdWhatsapp('');
    setAdCall('');
    setAdInstagram('');
    setAdSortOrder('0');
    setAdIsActive(true);
    setAdFormError(null);
  };

  const startEditAd = (ad: AdBannerItem) => {
    setEditingAd(ad);
    setAdTitle(ad.title);
    setAdImageUrl(ad.imageUrl);
    setAdWhatsapp(ad.whatsappPhone ?? '');
    setAdCall(ad.callPhone ?? '');
    setAdInstagram(ad.instagramUrl ?? '');
    setAdSortOrder(String(ad.sortOrder));
    setAdIsActive(ad.isActive);
    setAdFormError(null);
  };

  const handleAdPhotoPicked = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    setAdFormError(null);
    setUploadingAdPhoto(true);
    try {
      const publicUrl = await uploadAdBannerImage(file);
      setAdImageUrl(publicUrl);
    } catch {
      setAdFormError(t.adminAdPhotoRequired);
    } finally {
      setUploadingAdPhoto(false);
    }
  };

  const handleSaveAd = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdFormError(null);
    if (!adTitle.trim()) {
      setAdFormError(t.driverFieldRequired);
      return;
    }
    if (!adImageUrl.trim()) {
      setAdFormError(t.adminAdPhotoRequired);
      return;
    }

    setSavingAd(true);
    try {
      const payload = {
        title: adTitle.trim(),
        imageUrl: adImageUrl.trim(),
        whatsappPhone: adWhatsapp.trim(),
        callPhone: adCall.trim(),
        instagramUrl: adInstagram.trim(),
        isActive: adIsActive,
        sortOrder: Number(adSortOrder) || 0,
      };

      if (editingAd) {
        const updated = await adminUpdateAdDb(session.token, editingAd.id, payload);
        setAds((prev) =>
          prev
            .map((a) => (a.id === updated.id ? updated : a))
            .sort((a, b) => a.sortOrder - b.sortOrder)
        );
      } else {
        const created = await adminCreateAdDb(session.token, payload);
        setAds((prev) =>
          [created, ...prev].sort((a, b) => a.sortOrder - b.sortOrder)
        );
      }
      resetAdForm();
      onAdsUpdated();
      showNotice(t.adminAdSavedToast);
    } catch (err) {
      if (err instanceof Error && err.message.includes('UNAUTHORIZED_ADMIN')) {
        handleUnauthorized();
      } else {
        setAdFormError(t.driverFieldRequired);
      }
    } finally {
      setSavingAd(false);
    }
  };

  const handleToggleAdActive = async (ad: AdBannerItem) => {
    try {
      const updated = await adminUpdateAdDb(session.token, ad.id, {
        title: ad.title,
        imageUrl: ad.imageUrl,
        whatsappPhone: ad.whatsappPhone ?? '',
        callPhone: ad.callPhone ?? '',
        instagramUrl: ad.instagramUrl ?? '',
        isActive: !ad.isActive,
        sortOrder: ad.sortOrder,
      });
      setAds((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
      onAdsUpdated();
    } catch (err) {
      if (err instanceof Error && err.message.includes('UNAUTHORIZED_ADMIN')) {
        handleUnauthorized();
      }
    }
  };

  const handleDeleteAd = async (ad: AdBannerItem) => {
    if (!window.confirm(`${t.adminAdConfirmDelete}\n${ad.title}`)) return;
    try {
      await adminDeleteAdDb(session.token, ad.id);
      setAds((prev) => prev.filter((a) => a.id !== ad.id));
      if (editingAd?.id === ad.id) resetAdForm();
      onAdsUpdated();
    } catch (err) {
      if (err instanceof Error && err.message.includes('UNAUTHORIZED_ADMIN')) {
        handleUnauthorized();
      }
    }
  };

  const handleLogout = async () => {
    await adminLogoutDb(session.token);
    clearAdminSession();
    onLogout();
  };

  // ---------- Computed counts & filters ----------
  const pendingCount = useMemo(
    () => drivers.filter((d) => d.approvalStatus === 'pending').length,
    [drivers]
  );

  const filteredDrivers = useMemo(() => {
    const raw = driverQuery.trim().toLowerCase();
    const digits = raw.replace(/\D/g, '');
    return drivers.filter((d) => {
      if (d.approvalStatus !== driverSubTab) return false;
      if (!raw) return true;
      return (
        (digits && d.phone.replace(/\D/g, '').includes(digits)) ||
        d.phone.toLowerCase().includes(raw) ||
        d.name.toLowerCase().includes(raw) ||
        d.carNumber.toLowerCase().includes(raw)
      );
    });
  }, [drivers, driverSubTab, driverQuery]);

  const filteredPlaces = useMemo(() => {
    const raw = placeQuery.trim().toLowerCase();
    if (!raw) return places;
    return places.filter(
      (p) =>
        p.nameKk.toLowerCase().includes(raw) ||
        p.nameRu.toLowerCase().includes(raw)
    );
  }, [places, placeQuery]);

  const filteredOrders = useMemo(() => {
    return orders.filter((o) => {
      if (orderFilter === 'all') return true;
      if (orderFilter === 'searching') return o.status === 'searching';
      if (orderFilter === 'active') {
        return (
          o.status === 'accepted' ||
          o.status === 'arrived' ||
          o.status === 'in_progress'
        );
      }
      if (orderFilter === 'completed') return o.status === 'completed';
      if (orderFilter === 'cancelled') return o.status === 'cancelled';
      return true;
    });
  }, [orders, orderFilter]);

  const todayStats = useMemo(() => {
    const now = new Date();
    const todayKey = `${now.getFullYear()}-${now.getMonth()}-${now.getDate()}`;
    let count = 0;
    let sum = 0;
    for (const o of orders) {
      const d = new Date(o.createdAt);
      const key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
      if (key === todayKey && o.status !== 'cancelled') {
        count += 1;
        sum += o.price;
      }
    }
    return { count, sum };
  }, [orders]);

  const formatTime = (iso: string) => {
    try {
      return new Date(iso).toLocaleString(lang === 'kk' ? 'kk-KZ' : 'ru-RU', {
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return '';
    }
  };

  const tabs: Array<{ id: AdminTab; label: string; icon: typeof Users }> = [
    { id: 'drivers', label: t.adminTabDrivers, icon: Users },
    { id: 'ads', label: t.adminTabAds, icon: Megaphone },
    { id: 'tariffs', label: t.adminTabTariffs, icon: Coins },
    { id: 'places', label: t.adminTabPlaces, icon: MapPin },
    { id: 'orders', label: t.adminTabOrders, icon: ClipboardList },
  ];

  return (
    <div className="fixed inset-0 z-[780] flex flex-col bg-[#F6F9F6] text-[#0F1B24]">
      {/* Header */}
      <header className="border-b border-[#E2E8E2]/80 bg-white pt-safe">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-2 px-3 pb-3 sm:px-4">
          <button
            type="button"
            onClick={onBackToPassenger}
            aria-label={t.driverBackToPassenger}
            className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F0F4F0] text-[#0F1B24] transition hover:bg-[#E2E8E2]"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>

          <div className="flex min-w-0 items-center gap-2">
            <img
              src="/logo.png"
              alt={t.appName}
              className="h-9 w-9 shrink-0 rounded-full object-contain shadow-[0_2px_8px_rgba(15,27,36,0.14)]"
            />
            <div className="min-w-0 leading-tight">
              <div className="truncate text-[13px] font-extrabold text-[#0F1B24] sm:text-[14px]">
                {t.appName}
              </div>
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#367532]">
                {t.adminTitle}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <div className="flex items-center rounded-xl bg-[#F0F4F0] p-0.5">
              <button
                type="button"
                onClick={() => onLanguageChange('kk')}
                className={`rounded-lg px-2 py-1 text-[11px] font-bold ${
                  lang === 'kk' ? 'bg-[#60B45A] text-white' : 'text-gray-500'
                }`}
              >
                ҚАЗ
              </button>
              <button
                type="button"
                onClick={() => onLanguageChange('ru')}
                className={`rounded-lg px-2 py-1 text-[11px] font-bold ${
                  lang === 'ru' ? 'bg-[#60B45A] text-white' : 'text-gray-500'
                }`}
              >
                РУС
              </button>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              title={t.driverLogout}
              aria-label={t.driverLogout}
              className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#F0F4F0] text-gray-600 transition hover:bg-rose-50 hover:text-rose-600"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* 5 Tabs */}
        <div className="no-scrollbar mx-auto flex max-w-2xl gap-1 overflow-x-auto px-2 pb-2 sm:px-4">
          {tabs.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`relative flex min-w-[70px] flex-1 flex-col items-center justify-center gap-1 rounded-2xl px-1.5 py-2 text-[10px] font-bold transition ${
                  active
                    ? 'bg-[#EEF8ED] text-[#367532]'
                    : 'text-gray-500 hover:bg-[#F0F4F0] hover:text-[#0F1B24]'
                }`}
              >
                <Icon className="h-4 w-4" strokeWidth={active ? 2.4 : 2} />
                <span className="whitespace-nowrap">{item.label}</span>
                {item.id === 'drivers' && pendingCount > 0 && (
                  <span className="absolute right-1.5 top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#60B45A] px-1 text-[9px] font-extrabold text-white">
                    {pendingCount}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </header>

      {/* Body */}
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col overflow-y-auto p-4 pb-safe">
        {toast && (
          <div className="animate-fade-in mb-3 flex items-center gap-2 rounded-2xl bg-[#0F1B24] px-4 py-2.5 text-[13px] font-semibold text-white shadow-md">
            <span className="h-2 w-2 rounded-full bg-[#60B45A]" />
            <span>{toast}</span>
          </div>
        )}

        <div className="mb-3 flex items-center justify-between">
          <div className="text-[13px] font-extrabold text-[#0F1B24]">
            {tabs.find((x) => x.id === tab)?.label}
          </div>
          <button
            type="button"
            onClick={refreshActiveTab}
            disabled={busy}
            className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3 py-1.5 text-[12px] font-bold text-[#367532] shadow-sm ring-1 ring-gray-200 hover:bg-[#EEF8ED]"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${busy ? 'animate-spin' : ''}`} />
            <span>{t.adminRefresh}</span>
          </button>
        </div>

        {/* ---------------- TAB 1: DRIVERS (3 SUB-TABS) ---------------- */}
        {tab === 'drivers' && (
          <div className="space-y-3">
            {/* 3 moderation sub-tabs */}
            <div className="grid grid-cols-3 gap-1 rounded-2xl bg-[#F0F4F0] p-1">
              {(
                [
                  ['pending', t.adminDriversSubNew, pendingCount],
                  ['approved', t.adminDriversSubActive, 0],
                  ['rejected', t.adminDriversSubRejected, 0],
                ] as Array<[DriverApprovalStatus, string, number]>
              ).map(([status, label, badge]) => (
                <button
                  key={status}
                  type="button"
                  onClick={() => setDriverSubTab(status)}
                  className={`flex items-center justify-center gap-1 rounded-xl px-1.5 py-2 text-[11px] font-bold transition ${
                    driverSubTab === status
                      ? 'bg-white text-[#0F1B24] shadow-sm'
                      : 'text-gray-500'
                  }`}
                >
                  <span className="truncate">{label}</span>
                  {badge > 0 && (
                    <span className="flex h-4 min-w-[16px] shrink-0 items-center justify-center rounded-full bg-[#60B45A] px-1 text-[9px] font-extrabold text-white">
                      {badge}
                    </span>
                  )}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2 rounded-2xl border border-[#E2E8E2] bg-white px-3.5 py-2.5">
              <Search className="h-4 w-4 text-gray-400" />
              <input
                type="text"
                value={driverQuery}
                onChange={(e) => setDriverQuery(e.target.value)}
                placeholder={t.adminSearchPhone}
                className="min-w-0 flex-1 bg-transparent text-[14px] font-medium focus:outline-none"
              />
              {driverQuery && (
                <button type="button" onClick={() => setDriverQuery('')}>
                  <X className="h-4 w-4 text-gray-400" />
                </button>
              )}
            </div>

            {filteredDrivers.length === 0 ? (
              <div className="rounded-3xl bg-white p-8 text-center text-[13px] font-semibold text-gray-400 ring-1 ring-black/5">
                {t.adminNoDrivers}
              </div>
            ) : (
              filteredDrivers.map((d) => (
                <div
                  key={d.id}
                  className="space-y-3 rounded-3xl bg-white p-4 shadow-sm ring-1 ring-black/5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="truncate text-[15px] font-extrabold text-[#0F1B24]">
                        {d.name}
                      </div>
                      <div className="text-[13px] font-medium text-gray-500">
                        {d.phone}
                      </div>
                      <div className="mt-1 inline-flex items-center gap-1.5 rounded-lg bg-[#F3F6F3] px-2 py-0.5 text-[12px] font-bold text-[#0F1B24]">
                        <CarFront className="h-3.5 w-3.5 text-[#60B45A]" />
                        <span>
                          {d.carModel}
                          {d.carColor ? ` · ${d.carColor}` : ''} · {d.carNumber}
                        </span>
                      </div>
                      {d.rejectionReason && d.approvalStatus === 'rejected' && (
                        <div className="mt-2 rounded-xl bg-rose-50 px-2.5 py-1.5 text-[12px] font-semibold text-rose-600">
                          {d.rejectionReason}
                        </div>
                      )}
                    </div>

                    <span
                      className={`shrink-0 rounded-xl px-2.5 py-1 text-[11px] font-bold ${
                        d.isOnline
                          ? 'bg-[#60B45A] text-white'
                          : d.approvalStatus === 'approved'
                            ? 'bg-[#EEF8ED] text-[#367532]'
                            : d.approvalStatus === 'rejected'
                              ? 'bg-rose-50 text-rose-600'
                              : 'bg-[#F0F4F0] text-gray-600'
                      }`}
                    >
                      {d.isOnline
                        ? t.adminOnlineBadge
                        : d.approvalStatus === 'approved'
                          ? t.adminApprovedBadge
                          : d.approvalStatus === 'rejected'
                            ? t.adminRejectedBadge
                            : t.adminPendingBadge}
                    </span>
                  </div>

                  <div className="flex gap-2">
                    {d.approvalStatus !== 'approved' && (
                      <button
                        type="button"
                        disabled={actingDriverId === d.id}
                        onClick={() => handleModerateDriver(d.id, 'approved')}
                        className="flex h-11 flex-1 items-center justify-center gap-1.5 rounded-2xl bg-[#60B45A] text-[13px] font-bold text-white transition hover:bg-[#367532] disabled:opacity-60"
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        <span>{t.adminApprove}</span>
                      </button>
                    )}

                    {d.approvalStatus !== 'rejected' && (
                      <button
                        type="button"
                        disabled={actingDriverId === d.id}
                        onClick={() => {
                          setRejectTarget(d);
                          setRejectReason('');
                        }}
                        className="flex h-11 flex-1 items-center justify-center gap-1.5 rounded-2xl border border-[#E2E8E2] bg-white text-[13px] font-bold text-rose-600 transition hover:bg-rose-50 disabled:opacity-60"
                      >
                        <X className="h-4 w-4" />
                        <span>
                          {d.approvalStatus === 'approved'
                            ? t.adminBlock
                            : t.adminRejectBtn}
                        </span>
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* ---------------- TAB 2: ADS MANAGEMENT ---------------- */}
        {tab === 'ads' && (
          <div className="space-y-4">
            <form
              onSubmit={handleSaveAd}
              className="space-y-3 rounded-3xl bg-white p-4 shadow-sm ring-1 ring-black/5"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-[15px] font-extrabold text-[#0F1B24]">
                  {editingAd ? t.adminAdEditTitle : t.adminAdAddTitle}
                </h2>
                {editingAd && (
                  <button
                    type="button"
                    onClick={resetAdForm}
                    className="text-[12px] font-bold text-gray-500 hover:text-[#0F1B24]"
                  >
                    {t.cancelPinMode}
                  </button>
                )}
              </div>

              {/* Photo uploader with auto compression */}
              <div>
                <div className="mb-1 text-[12px] font-bold text-[#0F1B24]">
                  {t.adminAdPhotoLabel}
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleAdPhotoPicked}
                  className="hidden"
                />
                {adImageUrl ? (
                  <div className="relative overflow-hidden rounded-2xl border border-[#E2E8E2]">
                    <img
                      src={adImageUrl}
                      alt="preview"
                      className="h-36 w-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="absolute bottom-2 right-2 rounded-xl bg-white/95 px-3 py-1.5 text-[11px] font-bold text-[#0F1B24] shadow-md"
                    >
                      {uploadingAdPhoto ? t.adminAdPhotoUploading : t.adminAdPhotoUpload}
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={uploadingAdPhoto}
                    onClick={() => fileInputRef.current?.click()}
                    className="flex h-28 w-full flex-col items-center justify-center gap-1.5 rounded-2xl border-2 border-dashed border-[#60B45A]/40 bg-[#EEF8ED]/40 text-[12px] font-bold text-[#367532] transition hover:bg-[#EEF8ED]"
                  >
                    {uploadingAdPhoto ? (
                      <Loader2 className="h-6 w-6 animate-spin" />
                    ) : (
                      <ImagePlus className="h-6 w-6" />
                    )}
                    <span>
                      {uploadingAdPhoto ? t.adminAdPhotoUploading : t.adminAdPhotoUpload}
                    </span>
                  </button>
                )}
              </div>

              <input
                type="text"
                value={adTitle}
                onChange={(e) => setAdTitle(e.target.value)}
                placeholder={t.adminAdTitlePlaceholder}
                aria-label={t.adminAdTitleLabel}
                className="w-full rounded-2xl border border-[#E2E8E2] bg-[#F6F9F6] px-3.5 py-2.5 text-[14px] font-semibold focus:border-[#60B45A] focus:bg-white focus:outline-none"
              />

              <div className="grid grid-cols-2 gap-2">
                <div className="flex items-center gap-1.5 rounded-2xl border border-[#E2E8E2] bg-[#F6F9F6] px-3 py-2 focus-within:border-[#60B45A] focus-within:bg-white">
                  <MessageCircle className="h-4 w-4 shrink-0 text-[#60B45A]" />
                  <input
                    type="tel"
                    value={adWhatsapp}
                    onChange={(e) => setAdWhatsapp(e.target.value)}
                    placeholder="WhatsApp"
                    aria-label={t.adminAdWhatsappLabel}
                    className="min-w-0 flex-1 bg-transparent text-[13px] font-medium focus:outline-none"
                  />
                </div>
                <div className="flex items-center gap-1.5 rounded-2xl border border-[#E2E8E2] bg-[#F6F9F6] px-3 py-2 focus-within:border-[#60B45A] focus-within:bg-white">
                  <Phone className="h-4 w-4 shrink-0 text-[#60B45A]" />
                  <input
                    type="tel"
                    value={adCall}
                    onChange={(e) => setAdCall(e.target.value)}
                    placeholder={t.callBtn}
                    aria-label={t.adminAdCallLabel}
                    className="min-w-0 flex-1 bg-transparent text-[13px] font-medium focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex items-center gap-2 rounded-2xl border border-[#E2E8E2] bg-[#F6F9F6] px-3 py-2 focus-within:border-[#60B45A] focus-within:bg-white">
                <InstagramIcon className="h-4 w-4 shrink-0 text-gray-500" />
                <input
                  type="text"
                  value={adInstagram}
                  onChange={(e) => setAdInstagram(e.target.value)}
                  placeholder={t.adminAdInstagramPlaceholder}
                  aria-label={t.adminAdInstagramLabel}
                  className="min-w-0 flex-1 bg-transparent text-[13px] font-medium focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-between gap-2">
                <label className="flex items-center gap-2 text-[12px] font-bold text-[#0F1B24]">
                  <span>{t.adminAdSortLabel}:</span>
                  <input
                    type="number"
                    value={adSortOrder}
                    onChange={(e) => setAdSortOrder(e.target.value)}
                    className="w-16 rounded-xl border border-[#E2E8E2] bg-[#F6F9F6] px-2 py-1 text-center font-bold focus:border-[#60B45A] focus:outline-none"
                  />
                </label>

                <button
                  type="button"
                  onClick={() => setAdIsActive((v) => !v)}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-[12px] font-bold transition ${
                    adIsActive
                      ? 'bg-[#EEF8ED] text-[#367532]'
                      : 'bg-[#F0F4F0] text-gray-500'
                  }`}
                >
                  <Power className="h-3.5 w-3.5" />
                  <span>{adIsActive ? t.adminAdActiveLabel : t.adminAdPausedLabel}</span>
                </button>
              </div>

              {adFormError && (
                <p className="rounded-xl bg-rose-50 px-3 py-2 text-[12px] font-semibold text-rose-600">
                  {adFormError}
                </p>
              )}

              <button
                type="submit"
                disabled={savingAd || uploadingAdPhoto}
                className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[#60B45A] text-[14px] font-bold text-white shadow-[0_6px_18px_rgba(96,180,90,0.28)] transition hover:bg-[#367532] disabled:opacity-60"
              >
                {savingAd && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>{t.adminAdSaveBtn}</span>
              </button>
            </form>

            {/* All banners list */}
            {ads.length === 0 ? (
              <div className="rounded-3xl bg-white p-8 text-center text-[13px] font-semibold text-gray-400 ring-1 ring-black/5">
                {t.adminAdEmpty}
              </div>
            ) : (
              <div className="space-y-3">
                {ads.map((ad) => (
                  <div
                    key={ad.id}
                    className="overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-black/5"
                  >
                    <div className="flex gap-3 p-3">
                      <img
                        src={ad.imageUrl}
                        alt={ad.title}
                        className="h-20 w-28 shrink-0 rounded-2xl object-cover bg-[#F0F4F0]"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[14px] font-extrabold text-[#0F1B24]">
                          {ad.title}
                        </div>
                        <div className="mt-1 flex items-center gap-2 text-[12px] font-semibold">
                          <span className="inline-flex items-center gap-1 rounded-lg bg-[#EEF8ED] px-2 py-0.5 text-[#367532]">
                            <MousePointerClick className="h-3.5 w-3.5" />
                            {ad.clicksCount} {t.adminAdClicksLabel}
                          </span>
                          <span
                            className={`rounded-lg px-2 py-0.5 text-[11px] font-bold ${
                              ad.isActive
                                ? 'bg-[#60B45A] text-white'
                                : 'bg-[#F0F4F0] text-gray-500'
                            }`}
                          >
                            {ad.isActive ? t.adminAdActiveLabel : t.adminAdPausedLabel}
                          </span>
                        </div>
                        <div className="mt-2 flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleToggleAdActive(ad)}
                            className="flex h-8 items-center gap-1 rounded-xl bg-[#F0F4F0] px-2.5 text-[11px] font-bold text-[#0F1B24] hover:bg-[#EEF8ED] hover:text-[#367532]"
                          >
                            <Power className="h-3.5 w-3.5" />
                            {ad.isActive ? t.adminAdPausedLabel : t.adminAdActiveLabel}
                          </button>
                          <button
                            type="button"
                            aria-label={t.adminEdit}
                            onClick={() => startEditAd(ad)}
                            className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#F0F4F0] text-gray-600 hover:bg-[#E2E8E2]"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            aria-label={t.adminDelete}
                            onClick={() => handleDeleteAd(ad)}
                            className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#F0F4F0] text-gray-500 hover:bg-rose-50 hover:text-rose-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ---------------- TAB 3: TARIFFS ---------------- */}
        {tab === 'tariffs' && (
          <form
            onSubmit={handleSaveTariffs}
            className="space-y-3.5 rounded-3xl bg-white p-5 shadow-sm ring-1 ring-black/5"
          >
            <p className="text-[12px] font-medium text-gray-500">
              {t.adminTariffHint}
            </p>

            {[
              {
                id: 'tariff-seat',
                label: t.adminPricePerSeatLabel,
                value: pricePerSeat,
                onChange: setPricePerSeat,
              },
              {
                id: 'tariff-full',
                label: t.adminPriceFullCarLabel,
                value: priceFullCar,
                onChange: setPriceFullCar,
              },
              {
                id: 'tariff-local',
                label: t.adminPriceLocalLabel,
                value: priceLocal,
                onChange: setPriceLocal,
              },
            ].map((field) => (
              <div key={field.id}>
                <label
                  htmlFor={field.id}
                  className="mb-1 block text-[12px] font-bold text-[#0F1B24]"
                >
                  {field.label}
                </label>
                <div className="flex items-center gap-2 rounded-2xl border border-[#E2E8E2] bg-[#F6F9F6] px-3.5 py-2.5 focus-within:border-[#60B45A] focus-within:bg-white">
                  <input
                    id={field.id}
                    type="number"
                    inputMode="numeric"
                    min={100}
                    step={50}
                    value={field.value}
                    onChange={(e) =>
                      field.onChange(e.target.value.replace(/[^\d]/g, ''))
                    }
                    className="min-w-0 flex-1 bg-transparent text-[18px] font-extrabold text-[#0F1B24] focus:outline-none"
                  />
                  <span className="text-[16px] font-extrabold text-[#60B45A]">₸</span>
                </div>
              </div>
            ))}

            <button
              type="submit"
              disabled={savingTariffs}
              className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[#60B45A] text-[15px] font-bold text-white shadow-[0_6px_18px_rgba(96,180,90,0.28)] transition hover:bg-[#367532] disabled:opacity-60"
            >
              {savingTariffs && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>{t.adminSaveTariffs}</span>
            </button>
          </form>
        )}

        {/* ---------------- TAB 4: PLACES ---------------- */}
        {tab === 'places' && (
          <div className="space-y-3">
            <div className="flex items-center gap-2 rounded-2xl border border-[#E2E8E2] bg-white px-3.5 py-2.5">
              <Search className="h-4 w-4 text-gray-400" />
              <input
                type="text"
                value={placeQuery}
                onChange={(e) => setPlaceQuery(e.target.value)}
                placeholder={t.adminSearchPlaces}
                className="min-w-0 flex-1 bg-transparent text-[14px] font-medium focus:outline-none"
              />
              {placeQuery && (
                <button type="button" onClick={() => setPlaceQuery('')}>
                  <X className="h-4 w-4 text-gray-400" />
                </button>
              )}
            </div>

            {filteredPlaces.length === 0 ? (
              <div className="rounded-3xl bg-white p-8 text-center text-[13px] font-semibold text-gray-400 ring-1 ring-black/5">
                {t.adminNoPlaces}
              </div>
            ) : (
              filteredPlaces.map((place) => {
                const isEditing = editingPlaceId === place.id;
                return (
                  <div
                    key={place.id}
                    className="rounded-3xl bg-white p-3.5 shadow-sm ring-1 ring-black/5"
                  >
                    {isEditing ? (
                      <div className="space-y-2.5">
                        <input
                          type="text"
                          value={editPlaceTitle}
                          onChange={(e) => setEditPlaceTitle(e.target.value)}
                          className="w-full rounded-xl border border-[#60B45A] px-3 py-2 text-[14px] font-bold focus:outline-none"
                        />
                        <div className="flex gap-1.5">
                          {(['shornak', 'turkestan', 'other'] as PlaceArea[]).map(
                            (a) => (
                              <button
                                key={a}
                                type="button"
                                onClick={() => setEditPlaceArea(a)}
                                className={`flex-1 rounded-xl py-1.5 text-[11px] font-bold ${
                                  editPlaceArea === a
                                    ? 'bg-[#60B45A] text-white'
                                    : 'bg-[#F0F4F0] text-gray-600'
                                }`}
                              >
                                {a === 'shornak'
                                  ? t.areaShornak
                                  : a === 'turkestan'
                                    ? t.areaTurkestan
                                    : t.areaOther}
                              </button>
                            )
                          )}
                        </div>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => handleSavePlaceEdit(place)}
                            className="flex h-10 flex-1 items-center justify-center gap-1 rounded-xl bg-[#60B45A] text-[13px] font-bold text-white"
                          >
                            <Check className="h-4 w-4" />
                            {t.adminSave}
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingPlaceId(null)}
                            className="h-10 rounded-xl bg-[#F0F4F0] px-4 text-[13px] font-bold text-gray-600"
                          >
                            {t.close}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2.5">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            {place.isPinned && (
                              <Pin className="h-3.5 w-3.5 shrink-0 text-[#60B45A]" />
                            )}
                            <span className="truncate text-[14px] font-bold text-[#0F1B24]">
                              {place.nameKk}
                            </span>
                          </div>
                          <div className="mt-0.5 flex items-center gap-2 text-[11px] font-semibold text-gray-400">
                            <span>
                              {place.area === 'shornak'
                                ? t.areaShornak
                                : place.area === 'turkestan'
                                  ? t.areaTurkestan
                                  : t.areaOther}
                            </span>
                            <span>·</span>
                            <span className="text-[#367532]">
                              {t.adminUsageCount}: {place.usageCount ?? 1}
                            </span>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            title={place.isPinned ? t.adminUnpin : t.adminPinTop}
                            onClick={() => handleTogglePin(place)}
                            className={`flex h-9 w-9 items-center justify-center rounded-xl transition ${
                              place.isPinned
                                ? 'bg-[#EEF8ED] text-[#367532]'
                                : 'bg-[#F0F4F0] text-gray-500 hover:bg-[#EEF8ED] hover:text-[#367532]'
                            }`}
                          >
                            {place.isPinned ? (
                              <PinOff className="h-4 w-4" />
                            ) : (
                              <Pin className="h-4 w-4" />
                            )}
                          </button>
                          <button
                            type="button"
                            title={t.adminEdit}
                            onClick={() => {
                              setEditingPlaceId(place.id);
                              setEditPlaceTitle(place.nameKk);
                              setEditPlaceArea(place.area);
                            }}
                            className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#F0F4F0] text-gray-600 hover:bg-[#E2E8E2]"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            title={t.adminDelete}
                            onClick={() => handleDeletePlace(place)}
                            className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#F0F4F0] text-gray-500 hover:bg-rose-50 hover:text-rose-600"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* ---------------- TAB 5: ORDERS ---------------- */}
        {tab === 'orders' && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-2xl bg-white p-3.5 shadow-sm ring-1 ring-black/5">
                <div className="text-[11px] font-bold text-gray-400">
                  {t.adminTodayTrips}
                </div>
                <div className="mt-1 text-[22px] font-extrabold text-[#0F1B24]">
                  {todayStats.count}
                </div>
              </div>
              <div className="rounded-2xl bg-[#EEF8ED] p-3.5 ring-1 ring-[#60B45A]/20">
                <div className="text-[11px] font-bold text-[#367532]">
                  {t.adminTodaySum}
                </div>
                <div className="mt-1 text-[20px] font-extrabold text-[#367532]">
                  {formatPrice(todayStats.sum)}
                </div>
              </div>
            </div>

            <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5">
              {(
                [
                  ['all', t.adminFilterAll],
                  ['searching', t.adminFilterSearching],
                  ['active', t.adminFilterActive],
                  ['completed', t.adminFilterCompleted],
                  ['cancelled', t.adminFilterCancelled],
                ] as Array<[OrderFilter, string]>
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setOrderFilter(key)}
                  className={`shrink-0 rounded-full px-3 py-1.5 text-[12px] font-bold transition ${
                    orderFilter === key
                      ? 'bg-[#60B45A] text-white'
                      : 'bg-white text-gray-600 ring-1 ring-gray-200 hover:bg-[#F6F9F6]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {filteredOrders.length === 0 ? (
              <div className="rounded-3xl bg-white p-8 text-center text-[13px] font-semibold text-gray-400 ring-1 ring-black/5">
                {t.adminNoOrders}
              </div>
            ) : (
              filteredOrders.map((order) => (
                <div
                  key={order.id}
                  className="space-y-2 rounded-3xl bg-white p-4 shadow-sm ring-1 ring-black/5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-gray-400">
                      #{order.id.slice(-4).toUpperCase()} · {formatTime(order.createdAt)}
                    </span>
                    <span
                      className={`rounded-lg px-2 py-0.5 text-[10px] font-bold ${
                        order.status === 'cancelled'
                          ? 'bg-[#F0F4F0] text-gray-500'
                          : 'bg-[#EEF8ED] text-[#367532]'
                      }`}
                    >
                      {formatOrderStatus(order.status, lang)}
                    </span>
                  </div>

                  <div className="space-y-1 text-[13px] font-bold text-[#0F1B24]">
                    <div className="flex items-center gap-2">
                      <span className="h-2 w-2 shrink-0 rounded-full bg-[#60B45A]" />
                      <span className="truncate">{order.fromName}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="h-2 w-2 shrink-0 rounded-[2px] bg-[#0F1B24]" />
                      <span className="truncate">{order.toName}</span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between border-t border-[#EAEFEA] pt-2 text-[12px]">
                    <div className="min-w-0 truncate text-gray-500">
                      <strong className="text-[#0F1B24]">{order.passengerName}</strong> ·{' '}
                      {formatRideFormat(order.rideFormat, lang)}
                      {order.driver ? ` · ${order.driver.carNumber}` : ''}
                    </div>
                    <span className="shrink-0 font-extrabold text-[#367532]">
                      {formatPrice(order.price)}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </main>

      {/* Rejection reason modal */}
      {rejectTarget && (
        <div
          className="animate-fade-in fixed inset-0 z-[850] flex items-end justify-center bg-[#0F1B24]/45 p-0 sm:items-center sm:p-4"
          onClick={() => setRejectTarget(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-sheet-up w-full max-w-md space-y-3 rounded-t-[28px] bg-white p-5 pb-safe shadow-2xl sm:rounded-[28px]"
          >
            <h3 className="text-[17px] font-extrabold text-[#0F1B24]">
              {t.adminRejectReasonTitle}
            </h3>
            <p className="text-[13px] font-medium text-gray-500">
              {rejectTarget.name} · {rejectTarget.carNumber}
            </p>
            <textarea
              rows={3}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder={t.adminRejectReasonPlaceholder}
              className="w-full resize-none rounded-2xl border border-[#E2E8E2] bg-[#F6F9F6] p-3 text-[14px] font-medium focus:border-[#60B45A] focus:bg-white focus:outline-none"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                className="h-11 flex-1 rounded-2xl border border-[#E2E8E2] text-[13px] font-bold text-[#0F1B24]"
              >
                {t.cancelPinMode}
              </button>
              <button
                type="button"
                onClick={() =>
                  handleModerateDriver(rejectTarget.id, 'rejected', rejectReason)
                }
                className="h-11 flex-[2] rounded-2xl bg-rose-600 text-[13px] font-bold text-white hover:bg-rose-700"
              >
                {t.adminRejectConfirmBtn}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
