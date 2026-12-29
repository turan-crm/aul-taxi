import { useState } from 'react';
import {
  ArrowLeft,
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
import { formatPrice, formatRideFormat, TRANSLATIONS } from '../i18n/translations';
import type { Language, TripOrder, UserProfile } from '../types/taxi';

interface SideDrawerProps {
  isOpen: boolean;
  lang: Language;
  profile: UserProfile | null;
  history: TripOrder[];
  savedPlacesCount: number;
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
  savedPlacesCount,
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
      className="animate-fade-in fixed inset-0 z-[650] flex bg-[#111827]/45 backdrop-blur-[2px]"
      onClick={handleClose}
    >
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={t.appName}
        onClick={(e) => e.stopPropagation()}
        className="animate-slide-in-left flex h-full w-[84%] max-w-[340px] flex-col bg-white shadow-[12px_0_40px_rgba(17,24,39,0.2)]"
      >
        {/* Drawer header */}
        <div className="flex items-center justify-between border-b border-gray-100 px-4 pb-3.5 pt-safe">
          {view === 'history' ? (
            <button
              type="button"
              onClick={() => setView('main')}
              className="flex items-center gap-2 text-[15px] font-bold text-[#111827] hover:text-[#059669]"
            >
              <ArrowLeft className="h-5 w-5" />
              <span>{t.historyTitle}</span>
            </button>
          ) : (
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#10B981] text-white shadow-sm">
                <CarFront className="h-5 w-5" strokeWidth={2.3} />
              </span>
              <div>
                <div className="text-[16px] font-extrabold leading-tight text-[#111827]">
                  {t.appName}
                </div>
                <div className="text-[11px] font-medium text-gray-400">
                  {t.tagline}
                </div>
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={handleClose}
            aria-label={t.menuClose}
            className="flex h-9 w-9 items-center justify-center rounded-xl bg-gray-100 text-gray-600 transition hover:bg-gray-200 hover:text-[#111827]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Drawer content */}
        {view === 'main' ? (
          <div className="flex flex-1 flex-col justify-between overflow-y-auto p-4 pb-safe">
            <div className="space-y-4">
              {/* Profile card */}
              <div className="rounded-2xl border border-gray-100 bg-[#F9FAFB] p-3.5">
                <div className="flex items-center gap-3">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#ECFDF5] text-[#059669]">
                    <User className="h-5 w-5" strokeWidth={2.2} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[15px] font-bold text-[#111827]">
                      {profile?.name || t.profileGuest}
                    </div>
                    <div className="truncate text-[12px] font-medium text-gray-500">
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
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white text-[#059669] shadow-sm ring-1 ring-gray-200 transition hover:bg-[#ECFDF5] active:scale-95"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Language switcher */}
              <div className="flex items-center justify-between rounded-2xl border border-gray-100 px-3.5 py-2.5">
                <div className="flex items-center gap-2.5 text-[14px] font-semibold text-[#111827]">
                  <Globe className="h-4 w-4 text-[#10B981]" />
                  <span>{t.languageLabel}</span>
                </div>
                <div className="flex items-center rounded-xl bg-gray-100 p-1">
                  <button
                    type="button"
                    onClick={() => onLanguageChange('kk')}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                      lang === 'kk'
                        ? 'bg-[#10B981] text-white shadow-sm'
                        : 'text-gray-500 hover:text-[#111827]'
                    }`}
                  >
                    ҚАЗ
                  </button>
                  <button
                    type="button"
                    onClick={() => onLanguageChange('ru')}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                      lang === 'ru'
                        ? 'bg-[#10B981] text-white shadow-sm'
                        : 'text-gray-500 hover:text-[#111827]'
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
                className="flex w-full items-center gap-3 rounded-2xl px-3.5 py-3 text-left transition hover:bg-gray-50 active:scale-[0.99]"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gray-100 text-[#111827]">
                  <History className="h-5 w-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-[14px] font-bold text-[#111827]">
                    {t.historyTitle}
                  </div>
                  <div className="text-[12px] text-gray-400">
                    {history.length > 0 ? history.length : t.historyEmpty}
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 text-gray-400" />
              </button>

              {/* Saved places counter info */}
              <div className="flex items-center gap-2.5 rounded-2xl bg-[#ECFDF5]/60 px-3.5 py-2.5 text-[12px] font-medium text-[#059669]">
                <MapPin className="h-4 w-4 shrink-0" />
                <span>
                  {t.savedPlacesCount}: <strong>{savedPlacesCount}</strong>
                </span>
              </div>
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
                className="flex w-full items-center gap-3 rounded-2xl bg-[#10B981] p-3.5 text-left text-white shadow-[0_8px_22px_rgba(16,185,129,0.28)] transition hover:bg-[#059669] active:scale-[0.98]"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/20">
                  <CarFront className="h-5 w-5" strokeWidth={2.3} />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-[15px] font-extrabold leading-tight">
                    {isDriverLoggedIn ? t.driverCabinet : t.becomeDriver}
                  </div>
                  <div className="mt-0.5 truncate text-[11px] font-medium text-white/85">
                    {t.driverSubtitle}
                  </div>
                </div>
                <ChevronRight className="h-5 w-5 shrink-0 text-white/85" />
              </button>
            </div>
          </div>
        ) : (
          /* Trip history view inside drawer */
          <div className="flex-1 overflow-y-auto p-4 pb-safe">
            {history.length === 0 ? (
              <div className="flex h-48 flex-col items-center justify-center text-center">
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gray-100 text-gray-400">
                  <History className="h-6 w-6" />
                </span>
                <p className="mt-3 text-[14px] font-semibold text-gray-500">
                  {t.historyEmpty}
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {history.map((trip) => (
                  <div
                    key={trip.id}
                    className="rounded-2xl border border-gray-100 bg-[#F9FAFB] p-3.5 space-y-2"
                  >
                    <div className="flex items-center justify-between text-[11px] font-semibold text-gray-400">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {formatDate(trip.createdAt)}
                      </span>
                      <span
                        className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                          trip.status === 'cancelled'
                            ? 'bg-gray-200 text-gray-600'
                            : 'bg-[#ECFDF5] text-[#059669]'
                        }`}
                      >
                        {trip.status === 'cancelled'
                          ? t.orderStatusCancelled
                          : trip.status === 'searching'
                            ? t.orderStatusSearching
                            : t.orderStatusCompleted}
                      </span>
                    </div>

                    <div className="space-y-1 text-[13px] font-bold text-[#111827]">
                      <div className="flex items-center gap-2">
                        <span className="h-2 w-2 shrink-0 rounded-full bg-[#10B981]" />
                        <span className="truncate">{trip.fromName}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="h-2 w-2 shrink-0 rounded-[2px] bg-[#111827]" />
                        <span className="truncate">{trip.toName}</span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-1">
                      <div className="text-[12px] font-bold text-[#059669]">
                        {formatPrice(trip.price)} ·{' '}
                        <span className="font-semibold text-gray-500">
                          {formatRideFormat(trip.rideFormat, lang)}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          handleClose();
                          onRepeatOrder(trip);
                        }}
                        className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-[11px] font-bold text-[#111827] shadow-sm ring-1 ring-gray-200 transition hover:bg-[#ECFDF5] hover:text-[#059669]"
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
