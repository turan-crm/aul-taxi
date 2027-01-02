import { useMemo, useState } from 'react';
import {
  ArrowRight,
  CarFront,
  Check,
  ChevronDown,
  MapPin,
  Phone,
  Search,
  User,
} from 'lucide-react';
import { SAURAN_SETTLEMENTS } from '../data/defaultPlaces';
import { TRANSLATIONS } from '../i18n/translations';
import type { Language, UserProfile } from '../types/taxi';
import { formatKzPhone, isValidKzPhone } from '../utils/phone';

interface WelcomeScreenProps {
  lang: Language;
  initialProfile?: UserProfile | null;
  onLanguageChange: (lang: Language) => void;
  onComplete: (profile: UserProfile) => void;
  onOpenDriverLogin: () => void;
}

export function WelcomeScreen({
  lang,
  initialProfile = null,
  onLanguageChange,
  onComplete,
  onOpenDriverLogin,
}: WelcomeScreenProps) {
  const t = TRANSLATIONS[lang];
  const isKk = lang === 'kk';

  const [name, setName] = useState(initialProfile?.name ?? '');
  const [phone, setPhone] = useState(
    initialProfile?.phone ? formatKzPhone(initialProfile.phone) : '+7 '
  );
  const [homeSettlementId, setHomeSettlementId] = useState<string>(
    initialProfile?.homeSettlementId || 'shornak'
  );
  const [pickerOpen, setPickerOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [error, setError] = useState<string | null>(null);

  const selectedSettlement = useMemo(
    () =>
      SAURAN_SETTLEMENTS.find((s) => s.id === homeSettlementId) ??
      SAURAN_SETTLEMENTS[0],
    [homeSettlementId]
  );

  const filteredSettlements = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return SAURAN_SETTLEMENTS;
    return SAURAN_SETTLEMENTS.filter(
      (s) =>
        s.nameKk.toLowerCase().includes(q) || s.nameRu.toLowerCase().includes(q)
    );
  }, [searchQuery]);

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
    onComplete({
      name: cleanName,
      phone: formatKzPhone(phone),
      homeSettlementId,
    });
  };

  return (
    <div className="fixed inset-0 z-[760] flex flex-col overflow-y-auto bg-white text-[#141414]">
      {/* Top minimal bar */}
      <header className="mx-auto flex w-full max-w-md items-center justify-between gap-2 px-5 pb-2 pt-safe">
        <div className="flex min-w-0 items-center gap-2.5">
          <img
            src="/logo.png"
            alt={t.appName}
            className="h-10 w-10 shrink-0 rounded-full object-contain"
          />
          <span className="truncate text-[13px] font-extrabold tracking-[-0.02em] text-[#141414]">
            {t.appName}
          </span>
        </div>

        <div className="flex shrink-0 items-center rounded-full bg-[#F4F4F5] p-1">
          <button
            type="button"
            onClick={() => onLanguageChange('kk')}
            className={`rounded-full px-2.5 py-1 text-[11px] font-extrabold transition ${
              isKk ? 'bg-white text-[#141414] shadow-sm' : 'text-[#71717A]'
            }`}
          >
            ҚАЗ
          </button>
          <button
            type="button"
            onClick={() => onLanguageChange('ru')}
            className={`rounded-full px-2.5 py-1 text-[11px] font-extrabold transition ${
              !isKk ? 'bg-white text-[#141414] shadow-sm' : 'text-[#71717A]'
            }`}
          >
            РУС
          </button>
        </div>
      </header>

      {/* Main welcome form */}
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-between px-5 pb-safe pt-6">
        <div>
          <h1 className="text-[30px] font-extrabold leading-[1.12] tracking-[-0.03em] text-[#141414]">
            {isKk ? 'Қош келдіңіз!' : 'Добро пожаловать!'}
          </h1>
          <p className="mt-2 text-[14px] font-medium leading-relaxed text-[#71717A]">
            {isKk
              ? 'Жылдам тапсырыс беру үшін атыңызды, нөміріңізді және тұратын ауылыңызды таңдаңыз.'
              : 'Укажите имя, номер телефона и ваш аул — мы автоматически настроим маршруты для вас.'}
          </p>

          <form onSubmit={handleSubmit} className="mt-7 space-y-4">
            {/* Name */}
            <label className="block">
              <span className="mb-1.5 block text-[12px] font-bold text-[#52525B]">
                {t.authNameLabel}
              </span>
              <div className="flex h-14 items-center gap-3 rounded-2xl bg-[#F4F4F5] px-4 ring-1 ring-transparent transition focus-within:bg-white focus-within:ring-2 focus-within:ring-[#141414]">
                <User className="h-5 w-5 shrink-0 text-[#71717A]" strokeWidth={2} />
                <input
                  id="welcome-input-name"
                  type="text"
                  autoComplete="name"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder={t.authNamePlaceholder}
                  className="min-w-0 flex-1 bg-transparent text-[16px] font-semibold text-[#141414] placeholder:text-[#A1A1AA] focus:outline-none"
                />
              </div>
            </label>

            {/* Phone */}
            <label className="block">
              <span className="mb-1.5 block text-[12px] font-bold text-[#52525B]">
                {t.authPhoneLabel}
              </span>
              <div className="flex h-14 items-center gap-3 rounded-2xl bg-[#F4F4F5] px-4 ring-1 ring-transparent transition focus-within:bg-white focus-within:ring-2 focus-within:ring-[#141414]">
                <Phone className="h-5 w-5 shrink-0 text-[#71717A]" strokeWidth={2} />
                <input
                  id="welcome-input-phone"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  value={phone}
                  onChange={(e) => {
                    setPhone(formatKzPhone(e.target.value));
                    if (error) setError(null);
                  }}
                  placeholder="+7 (701) 123-45-67"
                  className="min-w-0 flex-1 bg-transparent text-[16px] font-semibold text-[#141414] placeholder:text-[#A1A1AA] focus:outline-none"
                />
              </div>
            </label>

            {/* Home settlement (in-page searchable list) */}
            <div>
              <span className="mb-1.5 block text-[12px] font-bold text-[#52525B]">
                {isKk ? 'Тұратын ауылыңыз' : 'Ваш аул проживания'}
              </span>
              <button
                id="welcome-select-village"
                type="button"
                onClick={() => setPickerOpen((prev) => !prev)}
                className="flex h-14 w-full items-center gap-3 rounded-2xl bg-[#F4F4F5] px-4 text-left ring-1 ring-transparent transition hover:bg-[#ECECEE] focus:outline-none focus:ring-2 focus:ring-[#141414]"
              >
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#60B45A]">
                  <MapPin className="h-3.5 w-3.5 text-white" strokeWidth={2.5} />
                </span>
                <span className="min-w-0 flex-1 truncate text-[16px] font-bold text-[#141414]">
                  {isKk ? selectedSettlement.nameKk : selectedSettlement.nameRu}
                </span>
                <ChevronDown
                  className={`h-5 w-5 shrink-0 text-[#71717A] transition-transform ${
                    pickerOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {pickerOpen && (
                <div className="mt-2 overflow-hidden rounded-2xl border border-[#E4E4E7] bg-white shadow-[0_12px_32px_rgba(0,0,0,0.08)]">
                  <div className="flex items-center gap-2 border-b border-[#F4F4F5] px-3.5 py-2.5">
                    <Search className="h-4 w-4 shrink-0 text-[#A1A1AA]" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder={
                        isKk ? 'Ауылды іздеу...' : 'Поиск аула...'
                      }
                      className="min-w-0 flex-1 bg-transparent text-[14px] font-medium text-[#141414] placeholder:text-[#A1A1AA] focus:outline-none"
                    />
                  </div>
                  <div className="max-h-52 overflow-y-auto p-1.5">
                    {filteredSettlements.length === 0 ? (
                      <div className="px-3 py-4 text-center text-[13px] font-medium text-[#71717A]">
                        {isKk ? 'Табылмады' : 'Ничего не найдено'}
                      </div>
                    ) : (
                      filteredSettlements.map((s) => {
                        const active = s.id === homeSettlementId;
                        return (
                          <button
                            key={s.id}
                            type="button"
                            onClick={() => {
                              setHomeSettlementId(s.id);
                              setPickerOpen(false);
                              setSearchQuery('');
                            }}
                            className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-[14px] font-bold transition ${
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
                      })
                    )}
                  </div>
                </div>
              )}

              <p className="mt-1.5 text-[12px] font-medium text-[#8E8E93]">
                {isKk
                  ? 'Басты бетте осы ауыл және Түркістан тізімнің басында тұрады.'
                  : 'Ваш аул и Туркестан будут всегда первыми в списке маршрутов.'}
              </p>
            </div>

            {error && (
              <div className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-[13px] font-semibold text-rose-600">
                {error}
              </div>
            )}

            <button
              id="btn-welcome-continue"
              type="submit"
              className="brand-btn mt-2 flex h-14 w-full items-center justify-center gap-2 rounded-2xl text-[16px] font-extrabold transition active:scale-[0.98]"
            >
              <span>{isKk ? 'Бастау' : 'Начать'}</span>
              <ArrowRight className="h-5 w-5" strokeWidth={2.4} />
            </button>
          </form>
        </div>

        {/* Driver direct entry */}
        <div className="pt-8">
          <button
            id="btn-welcome-driver"
            type="button"
            onClick={onOpenDriverLogin}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#F4F4F5] py-3.5 text-[14px] font-bold text-[#141414] transition hover:bg-[#E4E4E7] active:scale-[0.98]"
          >
            <CarFront className="h-4 w-4 text-[#60B45A]" strokeWidth={2.3} />
            <span>
              {isKk
                ? 'Мен жүргізушімін · Кабинетке кіру'
                : 'Я водитель · Войти в кабинет'}
            </span>
          </button>
        </div>
      </main>
    </div>
  );
}
