import { RotateCcw, Users, Car } from 'lucide-react';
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

  return (
    <div className="space-y-3">
      {/* Format selector: village mode = full cabin only; district mode = 1, 2, 3, 4 + full cabin */}
      {villageOnlyFullCabin ? (
        <div className="flex items-center justify-between gap-2 rounded-xl bg-[#ECFDF5] px-3 py-2 text-[12px] font-bold text-[#059669]">
          <span className="inline-flex items-center gap-1.5">
            <Car className="h-4 w-4 shrink-0" />
            <span>{t.fullCabin}</span>
          </span>
          <span className="text-[11px] font-semibold text-[#059669]/80">
            {t.villageOnlyFullCabin}
          </span>
        </div>
      ) : (
        <div>
          <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-gray-400">
            <Users className="h-3.5 w-3.5" />
            <span>{t.formatLabel}</span>
          </div>

          <div className="flex items-center gap-1.5">
            {SEAT_OPTIONS.map((count) => {
              const active = format === count;
              return (
                <button
                  key={count}
                  id={`btn-seat-${count}`}
                  type="button"
                  onClick={() => onFormatChange(count)}
                  className={`flex h-10 shrink-0 items-center justify-center rounded-xl text-[13px] font-bold transition active:scale-95 ${
                    count === 1 ? 'px-2.5 whitespace-nowrap' : 'w-9'
                  } ${
                    active
                      ? 'bg-[#10B981] text-white shadow-[0_4px_12px_rgba(16,185,129,0.28)]'
                      : 'bg-[#F3F4F6] text-[#111827] hover:bg-gray-200/80'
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
              className={`flex h-10 min-w-0 flex-1 items-center justify-center gap-1 rounded-xl px-2.5 text-[12px] font-bold whitespace-nowrap transition active:scale-95 ${
                format === 'full'
                  ? 'bg-[#111827] text-white shadow-[0_4px_12px_rgba(17,24,39,0.22)]'
                  : 'bg-[#F3F4F6] text-[#111827] hover:bg-gray-200/80'
              }`}
            >
              <Car className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{t.fullCabin}</span>
            </button>
          </div>
        </div>
      )}

      {/* Editable Price field + Recommended / Custom badge (NO payment selector!) */}
      <div className="flex items-center gap-3 rounded-2xl border border-gray-200 bg-[#F9FAFB] px-3.5 py-2.5 transition focus-within:border-[#10B981] focus-within:bg-white focus-within:ring-4 focus-within:ring-[#10B981]/12">
        <div className="flex items-baseline gap-1">
          <input
            id="input-price"
            type="number"
            inputMode="numeric"
            min={100}
            max={100000}
            step={50}
            value={priceInput}
            placeholder={recommendedPrice === null ? '1000' : undefined}
            onChange={(e) => {
              const cleaned = e.target.value.replace(/[^\d]/g, '').slice(0, 6);
              onPriceChange(cleaned);
            }}
            aria-label={t.priceLabel}
            className="w-[86px] bg-transparent text-[22px] font-extrabold tracking-tight text-[#111827] placeholder:text-gray-300 focus:outline-none"
          />
          <span className="text-[19px] font-bold text-[#10B981]">₸</span>
        </div>

        <div className="h-8 w-px bg-gray-200" />

        <div className="min-w-0 flex-1">
          {recommendedPrice === null ? (
            <>
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="inline-flex items-center rounded-lg bg-[#ECFDF5] px-2 py-0.5 text-[11px] font-bold text-[#059669]">
                  {t.enterOwnPriceLabel}
                </span>
              </div>
              <div className="mt-0.5 text-[11px] font-medium text-gray-500">
                {t.enterOwnPriceHint}
              </div>
            </>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="inline-flex items-center rounded-lg bg-[#ECFDF5] px-2 py-0.5 text-[11px] font-bold text-[#059669]">
                  {isPriceCustom ? t.customPriceNote : t.recommendedPriceLabel}
                </span>
              </div>

              {isPriceCustom ? (
                <button
                  type="button"
                  onClick={onResetPrice}
                  className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-[#059669] transition hover:underline"
                >
                  <RotateCcw className="h-3 w-3" />
                  <span>
                    {t.resetPrice} ({formatPrice(recommendedPrice)})
                  </span>
                </button>
              ) : (
                <div className="mt-0.5 text-[11px] font-medium text-gray-500">
                  {formatPrice(recommendedPrice)}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
