import { Car, Minus, Plus, RotateCcw } from 'lucide-react';
import { PRICING_CONFIG } from '../config/pricing';
import { formatPrice, TRANSLATIONS } from '../i18n/translations';
import type { Language, RideFormat } from '../types/taxi';

interface RideOptionsProps {
  lang: Language;
  format: RideFormat;
  priceInput: string;
  recommendedPrice: number | null;
  isPriceCustom: boolean;
  villageOnlyFullCabin?: boolean;
  onFormatChange: (fmt: RideFormat) => void;
  onPriceChange: (raw: string) => void;
  onResetPrice: () => void;
}

const SEAT_OPTIONS: (1 | 2 | 3 | 4)[] = [1, 2, 3, 4];
const PRICE_STEP = 50;

export function RideOptions({
  lang,
  format,
  priceInput,
  recommendedPrice,
  isPriceCustom,
  villageOnlyFullCabin = false,
  onFormatChange,
  onPriceChange,
  onResetPrice,
}: RideOptionsProps) {
  const t = TRANSLATIONS[lang];

  const numericCurrent = Number(priceInput);
  const hasValidPrice = Number.isFinite(numericCurrent) && numericCurrent > 0;

  const handleStepPrice = (delta: number) => {
    const base = hasValidPrice ? numericCurrent : 500;
    const next = Math.max(
      PRICING_CONFIG.minPrice,
      Math.min(PRICING_CONFIG.maxPrice, base + delta)
    );
    onPriceChange(String(next));
  };

  return (
    <div className="space-y-2.5">
      {/* Yandex Go-style clean tariff / seat strip */}
      {villageOnlyFullCabin ? (
        <div className="flex items-center justify-between gap-2 rounded-2xl bg-[#F4F4F5] px-3.5 py-2.5">
          <span className="inline-flex items-center gap-2 text-[13px] font-bold text-[#141414]">
            <Car className="h-4 w-4 text-[#60B45A]" strokeWidth={2.2} />
            <span>{t.fullCabin}</span>
          </span>
          <span className="text-[11px] font-semibold text-[#71717A]">
            {t.villageOnlyFullCabin}
          </span>
        </div>
      ) : (
        <div className="flex items-center gap-1.5">
          {SEAT_OPTIONS.map((count) => {
            const active = format === count;
            return (
              <button
                key={count}
                id={`btn-seat-${count}`}
                type="button"
                onClick={() => onFormatChange(count)}
                className={`flex h-10 shrink-0 items-center justify-center rounded-2xl text-[13px] font-bold transition active:scale-95 ${
                  count === 1 ? 'px-3 whitespace-nowrap' : 'w-10'
                } ${
                  active
                    ? 'bg-[#141414] text-white shadow-[0_3px_10px_rgba(20,20,20,0.18)]'
                    : 'bg-[#F4F4F5] text-[#141414] hover:bg-[#E4E4E7]'
                }`}
              >
                {count === 1 ? t.seatOne : count}
              </button>
            );
          })}

          <button
            id="btn-seat-full"
            type="button"
            onClick={() => onFormatChange('full')}
            className={`flex h-10 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-2xl px-3 text-[12px] font-bold whitespace-nowrap transition active:scale-95 ${
              format === 'full'
                ? 'bg-[#141414] text-white shadow-[0_3px_10px_rgba(20,20,20,0.18)]'
                : 'bg-[#F4F4F5] text-[#141414] hover:bg-[#E4E4E7]'
            }`}
          >
            <Car className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{t.fullCabin}</span>
          </button>
        </div>
      )}

      {/* Minimalist price bar with -50 / +50 stepper buttons */}
      <div className="rounded-2xl bg-[#F4F4F5] px-3 py-2.5 transition focus-within:bg-white focus-within:ring-2 focus-within:ring-[#141414]">
        <div className="mb-1.5 flex items-center justify-between gap-2 px-0.5">
          <span className="text-[11px] font-bold text-[#71717A]">
            {recommendedPrice === null
              ? t.enterOwnPriceLabel
              : isPriceCustom
                ? t.customPriceNote
                : t.recommendedPriceLabel}
          </span>

          {recommendedPrice !== null && isPriceCustom ? (
            <button
              type="button"
              onClick={onResetPrice}
              className="inline-flex items-center gap-1 text-[11px] font-bold text-[#367532] transition hover:underline"
            >
              <RotateCcw className="h-3 w-3" />
              <span>{formatPrice(recommendedPrice)}</span>
            </button>
          ) : (
            <span className="text-[11px] font-semibold text-[#A1A1AA]">
              {recommendedPrice !== null
                ? formatPrice(recommendedPrice)
                : t.enterOwnPriceHint}
            </span>
          )}
        </div>

        <div className="flex items-center justify-between gap-2">
          <button
            id="btn-price-minus"
            type="button"
            onClick={() => handleStepPrice(-PRICE_STEP)}
            disabled={hasValidPrice && numericCurrent <= PRICING_CONFIG.minPrice}
            aria-label="-50 ₸"
            className="flex h-10 w-14 shrink-0 items-center justify-center gap-0.5 rounded-xl bg-white text-[13px] font-extrabold text-[#141414] shadow-[0_1px_4px_rgba(0,0,0,0.06)] transition hover:bg-[#ECECEE] active:scale-95 disabled:opacity-35"
          >
            <Minus className="h-3.5 w-3.5" />
            <span>50</span>
          </button>

          <div className="flex min-w-0 flex-1 items-baseline justify-center gap-1">
            <input
              id="input-price"
              type="number"
              inputMode="numeric"
              min={100}
              max={100000}
              step={50}
              value={priceInput}
              placeholder={recommendedPrice === null ? '500' : undefined}
              onChange={(e) => {
                const cleaned = e.target.value.replace(/[^\d]/g, '').slice(0, 6);
                onPriceChange(cleaned);
              }}
              aria-label={t.priceLabel}
              className="w-[96px] bg-transparent text-center text-[25px] font-extrabold tracking-[-0.03em] text-[#141414] placeholder:text-[#A1A1AA] focus:outline-none"
            />
            <span className="text-[19px] font-extrabold text-[#60B45A]">₸</span>
          </div>

          <button
            id="btn-price-plus"
            type="button"
            onClick={() => handleStepPrice(PRICE_STEP)}
            disabled={hasValidPrice && numericCurrent >= PRICING_CONFIG.maxPrice}
            aria-label="+50 ₸"
            className="flex h-10 w-14 shrink-0 items-center justify-center gap-0.5 rounded-xl bg-white text-[13px] font-extrabold text-[#367532] shadow-[0_1px_4px_rgba(0,0,0,0.06)] ring-1 ring-[#C9E3C6] transition hover:bg-[#EEF7ED] active:scale-95 disabled:opacity-35"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>50</span>
          </button>
        </div>
      </div>
    </div>
  );
}
