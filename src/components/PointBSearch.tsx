import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Crosshair,
  Loader2,
  MapPin,
  Plus,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { TRANSLATIONS } from '../i18n/translations';
import {
  getPlaceName,
  isDuplicatePlace,
  searchLocalPlaces,
  searchNominatimTurkestan,
} from '../services/placesService';
import type { Language, Place } from '../types/taxi';

interface PointBSearchProps {
  lang: Language;
  places: Place[];
  value: string;
  selectedPlace: Place | null;
  onInputChange: (val: string) => void;
  onSelectPlace: (place: Place) => void;
  onAddCustomPlace: (name: string) => void;
  onPickOnMap: () => void;
  onFocusChange: (focused: boolean) => void;
}

export function PointBSearch({
  lang,
  places,
  value,
  selectedPlace,
  onInputChange,
  onSelectPlace,
  onAddCustomPlace,
  onPickOnMap,
  onFocusChange,
}: PointBSearchProps) {
  const t = TRANSLATIONS[lang];
  const [isOpen, setIsOpen] = useState(false);
  const [osmResults, setOsmResults] = useState<Place[]>([]);
  const [isLoadingOsm, setIsLoadingOsm] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const wrapperRef = useRef<HTMLDivElement | null>(null);

  // Instant matches from popular / crowd-sourced local database
  const localMatches = useMemo(() => {
    if (!value.trim()) return places;
    return searchLocalPlaces(places, value);
  }, [places, value]);

  const showCustomOption = useMemo(() => {
    const trimmed = value.trim();
    if (trimmed.length < 2) return false;
    return !isDuplicatePlace(places, trimmed);
  }, [places, value]);

  // Debounced Nominatim search bounded to Turkestan region
  useEffect(() => {
    if (!isOpen) return;
    const q = value.trim();
    if (q.length < 2) {
      setOsmResults([]);
      setIsLoadingOsm(false);
      return;
    }

    const controller = new AbortController();
    setIsLoadingOsm(true);

    const timer = window.setTimeout(async () => {
      try {
        const res = await searchNominatimTurkestan(q, lang, controller.signal);
        setOsmResults(res);
      } catch {
        if (!controller.signal.aborted) {
          setOsmResults([]);
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsLoadingOsm(false);
        }
      }
    }, 360);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [value, lang, isOpen]);

  // Close dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent | TouchEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setIsOpen(false);
        onFocusChange(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('touchstart', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
    };
  }, [onFocusChange]);

  const handleOpen = () => {
    setIsOpen(true);
    onFocusChange(true);
  };

  const handleSelect = (place: Place) => {
    onSelectPlace(place);
    setIsOpen(false);
    onFocusChange(false);
    inputRef.current?.blur();
  };

  const handleAddCustom = () => {
    const trimmed = value.trim();
    if (!trimmed) return;
    onAddCustomPlace(trimmed);
    setIsOpen(false);
    onFocusChange(false);
    inputRef.current?.blur();
  };

  const handleClear = () => {
    onInputChange('');
    setOsmResults([]);
    inputRef.current?.focus();
    handleOpen();
  };

  const getAreaBadge = (place: Place) => {
    if (place.area === 'shornak') return t.areaShornak;
    if (place.area === 'turkestan') return t.areaTurkestan;
    return null;
  };

  return (
    <div ref={wrapperRef} className="relative">
      {/* Input box */}
      <div
        className={`flex items-center gap-2.5 rounded-2xl border bg-[#F9FAFB] px-3 py-2.5 transition ${
          isOpen
            ? 'border-[#10B981] bg-white ring-4 ring-[#10B981]/12'
            : selectedPlace
              ? 'border-[#10B981]/40 bg-white'
              : 'border-gray-200 hover:border-gray-300'
        }`}
      >
        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#111827] text-white">
          <span className="h-2 w-2 rounded-[2px] bg-white" />
        </span>

        <input
          id="input-point-b"
          ref={inputRef}
          type="text"
          value={value}
          onFocus={handleOpen}
          onChange={(e) => {
            onInputChange(e.target.value);
            if (!isOpen) handleOpen();
          }}
          placeholder={t.toPlaceholder}
          autoComplete="off"
          className="min-w-0 flex-1 bg-transparent text-[15px] font-semibold text-[#111827] placeholder:font-medium placeholder:text-gray-400 focus:outline-none"
        />

        {value ? (
          <button
            type="button"
            onClick={handleClear}
            aria-label={t.clear}
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-gray-400 transition hover:bg-gray-100 hover:text-[#111827]"
          >
            <X className="h-4 w-4" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => {
              setIsOpen(false);
              onFocusChange(false);
              onPickOnMap();
            }}
            title={t.pickOnMap}
            aria-label={t.pickOnMap}
            className="flex h-8 shrink-0 items-center gap-1 rounded-xl bg-white px-2.5 text-[12px] font-semibold text-[#059669] shadow-sm ring-1 ring-gray-200 transition hover:bg-[#ECFDF5]"
          >
            <Crosshair className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{t.pickOnMap}</span>
          </button>
        )}
      </div>

      {/* Autocomplete dropdown panel */}
      {isOpen && (
        <div className="mt-2 max-h-[300px] overflow-y-auto rounded-2xl border border-gray-100 bg-white p-1.5 shadow-[0_14px_40px_rgba(17,24,39,0.16)]">
          {/* Custom new place option when typing */}
          {showCustomOption && (
            <button
              type="button"
              onClick={handleAddCustom}
              className="mb-1 flex w-full items-center gap-2.5 rounded-xl bg-[#ECFDF5] px-3 py-2 text-left transition hover:bg-[#D1FAE5] active:scale-[0.99]"
            >
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#10B981] text-white shadow-sm">
                <Plus className="h-4 w-4" strokeWidth={2.5} />
              </span>
              <div className="min-w-0 flex-1">
                <div className="truncate text-[14px] font-bold text-[#059669]">
                  {value.trim()}
                </div>
                <div className="flex items-center gap-1 text-[11px] font-medium text-[#059669]/85">
                  <Sparkles className="h-3 w-3 shrink-0" />
                  <span>{t.searchAddCustom} · {t.searchCustomHint}</span>
                </div>
              </div>
            </button>
          )}

          {/* Pick on map row */}
          <button
            type="button"
            onClick={() => {
              setIsOpen(false);
              onFocusChange(false);
              onPickOnMap();
            }}
            className="mb-1 flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left transition hover:bg-gray-50 active:scale-[0.99]"
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gray-100 text-[#111827]">
              <Crosshair className="h-4 w-4" />
            </span>
            <span className="text-[13px] font-semibold text-[#111827]">
              {t.pickOnMap}
            </span>
          </button>

          {/* Local / Popular places matches */}
          {localMatches.length > 0 && (
            <div className="pt-1">
              <div className="px-3 pb-1 text-[11px] font-bold uppercase tracking-wider text-gray-400">
                {t.searchPopularTitle}
              </div>
              {localMatches.map((place) => {
                const name = getPlaceName(place, lang);
                const areaBadge = getAreaBadge(place);
                const showAreaBadge =
                  areaBadge && !name.toLowerCase().includes(areaBadge.toLowerCase());
                return (
                  <button
                    key={place.id}
                    type="button"
                    onClick={() => handleSelect(place)}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left transition hover:bg-[#ECFDF5]/60 active:scale-[0.99]"
                  >
                    <span
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
                        place.area === 'turkestan'
                          ? 'bg-[#111827] text-white'
                          : 'bg-[#ECFDF5] text-[#059669]'
                      }`}
                    >
                      <MapPin className="h-4 w-4" strokeWidth={2.2} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="text-[14px] font-semibold text-[#111827]">
                        {name}
                      </div>
                      {place.address && (
                        <div className="truncate text-[11px] text-gray-400">
                          {place.address}
                        </div>
                      )}
                    </div>
                    {place.isCustom ? (
                      <span className="shrink-0 rounded-lg bg-[#ECFDF5] px-2 py-0.5 text-[10px] font-bold text-[#059669]">
                        {t.searchSavedBadge}
                      </span>
                    ) : showAreaBadge ? (
                      <span className="shrink-0 rounded-lg bg-gray-100 px-2 py-0.5 text-[10px] font-semibold text-gray-500">
                        {areaBadge}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          )}

          {/* Nominatim OSM results (Turkestan region) */}
          {value.trim().length >= 2 && (
            <div className="mt-1 border-t border-gray-100 pt-2">
              <div className="flex items-center justify-between px-3 pb-1">
                <span className="text-[11px] font-bold uppercase tracking-wider text-gray-400">
                  {t.searchOsmTitle}
                </span>
                {isLoadingOsm && (
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-[#10B981]" />
                )}
              </div>

              {osmResults.length > 0 ? (
                osmResults.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelect(item)}
                    className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left transition hover:bg-gray-50 active:scale-[0.99]"
                  >
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gray-100 text-gray-500">
                      <Search className="h-3.5 w-3.5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[13px] font-semibold text-[#111827]">
                        {getPlaceName(item, lang)}
                      </div>
                      {item.address && (
                        <div className="truncate text-[11px] text-gray-400">
                          {item.address}
                        </div>
                      )}
                    </div>
                  </button>
                ))
              ) : !isLoadingOsm && localMatches.length === 0 ? (
                <div className="px-3 py-3 text-center text-[12px] text-gray-400">
                  {t.searchEmpty}
                </div>
              ) : null}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
