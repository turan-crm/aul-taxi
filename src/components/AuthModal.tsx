import { useEffect, useState } from 'react';
import { Check, ChevronDown, MapPin, Phone, User, X } from 'lucide-react';
import { SAURAN_SETTLEMENTS } from '../data/defaultPlaces';
import { TRANSLATIONS } from '../i18n/translations';
import type { Language, UserProfile } from '../types/taxi';
import { formatKzPhone, isValidKzPhone } from '../utils/phone';

interface AuthModalProps {
  isOpen: boolean;
  lang: Language;
  mode: 'order' | 'edit';
  initialProfile: UserProfile | null;
  onClose: () => void;
  onSubmit: (profile: UserProfile) => void;
}

export function AuthModal({
  isOpen,
  lang,
  mode,
  initialProfile,
  onClose,
  onSubmit,
}: AuthModalProps) {
  const t = TRANSLATIONS[lang];
  const isKk = lang === 'kk';
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('+7 ');
  const [homeSettlementId, setHomeSettlementId] = useState('shornak');
  const [villagePickerOpen, setVillagePickerOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setName(initialProfile?.name ?? '');
      setPhone(initialProfile?.phone ? formatKzPhone(initialProfile.phone) : '+7 ');
      setHomeSettlementId(initialProfile?.homeSettlementId || 'shornak');
      setVillagePickerOpen(false);
      setError(null);
    }
  }, [isOpen, initialProfile]);

  if (!isOpen) return null;

  const selectedSettlement =
    SAURAN_SETTLEMENTS.find((s) => s.id === homeSettlementId) ??
    SAURAN_SETTLEMENTS[0];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    if (cleanName.length < 2) {
      setError(t.authNameError);
      return;
    }
    if (!isValidKzPhone(phone)) {
      setError(t.authPhoneError);
      return;
    }
    setError(null);
    onSubmit({
      name: cleanName,
      phone: formatKzPhone(phone),
      homeSettlementId,
    });
  };

  return (
    <div
      className="animate-fade-in fixed inset-0 z-[700] flex items-end justify-center bg-black/40 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="animate-sheet-up max-h-[90vh] w-full max-w-md overflow-y-auto rounded-t-[28px] bg-white p-5 pb-safe shadow-[0_20px_60px_rgba(0,0,0,0.22)] sm:rounded-[28px] sm:p-6"
      >
        <div className="mb-5 flex items-start justify-between gap-3">
          <div>
            <h2
              id="auth-modal-title"
              className="text-[22px] font-extrabold tracking-[-0.02em] text-[#141414]"
            >
              {t.authTitle}
            </h2>
            <p className="mt-1 text-[13px] font-medium text-[#71717A]">
              {t.authSubtitle}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.menuClose}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#F4F4F5] text-[#52525B] transition hover:bg-[#E4E4E7]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <label className="block">
            <span className="mb-1.5 block text-[12px] font-bold text-[#52525B]">
              {t.authNameLabel}
            </span>
            <div className="flex h-13 items-center gap-3 rounded-2xl bg-[#F4F4F5] px-4 focus-within:bg-white focus-within:ring-2 focus-within:ring-[#141414]">
              <User className="h-4 w-4 shrink-0 text-[#71717A]" />
              <input
                type="text"
                autoComplete="name"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (error) setError(null);
                }}
                placeholder={t.authNamePlaceholder}
                className="min-w-0 flex-1 bg-transparent text-[15px] font-semibold text-[#141414] placeholder:text-[#A1A1AA] focus:outline-none"
              />
            </div>
          </label>

          <label className="block">
            <span className="mb-1.5 block text-[12px] font-bold text-[#52525B]">
              {t.authPhoneLabel}
            </span>
            <div className="flex h-13 items-center gap-3 rounded-2xl bg-[#F4F4F5] px-4 focus-within:bg-white focus-within:ring-2 focus-within:ring-[#141414]">
              <Phone className="h-4 w-4 shrink-0 text-[#71717A]" />
              <input
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                value={phone}
                onChange={(e) => {
                  setPhone(formatKzPhone(e.target.value));
                  if (error) setError(null);
                }}
                placeholder="+7 (701) 123-45-67"
                className="min-w-0 flex-1 bg-transparent text-[15px] font-semibold text-[#141414] placeholder:text-[#A1A1AA] focus:outline-none"
              />
            </div>
          </label>

          <div>
            <span className="mb-1.5 block text-[12px] font-bold text-[#52525B]">
              {isKk ? 'Тұратын ауылыңыз' : 'Ваш аул проживания'}
            </span>
            <button
              type="button"
              onClick={() => setVillagePickerOpen((prev) => !prev)}
              className="flex h-13 w-full items-center gap-3 rounded-2xl bg-[#F4F4F5] px-4 text-left transition hover:bg-[#ECECEE]"
            >
              <MapPin className="h-4 w-4 shrink-0 text-[#60B45A]" />
              <span className="min-w-0 flex-1 truncate text-[15px] font-bold text-[#141414]">
                {isKk ? selectedSettlement.nameKk : selectedSettlement.nameRu}
              </span>
              <ChevronDown
                className={`h-4 w-4 shrink-0 text-[#71717A] transition-transform ${
                  villagePickerOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {villagePickerOpen && (
              <div className="mt-2 max-h-48 overflow-y-auto rounded-2xl border border-[#E4E4E7] bg-white p-1.5 shadow-lg">
                {SAURAN_SETTLEMENTS.map((s) => {
                  const active = s.id === homeSettlementId;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => {
                        setHomeSettlementId(s.id);
                        setVillagePickerOpen(false);
                      }}
                      className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-[14px] font-bold transition ${
                        active
                          ? 'bg-[#EEF7ED] text-[#367532]'
                          : 'text-[#141414] hover:bg-[#F4F4F5]'
                      }`}
                    >
                      <span>{isKk ? s.nameKk : s.nameRu}</span>
                      {active && (
                        <Check className="h-4 w-4 shrink-0 text-[#60B45A]" />
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {error && (
            <div className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-[13px] font-semibold text-rose-600">
              {error}
            </div>
          )}

          <button
            id="btn-auth-submit"
            type="submit"
            className="brand-btn flex h-13 w-full items-center justify-center rounded-2xl text-[15px] font-extrabold transition active:scale-[0.98]"
          >
            {mode === 'edit' ? t.authSaveOnly : t.authSaveAndOrder}
          </button>
        </form>
      </div>
    </div>
  );
}
