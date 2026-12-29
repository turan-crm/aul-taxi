import { useEffect, useRef, useState } from 'react';
import { MessageCircle, Phone } from 'lucide-react';
import { InstagramIcon } from './InstagramIcon';
import { TRANSLATIONS } from '../i18n/translations';
import { incrementAdClickDb } from '../services/supabaseApi';
import type { AdBannerItem, Language } from '../types/taxi';
import {
  buildTelLink,
  buildWhatsAppLink,
  normalizeInstagramUrl,
} from '../utils/links';

interface AdBannerProps {
  lang: Language;
  ads: AdBannerItem[];
}

const AUTO_SLIDE_MS = 7000;

export function AdBanner({ lang, ads }: AdBannerProps) {
  const t = TRANSLATIONS[lang];
  const [index, setIndex] = useState(0);
  const touchStartX = useRef<number | null>(null);

  const count = ads.length;
  const safeIndex = count > 0 ? index % count : 0;
  const current = count > 0 ? ads[safeIndex] : null;

  // Auto-advance carousel every 7 seconds when multiple banners exist
  useEffect(() => {
    if (count <= 1) return;
    const timer = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % count);
    }, AUTO_SLIDE_MS);
    return () => window.clearInterval(timer);
  }, [count]);

  if (!current) return null;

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

  return (
    <div
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      className="mt-3 overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-[0_6px_20px_rgba(17,24,39,0.08)]"
    >
      {/* Top photo with rounded corners & neat badge */}
      <div className="relative h-36 w-full overflow-hidden bg-[#ECFDF5] sm:h-40">
        <img
          key={current.id}
          src={current.imageUrl}
          alt={current.title}
          loading="lazy"
          className="animate-fade-in h-full w-full object-cover"
        />

        {/* Subtle bottom gradient for advertiser title legibility */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-[#111827]/70 to-transparent" />

        {/* Corner «Жарнама / Реклама» badge */}
        <span className="absolute right-2.5 top-2.5 rounded-full bg-white/92 px-2.5 py-0.5 text-[10px] font-bold tracking-wide text-[#111827] shadow-sm backdrop-blur-sm">
          {t.adBadge}
        </span>

        {/* Advertiser title */}
        <div className="absolute bottom-2 left-3 right-3 truncate text-[13px] font-extrabold text-white drop-shadow-sm">
          {current.title}
        </div>
      </div>

      {/* Action buttons row (only shows buttons for filled fields) */}
      {actionCount > 0 && (
        <div
          className={`grid gap-1.5 p-2 ${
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
              className="flex h-10 items-center justify-center gap-1 rounded-xl bg-[#ECFDF5] px-2 text-[12px] font-bold text-[#059669] transition hover:bg-[#D1FAE5] active:scale-[0.98]"
            >
              <MessageCircle className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">WhatsApp</span>
            </a>
          )}

          {hasCall && current.callPhone && (
            <a
              href={buildTelLink(current.callPhone)}
              onClick={() => handleTrackClick(current.id)}
              className="flex h-10 items-center justify-center gap-1 rounded-xl bg-[#10B981] px-2 text-[12px] font-bold text-white transition hover:bg-[#059669] active:scale-[0.98]"
            >
              <Phone className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{t.callBtn}</span>
            </a>
          )}

          {hasInstagram && current.instagramUrl && (
            <a
              href={normalizeInstagramUrl(current.instagramUrl)}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => handleTrackClick(current.id)}
              className="flex h-10 items-center justify-center gap-1 rounded-xl bg-[#F3F4F6] px-2 text-[12px] font-bold text-[#111827] transition hover:bg-gray-200 active:scale-[0.98]"
            >
              <InstagramIcon className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{t.adInstagram}</span>
            </a>
          )}
        </div>
      )}

      {/* Minimal carousel dots indicator */}
      {count > 1 && (
        <div className="flex items-center justify-center gap-1.5 pb-2 pt-0.5">
          {ads.map((ad, i) => (
            <button
              key={ad.id}
              type="button"
              aria-label={`Banner ${i + 1}`}
              onClick={() => setIndex(i)}
              className={`h-1.5 rounded-full transition-all ${
                i === safeIndex ? 'w-5 bg-[#10B981]' : 'w-1.5 bg-gray-200'
              }`}
            />
          ))}
        </div>
      )}
    </div>
  );
}
