import { useState } from 'react';
import {
  ArrowLeft,
  CarFront,
  ChevronRight,
  Clock,
  Globe,
  History,
  Pencil,
  RotateCw,
  User,
  X,
} from 'lucide-react';
import { formatPrice, formatRideFormat, TRANSLATIONS } from '../i18n/translations';
import type { Language, TripOrder, UserProfile } from '../types/taxi';

interface SideDrawerProps {
  isOpen: boolean;
  lang: Language;
  profile: UserProfile | null;
  history: TripOrder[];
  isDriverLoggedIn: boolean;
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
  onClose,
  onLanguageChange,
  onEditProfile,
  onBecomeDriver,
  onRepeatOrder,
}: SideDrawerProps) {
  const t = TRANSLATIONS[lang];
  const [view, setView] = useState<'main' | 'history'>('main');

  if (!isOpen) return null;

  const handleClose = () => {
    setView('main');
    onClose();
  };

  const formatDate = (iso: string) => {
    try {
      const d = new Date(iso);
      return d.toLocaleString(lang === 'kk' ? 'kk-KZ' : 'ru-RU', {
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
      className="animate-fade-in fixed inset-0 z-[650] flex bg-[#0F1B24]/50 backdrop-blur-[4px]"
      onClick={handleClose}
    >
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={t.appName}
        onClick={(e) => e.stopPropagation()}
        className="animate-slide-in-left flex h-full w-[85%] max-w-[348px] flex-col bg-[#F3F6F3] shadow-[16px_0_48px_rgba(15,27,36,0.28)]"
      >
        {/* Signature dark-navy brand header */}
        <div className="brand-header-surface flex items-center justify-between gap-3 px-4 pb-4 pt-safe text-white">
          {view === 'history' ? (
            <button
              type="button"
              onClick={() => setView('main')}
              className="flex items-center gap-2 text-[15px] font-extrabold text-white transition hover:text-[#98D994]"
            >
              <ArrowLeft className="h-5 w-5" />
              <span>{t.historyTitle}</span>
            </button>
          ) : (
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-white p-0.5 shadow-[0_6px_18px_rgba(0,0,0,0.28)] ring-2 ring-[#60B45A]/50">
                <img
                  src="/logo.png"
                  alt={t.appName}
                  className="h-full w-full rounded-full object-contain"
                />
              </div>
              <div className="min-w-0">
                <div className="truncate text-[14px] font-extrabold leading-tight tracking-[-0.01em] text-white">
                  {t.appName}
                </div>
                <div className="mt-0.5 truncate text-[11px] font-medium text-white/65">
                  {t.tagline}
                </div>
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={handleClose}
            aria-label={t.menuClose}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/12 text-white/90 transition hover:bg-white/20 active:scale-95"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Drawer content */}
        {view === 'main' ? (
          <div className="flex flex-1 flex-col justify-between overflow-y-auto p-4 pb-safe">
            <div className="space-y-3">
              {/* Profile card */}
              <div className="elevated-card rounded-[22px] p-3.5">
                <div className="flex items-center gap-3">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#EEF8ED] text-[#367532] ring-1 ring-[#CBE6C7]">
                    <User className="h-5 w-5" strokeWidth={2.2} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[15px] font-extrabold text-[#0F1B24]">
                      {profile?.name || t.profileGuest}
                    </div>
                    <div className="truncate text-[12px] font-semibold text-[#5B6770]">
                      {profile?.phone || '+7 (___) ___-__-__'}
                    </div>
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
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#F3F6F3] text-[#367532] ring-1 ring-[#E2E8E2] transition hover:bg-[#EEF8ED] active:scale-95"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Language switcher card */}
              <div className="elevated-card flex items-center justify-between rounded-[22px] px-3.5 py-2.5">
                <div className="flex items-center gap-2.5 text-[14px] font-bold text-[#0F1B24]">
                  <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#EEF8ED] text-[#60B45A]">
                    <Globe className="h-4 w-4" />
                  </span>
                  <span>{t.languageLabel}</span>
                </div>
                <div className="flex items-center rounded-full bg-[#F3F6F3] p-1 ring-1 ring-[#E2E8E2]">
                  <button
                    type="button"
                    onClick={() => onLanguageChange('kk')}
                    className={`rounded-full px-3 py-1 text-[11px] font-extrabold transition ${
                      lang === 'kk'
                        ? 'bg-[#60B45A] text-white shadow-sm'
                        : 'text-[#5B6770] hover:text-[#0F1B24]'
                    }`}
                  >
                    ҚАЗ
                  </button>
                  <button
                    type="button"
                    onClick={() => onLanguageChange('ru')}
                    className={`rounded-full px-3 py-1 text-[11px] font-extrabold transition ${
                      lang === 'ru'
                        ? 'bg-[#60B45A] text-white shadow-sm'
                        : 'text-[#5B6770] hover:text-[#0F1B24]'
                    }`}
                  >
                    РУС
                  </button>
                </div>
              </div>

              {/* Trip history button */}
              <button
                id="btn-drawer-history"
                type="button"
                onClick={() => setView('history')}
                className="elevated-card flex w-full items-center gap-3 rounded-[22px] px-3.5 py-3 text-left transition hover:bg-white active:scale-[0.99]"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#F3F6F3] text-[#0F1B24]">
                  <History className="h-5 w-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-[14px] font-extrabold text-[#0F1B24]">
                    {t.historyTitle}
                  </div>
                  <div className="text-[12px] font-medium text-[#5B6770]">
                    {history.length > 0 ? history.length : t.historyEmpty}
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 text-[#8A969F]" />
              </button>
            </div>

            {/* Bottom action: Become a Driver (NO Admin button!) */}
            <div className="pt-4">
              <button
                id="btn-become-driver"
                type="button"
                onClick={() => {
                  handleClose();
                  onBecomeDriver();
                }}
                className="brand-btn flex w-full items-center gap-3 rounded-[22px] p-3.5 text-left transition active:scale-[0.98]"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-white/22">
                  <CarFront className="h-5 w-5" strokeWidth={2.3} />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-[15px] font-extrabold leading-tight">
                    {isDriverLoggedIn ? t.driverCabinet : t.becomeDriver}
                  </div>
                  <div className="mt-0.5 truncate text-[11px] font-semibold text-white/85">
                    {t.driverSubtitle}
                  </div>
                </div>
                <ChevronRight className="h-5 w-5 shrink-0 text-white/90" />
              </button>
            </div>
          </div>
        ) : (
          /* Trip history view inside drawer */
          <div className="flex-1 overflow-y-auto p-4 pb-safe">
            {history.length === 0 ? (
              <div className="flex h-48 flex-col items-center justify-center text-center">
                <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-[#8A969F] shadow-sm ring-1 ring-[#E2E8E2]">
                  <History className="h-6 w-6" />
                </span>
                <p className="mt-3 text-[14px] font-bold text-[#5B6770]">
                  {t.historyEmpty}
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {history.map((trip) => (
                  <div
                    key={trip.id}
                    className="elevated-card space-y-2.5 rounded-[22px] p-3.5"
                  >
                    <div className="flex items-center justify-between text-[11px] font-semibold text-[#6B7882]">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {formatDate(trip.createdAt)}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                          trip.status === 'cancelled'
                            ? 'bg-[#EEF2F0] text-[#5B6770]'
                            : 'bg-[#EEF8ED] text-[#367532] ring-1 ring-[#CBE6C7]'
                        }`}
                      >
                        {trip.status === 'cancelled'
                          ? t.orderStatusCancelled
                          : trip.status === 'searching'
                            ? t.orderStatusSearching
                            : t.orderStatusCompleted}
                      </span>
                    </div>

                    <div className="space-y-1.5 text-[13px] font-bold text-[#0F1B24]">
                      <div className="flex items-center gap-2">
                        <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-[#60B45A] ring-2 ring-[#EEF8ED]" />
                        <span className="truncate">{trip.fromName}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="h-2.5 w-2.5 shrink-0 rounded-[3px] bg-[#0F1B24]" />
                        <span className="truncate">{trip.toName}</span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between border-t border-[#F0F4F0] pt-2">
                      <div className="text-[12px] font-extrabold text-[#367532]">
                        {formatPrice(trip.price)} ·{' '}
                        <span className="font-semibold text-[#5B6770]">
                          {formatRideFormat(trip.rideFormat, lang)}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          handleClose();
                          onRepeatOrder(trip);
                        }}
                        className="inline-flex items-center gap-1 rounded-full bg-[#F3F6F3] px-3 py-1 text-[11px] font-bold text-[#0F1B24] ring-1 ring-[#E2E8E2] transition hover:bg-[#EEF8ED] hover:text-[#367532]"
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
