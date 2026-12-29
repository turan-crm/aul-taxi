import { CarFront, Menu } from 'lucide-react';
import type { Language } from '../types/taxi';
import { TRANSLATIONS } from '../i18n/translations';

interface HeaderProps {
  lang: Language;
  onLanguageChange: (lang: Language) => void;
  onOpenMenu: () => void;
}

export function Header({ lang, onLanguageChange, onOpenMenu }: HeaderProps) {
  const t = TRANSLATIONS[lang];

  return (
    <header className="pointer-events-none fixed inset-x-0 top-0 z-[500] pt-safe">
      <div className="mx-auto flex max-w-2xl items-center justify-between px-3 sm:px-4">
        {/* Left: Burger menu button */}
        <button
          id="btn-open-menu"
          type="button"
          onClick={onOpenMenu}
          aria-label={t.menuOpen}
          className="pointer-events-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-white/95 text-[#111827] shadow-[0_6px_20px_rgba(17,24,39,0.12)] ring-1 ring-black/5 backdrop-blur-md transition active:scale-95 hover:bg-white"
        >
          <Menu className="h-5 w-5" strokeWidth={2.2} />
        </button>

        {/* Center: Brand pill */}
        <div className="pointer-events-auto flex items-center gap-2 rounded-2xl bg-white/95 px-3.5 py-2 shadow-[0_6px_20px_rgba(17,24,39,0.12)] ring-1 ring-black/5 backdrop-blur-md">
          <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-[#10B981] text-white shadow-sm">
            <CarFront className="h-4 w-4" strokeWidth={2.3} />
          </span>
          <span className="text-[15px] font-extrabold tracking-tight text-[#111827]">
            {t.appName}
          </span>
        </div>

        {/* Right: Compact ҚАЗ / РУС switcher */}
        <div
          role="group"
          aria-label={t.languageLabel}
          className="pointer-events-auto flex h-11 items-center rounded-2xl bg-white/95 p-1 shadow-[0_6px_20px_rgba(17,24,39,0.12)] ring-1 ring-black/5 backdrop-blur-md"
        >
          <button
            id="btn-lang-kk"
            type="button"
            onClick={() => onLanguageChange('kk')}
            className={`rounded-xl px-2.5 py-1.5 text-[12px] font-bold transition ${
              lang === 'kk'
                ? 'bg-[#10B981] text-white shadow-sm'
                : 'text-[#6B7280] hover:text-[#111827]'
            }`}
          >
            ҚАЗ
          </button>
          <button
            id="btn-lang-ru"
            type="button"
            onClick={() => onLanguageChange('ru')}
            className={`rounded-xl px-2.5 py-1.5 text-[12px] font-bold transition ${
              lang === 'ru'
                ? 'bg-[#10B981] text-white shadow-sm'
                : 'text-[#6B7280] hover:text-[#111827]'
            }`}
          >
            РУС
          </button>
        </div>
      </div>
    </header>
  );
}
