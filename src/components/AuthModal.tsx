import { useEffect, useState } from 'react';
import { Phone, User, X } from 'lucide-react';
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
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('+7');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setName(initialProfile?.name ?? '');
      setPhone(initialProfile?.phone ? formatKzPhone(initialProfile.phone) : '+7 ');
      setError(null);
    }
  }, [isOpen, initialProfile]);

  if (!isOpen) return null;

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
    });
  };

  return (
    <div
      className="animate-fade-in fixed inset-0 z-[700] flex items-end justify-center bg-[#0F1B24]/45 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="animate-sheet-up w-full max-w-md rounded-t-[28px] bg-white p-5 pb-safe shadow-[0_20px_60px_rgba(15,27,36,0.28)] sm:rounded-[28px] sm:p-6"
      >
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <h2
              id="auth-modal-title"
              className="text-[20px] font-extrabold tracking-tight text-[#0F1B24]"
            >
              {t.authTitle}
            </h2>
            <p className="mt-1 text-[13px] font-medium text-gray-500">
              {t.authSubtitle}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.close}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#F0F4F0] text-gray-500 transition hover:bg-[#E2E8E2] hover:text-[#0F1B24]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label
              htmlFor="auth-name"
              className="mb-1.5 block text-[12px] font-bold text-[#0F1B24]"
            >
              {t.authNameLabel}
            </label>
            <div className="flex items-center gap-2.5 rounded-2xl border border-[#E2E8E2] bg-[#F6F9F6] px-3.5 py-3 transition focus-within:border-[#60B45A] focus-within:bg-white focus-within:ring-4 focus-within:ring-[#60B45A]/12">
              <User className="h-4 w-4 shrink-0 text-gray-400" />
              <input
                id="auth-name"
                type="text"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (error) setError(null);
                }}
                placeholder={t.authNamePlaceholder}
                autoFocus
                className="min-w-0 flex-1 bg-transparent text-[15px] font-semibold text-[#0F1B24] placeholder:font-normal placeholder:text-gray-400 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="auth-phone"
              className="mb-1.5 block text-[12px] font-bold text-[#0F1B24]"
            >
              {t.authPhoneLabel}
            </label>
            <div className="flex items-center gap-2.5 rounded-2xl border border-[#E2E8E2] bg-[#F6F9F6] px-3.5 py-3 transition focus-within:border-[#60B45A] focus-within:bg-white focus-within:ring-4 focus-within:ring-[#60B45A]/12">
              <Phone className="h-4 w-4 shrink-0 text-gray-400" />
              <input
                id="auth-phone"
                type="tel"
                inputMode="tel"
                value={phone}
                onChange={(e) => {
                  setPhone(formatKzPhone(e.target.value));
                  if (error) setError(null);
                }}
                placeholder={t.authPhonePlaceholder}
                className="min-w-0 flex-1 bg-transparent text-[15px] font-semibold tracking-wide text-[#0F1B24] placeholder:font-normal placeholder:text-gray-400 focus:outline-none"
              />
            </div>
          </div>

          {error && (
            <p className="rounded-xl bg-rose-50 px-3 py-2 text-[12px] font-semibold text-rose-600">
              {error}
            </p>
          )}

          <button
            id="btn-auth-submit"
            type="submit"
            className="mt-1 h-12 w-full rounded-2xl bg-[#60B45A] text-[15px] font-bold text-white shadow-[0_8px_20px_rgba(96,180,90,0.3)] transition hover:bg-[#367532] active:scale-[0.98]"
          >
            {mode === 'order' ? t.authSaveAndOrder : t.authSaveOnly}
          </button>
        </form>
      </div>
    </div>
  );
}
