import { useState } from 'react';
import {
  ArrowLeft,
  Bell,
  CarFront,
  ChevronRight,
  Clock,
  Globe,
  History,
  MapPin,
  Pencil,
  RotateCw,
  User,
  X,
} from 'lucide-react';
import { SAURAN_SETTLEMENTS } from '../data/defaultPlaces';
import { formatPrice, formatRideFormat, TRANSLATIONS } from '../i18n/translations';
import type { Language, TripOrder, UserProfile } from '../types/taxi';

interface SideDrawerProps {
  isOpen: boolean;
  lang: Language;
  profile: UserProfile | null;
  history: TripOrder[];
  isDriverLoggedIn: boolean;
  pushPermission?: NotificationPermission | 'unsupported';
  onEnablePush?: () => void;
  onClose: () => void;
  onLanguageChange: (lang: Language) => void;
  onEditProfile: () => void;
  onBecomeDriver: () => void;
  onRepeatOrder: (order: TripOrder) => void;
}

export function SideDrawer({
  isOpen,
  lang,
  profile,
  history,
  isDriverLoggedIn,
  pushPermission = 'unsupported',
  onEnablePush,
  onClose,
  onLanguageChange,
  onEditProfile,
  onBecomeDriver,
  onRepeatOrder,
}: SideDrawerProps) {
  const t = TRANSLATIONS[lang];
  const isKk = lang === 'kk';
  const [view, setView] = useState<'main' | 'history'>('main');

  if (!isOpen) return null;

  const homeSettlement = profile?.homeSettlementId
    ? SAURAN_SETTLEMENTS.find((s) => s.id === profile.homeSettlementId)
    : null;

  const handleClose = () => {
    setView('main');
    onClose();
  };

  const formatDate = (iso: string) => {
    try {
      const d = new Date(iso);
      return d.toLocaleString(isKk ? 'kk-KZ' : 'ru-RU', {
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return '';
    }
  };

  return (
    <div
      className="animate-fade-in fixed inset-0 z-[650] flex bg-black/40 backdrop-blur-[2px]"
      onClick={handleClose}
    >
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={t.appName}
        onClick={(e) => e.stopPropagation()}
        className="animate-slide-in-left flex h-full w-[85%] max-w-[340px] flex-col bg-white shadow-[12px_0_40px_rgba(0,0,0,0.18)]"
      >
        {/* Minimalist Yandex Go drawer header */}
        <div className="flex items-center justify-between gap-3 border-b border-[#F4F4F5] px-5 pb-4 pt-safe">
          {view === 'history' ? (
            <button
              type="button"
              onClick={() => setView('main')}
              className="flex items-center gap-2 text-[16px] font-extrabold text-[#141414]"
            >
              <ArrowLeft className="h-5 w-5" />
              <span>{t.historyTitle}</span>
            </button>
          ) : (
            <div className="flex min-w-0 items-center gap-2.5">
              <img
                src="/logo.png"
                alt={t.appName}
                className="h-10 w-10 shrink-0 rounded-full object-contain"
              />
              <div className="min-w-0">
                <div className="truncate text-[14px] font-extrabold tracking-[-0.02em] text-[#141414]">
                  {t.appName}
                </div>
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={handleClose}
            aria-label={t.menuClose}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#F4F4F5] text-[#52525B] transition hover:bg-[#E4E4E7]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Drawer content */}
        {view === 'main' ? (
          <div className="flex flex-1 flex-col justify-between overflow-y-auto px-4 pb-safe pt-4">
            <div className="space-y-2">
              {/* Profile row */}
              <div className="rounded-2xl bg-[#F4F4F5] p-3.5">
                <div className="flex items-center gap-3">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white text-[#141414] shadow-sm">
                    <User className="h-5 w-5" strokeWidth={2.2} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[16px] font-extrabold text-[#141414]">
                      {profile?.name || t.profileGuest}
                    </div>
                    <div className="truncate text-[12px] font-semibold text-[#71717A]">
                      {profile?.phone || '+7 (___) ___-__-__'}
                    </div>
                    {homeSettlement && (
                      <div className="mt-1 inline-flex items-center gap-1 rounded-full bg-[#EEF7ED] px-2 py-0.5 text-[11px] font-bold text-[#367532]">
                        <MapPin className="h-3 w-3" />
                        <span>
                          {isKk ? homeSettlement.nameKk : homeSettlement.nameRu}
                        </span>
                      </div>
                    )}
                  </div>
                  <button
                    id="btn-drawer-edit-profile"
                    type="button"
                    onClick={() => {
                      handleClose();
                      onEditProfile();
                    }}
                    title={t.profileEdit}
                    aria-label={t.profileEdit}
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-[#141414] shadow-sm transition hover:bg-[#E4E4E7] active:scale-95"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Menu rows with hairline separators */}
              <div className="divide-y divide-[#F4F4F5] pt-2">
                {/* Language switcher */}
                <div className="flex items-center justify-between py-3.5">
                  <div className="flex items-center gap-3 text-[15px] font-bold text-[#141414]">
                    <Globe className="h-5 w-5 text-[#71717A]" strokeWidth={2} />
                    <span>{t.languageLabel}</span>
                  </div>
                  <div className="flex items-center rounded-full bg-[#F4F4F5] p-1">
                    <button
                      type="button"
                      onClick={() => onLanguageChange('kk')}
                      className={`rounded-full px-3 py-1 text-[11px] font-extrabold transition ${
                        isKk ? 'bg-[#141414] text-white' : 'text-[#71717A]'
                      }`}
                    >
                      ҚАЗ
                    </button>
                    <button
                      type="button"
                      onClick={() => onLanguageChange('ru')}
                      className={`rounded-full px-3 py-1 text-[11px] font-extrabold transition ${
                        !isKk ? 'bg-[#141414] text-white' : 'text-[#71717A]'
                      }`}
                    >
                      РУС
                    </button>
                  </div>
                </div>

                {/* Push Notifications */}
                {pushPermission !== 'unsupported' && (
                  <button
                    id="btn-drawer-push"
                    type="button"
                    onClick={() => onEnablePush?.()}
                    disabled={pushPermission === 'granted'}
                    className="flex w-full items-center justify-between gap-3 py-3.5 text-left transition hover:opacity-80 disabled:opacity-100"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <Bell
                        className={`h-5 w-5 shrink-0 ${
                          pushPermission === 'granted' ? 'text-[#60B45A]' : 'text-[#71717A]'
                        }`}
                        strokeWidth={2}
                      />
                      <div className="min-w-0">
                        <div className="text-[15px] font-bold text-[#141414]">
                          {isKk ? 'Хабарландырулар' : 'Уведомления'}
                        </div>
                        <div className="text-[12px] font-medium text-[#71717A]">
                          {pushPermission === 'granted'
                            ? isKk
                              ? 'Фондық режимде қосулы'
                              : 'Работают в фоне'
                            : pushPermission === 'denied'
                              ? isKk
                                ? 'Баптауларда бұғатталған'
                                : 'Заблокированы в настройках'
                              : isKk
                                ? 'Қосу үшін басыңыз'
                                : 'Нажмите, чтобы включить'}
                        </div>
                      </div>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-extrabold ${
                        pushPermission === 'granted'
                          ? 'bg-[#EEF7ED] text-[#367532]'
                          : pushPermission === 'denied'
                            ? 'bg-rose-50 text-rose-600'
                            : 'bg-[#60B45A] text-white'
                      }`}
                    >
                      {pushPermission === 'granted'
                        ? isKk
                          ? 'Қосулы'
                          : 'Вкл'
                        : pushPermission === 'denied'
                          ? isKk
                            ? 'Жабық'
                            : 'Выкл'
                          : isKk
                            ? 'Қосу'
                            : 'Включить'}
                    </span>
                  </button>
                )}

                {/* Trip history */}
                <button
                  id="btn-drawer-history"
                  type="button"
                  onClick={() => setView('history')}
                  className="flex w-full items-center gap-3 py-3.5 text-left transition hover:opacity-80"
                >
                  <History className="h-5 w-5 shrink-0 text-[#71717A]" strokeWidth={2} />
                  <div className="min-w-0 flex-1">
                    <div className="text-[15px] font-bold text-[#141414]">
                      {t.historyTitle}
                    </div>
                    <div className="text-[12px] font-medium text-[#71717A]">
                      {history.length > 0 ? history.length : t.historyEmpty}
                    </div>
                  </div>
                  <ChevronRight className="h-4 w-4 text-[#A1A1AA]" />
                </button>
              </div>
            </div>

            {/* Bottom action: Become a Driver */}
            <div className="pt-4">
              <button
                id="btn-become-driver"
                type="button"
                onClick={() => {
                  handleClose();
                  onBecomeDriver();
                }}
                className="flex w-full items-center gap-3 rounded-2xl bg-[#141414] p-4 text-left text-white shadow-[0_8px_22px_rgba(20,20,20,0.18)] transition hover:bg-[#27272A] active:scale-[0.98]"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#60B45A] text-white">
                  <CarFront className="h-5 w-5" strokeWidth={2.3} />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-[15px] font-extrabold leading-tight">
                    {isDriverLoggedIn ? t.driverCabinet : t.becomeDriver}
                  </div>
                  <div className="mt-0.5 truncate text-[11px] font-medium text-white/70">
                    {t.driverSubtitle}
                  </div>
                </div>
                <ChevronRight className="h-5 w-5 shrink-0 text-white/70" />
              </button>
            </div>
          </div>
        ) : (
          /* Trip history view inside drawer */
          <div className="flex-1 overflow-y-auto bg-[#F4F4F5] p-4 pb-safe">
            {history.length === 0 ? (
              <div className="flex h-48 flex-col items-center justify-center text-center">
                <span className="flex h-14 w-14 items-center justify-center rounded-full bg-white text-[#A1A1AA] shadow-sm">
                  <History className="h-6 w-6" />
                </span>
                <p className="mt-3 text-[14px] font-bold text-[#71717A]">
                  {t.historyEmpty}
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {history.map((trip) => (
                  <div
                    key={trip.id}
                    className="space-y-2.5 rounded-2xl bg-white p-3.5 shadow-[0_1px_4px_rgba(0,0,0,0.04)]"
                  >
                    <div className="flex items-center justify-between text-[11px] font-semibold text-[#71717A]">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {formatDate(trip.createdAt)}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                          trip.status === 'cancelled'
                            ? 'bg-[#F4F4F5] text-[#71717A]'
                            : 'bg-[#EEF7ED] text-[#367532]'
                        }`}
                      >
                        {trip.status === 'cancelled'
                          ? t.orderStatusCancelled
                          : trip.status === 'searching'
                            ? t.orderStatusSearching
                            : t.orderStatusCompleted}
                      </span>
                    </div>

                    <div className="space-y-1.5 text-[13px] font-bold text-[#141414]">
                      <div className="flex items-center gap-2">
                        <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-[#60B45A]" />
                        <span className="truncate">{trip.fromName}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="h-2.5 w-2.5 shrink-0 rounded-[2px] bg-[#141414]" />
                        <span className="truncate">{trip.toName}</span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between border-t border-[#F4F4F5] pt-2">
                      <div className="text-[13px] font-extrabold text-[#141414]">
                        {formatPrice(trip.price)} ·{' '}
                        <span className="font-semibold text-[#71717A]">
                          {formatRideFormat(trip.rideFormat, lang)}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          handleClose();
                          onRepeatOrder(trip);
                        }}
                        className="inline-flex items-center gap-1 rounded-full bg-[#F4F4F5] px-3 py-1 text-[11px] font-bold text-[#141414] transition hover:bg-[#E4E4E7]"
                      >
                        <RotateCw className="h-3 w-3" />
                        {t.historyRepeat}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </aside>
    </div>
  );
}
