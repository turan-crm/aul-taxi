import { Menu } from 'lucide-react';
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
      <div className="mx-auto flex max-w-2xl items-center justify-between gap-2 px-3 sm:px-4">
        {/* Left: Circular floating menu button (Yandex Go style) */}
        <button
          id="btn-open-menu"
          type="button"
          onClick={onOpenMenu}
          aria-label={t.menuOpen}
          className="glass-surface pointer-events-auto flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[#141414] transition hover:bg-white active:scale-95"
        >
          <Menu className="h-5 w-5" strokeWidth={2.2} />
        </button>

        {/* Center: Clean minimal brand badge */}
        <div className="glass-surface pointer-events-auto flex min-w-0 max-w-[224px] items-center gap-2 rounded-full py-1 pl-1 pr-3 sm:max-w-none sm:gap-2.5 sm:py-1 sm:pl-1.5 sm:pr-3.5">
          <img
            src="/logo.png"
            alt={t.appName}
            className="h-9 w-9 shrink-0 rounded-full object-contain"
          />
          <span className="truncate text-[11px] font-extrabold leading-tight tracking-[-0.02em] text-[#141414] sm:text-[13px]">
            {t.appName}
          </span>
        </div>

        {/* Right: Minimal ҚАЗ / РУС pill */}
        <div
          role="group"
          aria-label={t.languageLabel}
          className="glass-surface pointer-events-auto flex h-11 shrink-0 items-center rounded-full p-1"
        >
          <button
            id="btn-lang-kk"
            type="button"
            onClick={() => onLanguageChange('kk')}
            className={`rounded-full px-2.5 py-1.5 text-[11px] font-extrabold transition sm:text-[12px] ${
              lang === 'kk'
                ? 'bg-[#141414] text-white'
                : 'text-[#71717A] hover:text-[#141414]'
            }`}
          >
            ҚАЗ
          </button>
          <button
            id="btn-lang-ru"
            type="button"
            onClick={() => onLanguageChange('ru')}
            className={`rounded-full px-2.5 py-1.5 text-[11px] font-extrabold transition sm:text-[12px] ${
              lang === 'ru'
                ? 'bg-[#141414] text-white'
                : 'text-[#71717A] hover:text-[#141414]'
            }`}
          >
            РУС
          </button>
        </div>
      </div>
    </header>
  );
}
