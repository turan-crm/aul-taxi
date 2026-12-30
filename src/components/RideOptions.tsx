import { Car, Minus, Plus, RotateCcw, Users } from 'lucide-react';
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
    <div className="space-y-3">
      {/* Format selector: village mode = full cabin only; district mode = 1, 2, 3, 4 + full cabin */}
      {villageOnlyFullCabin ? (
        <div className="flex items-center justify-between gap-2 rounded-2xl border border-[#CBE6C7] bg-[#EEF8ED] px-3.5 py-2.5 text-[12px] font-bold text-[#367532]">
          <span className="inline-flex items-center gap-2">
            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-[#60B45A] text-white">
              <Car className="h-3.5 w-3.5 shrink-0" />
            </span>
            <span>{t.fullCabin}</span>
          </span>
          <span className="text-[11px] font-semibold text-[#367532]/80">
            {t.villageOnlyFullCabin}
          </span>
        </div>
      ) : (
        <div>
          <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.06em] text-[#6B7882]">
            <Users className="h-3.5 w-3.5 text-[#60B45A]" />
            <span>{t.formatLabel}</span>
          </div>

          <div className="flex items-center gap-1.5 rounded-2xl bg-[#F3F6F3] p-1 border border-[#E2E8E2]">
            {SEAT_OPTIONS.map((count) => {
              const active = format === count;
              return (
                <button
                  key={count}
                  id={`btn-seat-${count}`}
                  type="button"
                  onClick={() => onFormatChange(count)}
                  className={`flex h-9 shrink-0 items-center justify-center rounded-xl text-[13px] font-extrabold transition active:scale-95 ${
                    count === 1 ? 'px-2.5 whitespace-nowrap' : 'w-9'
                  } ${
                    active
                      ? 'brand-btn'
                      : 'text-[#0F1B24] hover:bg-white/80'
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
              className={`flex h-9 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-xl px-2.5 text-[12px] font-extrabold whitespace-nowrap transition active:scale-95 ${
                format === 'full'
                  ? 'ink-btn'
                  : 'text-[#0F1B24] hover:bg-white/80'
              }`}
            >
              <Car className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{t.fullCabin}</span>
            </button>
          </div>
        </div>
      )}

      {/* Editable Price field with -50 / +50 stepper buttons */}
      <div className="rounded-[22px] border border-[#E2E8E2] bg-gradient-to-b from-[#F7FAF7] to-[#FFFFFF] px-3.5 py-3 shadow-[0_4px_16px_rgba(15,27,36,0.04)] transition focus-within:border-[#60B45A] focus-within:ring-4 focus-within:ring-[#60B45A]/15">
        <div className="mb-2.5 flex items-center justify-between gap-2">
          {recommendedPrice === null ? (
            <span className="inline-flex items-center rounded-full bg-[#EEF8ED] px-2.5 py-0.5 text-[11px] font-bold text-[#367532] ring-1 ring-[#CBE6C7]">
              {t.enterOwnPriceLabel}
            </span>
          ) : (
            <span className="inline-flex items-center rounded-full bg-[#EEF8ED] px-2.5 py-0.5 text-[11px] font-bold text-[#367532] ring-1 ring-[#CBE6C7]">
              {isPriceCustom ? t.customPriceNote : t.recommendedPriceLabel}
            </span>
          )}

          {recommendedPrice !== null && isPriceCustom ? (
            <button
              type="button"
              onClick={onResetPrice}
              className="inline-flex items-center gap-1 text-[11px] font-bold text-[#367532] transition hover:underline"
            >
              <RotateCcw className="h-3 w-3" />
              <span>
                {t.resetPrice} ({formatPrice(recommendedPrice)})
              </span>
            </button>
          ) : (
            <span className="text-[11px] font-semibold text-[#5B6770]">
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
            className="flex h-11 w-[60px] shrink-0 items-center justify-center gap-0.5 rounded-full border border-[#DCE5DB] bg-white text-[13px] font-extrabold text-[#0F1B24] shadow-[0_2px_8px_rgba(15,27,36,0.06)] transition hover:bg-[#F3F6F3] active:scale-95 disabled:opacity-40"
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
              className="w-[96px] bg-transparent text-center text-[27px] font-extrabold tracking-[-0.03em] text-[#0F1B24] placeholder:text-[#C5CFC8] focus:outline-none"
            />
            <span className="text-[21px] font-extrabold text-[#60B45A]">₸</span>
          </div>

          <button
            id="btn-price-plus"
            type="button"
            onClick={() => handleStepPrice(PRICE_STEP)}
            disabled={hasValidPrice && numericCurrent >= PRICING_CONFIG.maxPrice}
            aria-label="+50 ₸"
            className="flex h-11 w-[60px] shrink-0 items-center justify-center gap-0.5 rounded-full border border-[#CBE6C7] bg-[#EEF8ED] text-[13px] font-extrabold text-[#367532] shadow-[0_2px_8px_rgba(96,180,90,0.16)] transition hover:bg-[#DFF2DC] active:scale-95 disabled:opacity-40"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>50</span>
          </button>
        </div>
      </div>
    </div>
  );
}
