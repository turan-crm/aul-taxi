import { useEffect, useRef, useState } from 'react';
import { Megaphone, MessageCircle, Phone, X } from 'lucide-react';
import { TRANSLATIONS } from '../i18n/translations';
import { incrementAdClickDb } from '../services/supabaseApi';
import type { AdBannerItem, Language } from '../types/taxi';
import {
  buildTelLink,
  buildWhatsAppLink,
  normalizeInstagramUrl,
} from '../utils/links';
import { InstagramIcon } from './InstagramIcon';

interface AdBannerProps {
  lang: Language;
  ads: AdBannerItem[];
  bottomOffsetPx: number;
  hidden?: boolean;
}

const AUTO_COLLAPSE_MS = 3000;
const CAROUSEL_SLIDE_MS = 7000;

/**
 * Рекламный баннер для пассажира:
 * - При открытии главной страницы появляется по центру экрана
 * - Через 3 секунды автоматически сворачивается в компактную кнопку «Жарнама / Реклама» снизу
 * - По нажатию на кнопку открывается снова (без автозакрытия)
 */
export function AdBanner({
  lang,
  ads,
  bottomOffsetPx,
  hidden = false,
}: AdBannerProps) {
  const t = TRANSLATIONS[lang];
  const [index, setIndex] = useState(0);
  const [mode, setMode] = useState<'center-auto' | 'center-manual' | 'pill'>(
    'center-auto'
  );
  const hasShownInitialRef = useRef(false);
  const touchStartX = useRef<number | null>(null);

  const count = ads.length;
  const safeIndex = count > 0 ? index % count : 0;
  const current = count > 0 ? ads[safeIndex] : null;

  // Auto-collapse initial center popup after 3 seconds into bottom pill
  useEffect(() => {
    if (count === 0 || hidden) return;
    if (mode !== 'center-auto') return;

    hasShownInitialRef.current = true;
    const timer = window.setTimeout(() => {
      setMode('pill');
    }, AUTO_COLLAPSE_MS);

    return () => window.clearTimeout(timer);
  }, [count, hidden, mode]);

  // Carousel auto-slide when user manually opens the center card
  useEffect(() => {
    if (count <= 1 || mode === 'pill' || hidden) return;
    const timer = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % count);
    }, CAROUSEL_SLIDE_MS);
    return () => window.clearInterval(timer);
  }, [count, mode, hidden]);

  if (!current || hidden) return null;

  const hasWhatsapp = Boolean(current.whatsappPhone?.trim());
  const hasCall = Boolean(current.callPhone?.trim());
  const hasInstagram = Boolean(current.instagramUrl?.trim());
  const actionCount = [hasWhatsapp, hasCall, hasInstagram].filter(Boolean).length;

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null || count <= 1) return;
    const delta = e.changedTouches[0].clientX - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(delta) < 35) return;
    if (delta < 0) {
      setIndex((prev) => (prev + 1) % count);
    } else {
      setIndex((prev) => (prev - 1 + count) % count);
    }
  };

  const handleTrackClick = (adId: string) => {
    void incrementAdClickDb(adId);
  };

  // 1. Minimized floating pill button at bottom-left above the sheet
  if (mode === 'pill') {
    return (
      <button
        id="btn-ad-pill"
        type="button"
        onClick={() => setMode('center-manual')}
        style={{ bottom: `${bottomOffsetPx + 14}px` }}
        className="animate-fade-in fixed left-3 z-[440] flex h-11 items-center gap-2 rounded-2xl bg-white/95 px-3.5 text-[12px] font-bold text-[#111827] shadow-[0_6px_20px_rgba(17,24,39,0.16)] ring-1 ring-black/5 backdrop-blur-md transition-[bottom,transform] duration-200 hover:bg-[#ECFDF5] hover:text-[#059669] active:scale-95 sm:left-4"
      >
        <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-[#ECFDF5] text-[#10B981]">
          <Megaphone className="h-3.5 w-3.5" strokeWidth={2.3} />
        </span>
        <span>{t.adBadge}</span>
      </button>
    );
  }

  // 2. Center modal card (auto-collapses after 3s on initial open)
  return (
    <div
      className="animate-fade-in fixed inset-0 z-[620] flex items-center justify-center bg-[#111827]/45 p-4 backdrop-blur-[2px]"
      onClick={() => setMode('pill')}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        className="animate-sheet-up relative w-full max-w-sm overflow-hidden rounded-[26px] bg-white shadow-[0_20px_60px_rgba(17,24,39,0.3)] ring-1 ring-black/5"
      >
        {/* 3-second shrink progress bar on initial auto-show */}
        {mode === 'center-auto' && (
          <div className="h-1 w-full bg-[#ECFDF5]">
            <div
              className="h-full bg-[#10B981]"
              style={{
                animation: `adProgress ${AUTO_COLLAPSE_MS}ms linear forwards`,
              }}
            />
          </div>
        )}

        {/* Photo header */}
        <div className="relative h-48 w-full overflow-hidden bg-[#ECFDF5]">
          <img
            key={current.id}
            src={current.imageUrl}
            alt={current.title}
            className="animate-fade-in h-full w-full object-cover"
          />

          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#111827]/75 to-transparent" />

          {/* Corner badge */}
          <span className="absolute left-3 top-3 rounded-full bg-white/92 px-2.5 py-0.5 text-[10px] font-bold tracking-wide text-[#111827] shadow-sm backdrop-blur-sm">
            {t.adBadge}
          </span>

          {/* Close button */}
          <button
            type="button"
            onClick={() => setMode('pill')}
            aria-label={t.close}
            className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full bg-white/92 text-[#111827] shadow-sm backdrop-blur-sm transition hover:bg-white active:scale-95"
          >
            <X className="h-4 w-4" />
          </button>

          {/* Advertiser title */}
          <div className="absolute bottom-2.5 left-3.5 right-3.5 truncate text-[15px] font-extrabold text-white drop-shadow-sm">
            {current.title}
          </div>
        </div>

        {/* 3 Action buttons */}
        {actionCount > 0 && (
          <div
            className={`grid gap-2 p-3 ${
              actionCount === 3
                ? 'grid-cols-3'
                : actionCount === 2
                  ? 'grid-cols-2'
                  : 'grid-cols-1'
            }`}
          >
            {hasWhatsapp && current.whatsappPhone && (
              <a
                href={buildWhatsAppLink(current.whatsappPhone)}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => handleTrackClick(current.id)}
                className="flex h-11 items-center justify-center gap-1 rounded-2xl bg-[#ECFDF5] px-2 text-[12px] font-bold text-[#059669] transition hover:bg-[#D1FAE5] active:scale-[0.98]"
              >
                <MessageCircle className="h-4 w-4 shrink-0" />
                <span className="truncate">WhatsApp</span>
              </a>
            )}

            {hasCall && current.callPhone && (
              <a
                href={buildTelLink(current.callPhone)}
                onClick={() => handleTrackClick(current.id)}
                className="flex h-11 items-center justify-center gap-1 rounded-2xl bg-[#10B981] px-2 text-[12px] font-bold text-white transition hover:bg-[#059669] active:scale-[0.98]"
              >
                <Phone className="h-4 w-4 shrink-0" />
                <span className="truncate">{t.callBtn}</span>
              </a>
            )}

            {hasInstagram && current.instagramUrl && (
              <a
                href={normalizeInstagramUrl(current.instagramUrl)}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => handleTrackClick(current.id)}
                className="flex h-11 items-center justify-center gap-1 rounded-2xl bg-[#F3F4F6] px-2 text-[12px] font-bold text-[#111827] transition hover:bg-gray-200 active:scale-[0.98]"
              >
                <InstagramIcon className="h-4 w-4 shrink-0" />
                <span className="truncate">{t.adInstagram}</span>
              </a>
            )}
          </div>
        )}

        {/* Carousel dots */}
        {count > 1 && (
          <div className="flex items-center justify-center gap-1.5 pb-3">
            {ads.map((ad, i) => (
              <button
                key={ad.id}
                type="button"
                aria-label={`Banner ${i + 1}`}
                onClick={() => {
                  setIndex(i);
                  setMode('center-manual');
                }}
                className={`h-1.5 rounded-full transition-all ${
                  i === safeIndex ? 'w-5 bg-[#10B981]' : 'w-1.5 bg-gray-200'
                }`}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
