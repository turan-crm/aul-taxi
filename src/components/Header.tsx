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
        {/* Left: Burger menu button */}
        <button
          id="btn-open-menu"
          type="button"
          onClick={onOpenMenu}
          aria-label={t.menuOpen}
          className="glass-surface pointer-events-auto flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[#0F1B24] transition hover:bg-white active:scale-95"
        >
          <Menu className="h-[19px] w-[19px]" strokeWidth={2.3} />
        </button>

        {/* Center: Brand emblem pill */}
        <div className="glass-surface pointer-events-auto flex min-w-0 max-w-[228px] items-center gap-2 rounded-full py-1 pl-1.5 pr-3 sm:max-w-none sm:gap-2.5 sm:py-1.5 sm:pl-2 sm:pr-4">
          <img
            src="/logo.png"
            alt={t.appName}
            className="h-9 w-9 shrink-0 rounded-full object-contain shadow-[0_2px_8px_rgba(15,27,36,0.14)]"
          />
          <div className="min-w-0">
            <span className="block text-[11px] font-extrabold leading-[1.15] tracking-[-0.015em] text-[#0F1B24] sm:text-[13px]">
              {t.appName}
            </span>
          </div>
        </div>

        {/* Right: Compact ҚАЗ / РУС switcher */}
        <div
          role="group"
          aria-label={t.languageLabel}
          className="glass-surface pointer-events-auto flex h-11 shrink-0 items-center rounded-full p-1"
        >
          <button
            id="btn-lang-kk"
            type="button"
            onClick={() => onLanguageChange('kk')}
            className={`rounded-full px-2.5 py-1.5 text-[11px] font-extrabold tracking-wide transition sm:px-3 sm:text-[12px] ${
              lang === 'kk'
                ? 'bg-[#60B45A] text-white shadow-[0_4px_12px_rgba(96,180,90,0.34)]'
                : 'text-[#5B6770] hover:text-[#0F1B24]'
            }`}
          >
            ҚАЗ
          </button>
          <button
            id="btn-lang-ru"
            type="button"
            onClick={() => onLanguageChange('ru')}
            className={`rounded-full px-2.5 py-1.5 text-[11px] font-extrabold tracking-wide transition sm:px-3 sm:text-[12px] ${
              lang === 'ru'
                ? 'bg-[#60B45A] text-white shadow-[0_4px_12px_rgba(96,180,90,0.34)]'
                : 'text-[#5B6770] hover:text-[#0F1B24]'
            }`}
          >
            РУС
          </button>
        </div>
      </div>
    </header>
  );
}
