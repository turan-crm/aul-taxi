import {
  CheckCircle2,
  Download,
  MoreVertical,
  PlusSquare,
  Share,
  Smartphone,
  X,
} from 'lucide-react';
import { TRANSLATIONS } from '../i18n/translations';
import type { Language } from '../types/taxi';
import {
  detectMobilePlatform,
  type BeforeInstallPromptEvent,
} from '../utils/pwa';

interface InstallPwaModalProps {
  isOpen: boolean;
  lang: Language;
  deferredPrompt: BeforeInstallPromptEvent | null;
  justInstalled: boolean;
  onPromptInstall: () => Promise<void>;
  onClose: () => void;
}

export function InstallPwaModal({
  isOpen,
  lang,
  deferredPrompt,
  justInstalled,
  onPromptInstall,
  onClose,
}: InstallPwaModalProps) {
  if (!isOpen) return null;

  const t = TRANSLATIONS[lang];
  const platform = detectMobilePlatform();
  const isIos = platform === 'ios';

  return (
    <div
      className="animate-fade-in fixed inset-0 z-[720] flex items-end justify-center bg-[#111827]/55 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="pwa-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="animate-sheet-up w-full max-w-md rounded-t-[28px] bg-white p-5 pb-safe shadow-[0_20px_60px_rgba(17,24,39,0.3)] sm:rounded-[28px] sm:p-6"
      >
        <div className="mb-4 flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#ECFDF5] text-[#10B981]">
              <Smartphone className="h-6 w-6" strokeWidth={2.2} />
            </span>
            <div>
              <h2
                id="pwa-modal-title"
                className="text-[18px] font-extrabold leading-tight text-[#111827]"
              >
                {t.pwaModalTitle}
              </h2>
              <p className="mt-0.5 text-[12px] font-semibold text-[#059669]">
                {t.appName} · PWA
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={t.close}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gray-100 text-gray-500 transition hover:bg-gray-200 hover:text-[#111827]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="text-[13px] font-medium leading-relaxed text-gray-600">
          {t.pwaModalDesc}
        </p>

        {justInstalled ? (
          <div className="mt-4 flex items-start gap-2.5 rounded-2xl bg-[#ECFDF5] p-3.5 text-[13px] font-bold text-[#059669]">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />
            <span>{t.pwaInstalledHint}</span>
          </div>
        ) : deferredPrompt ? (
          <button
            id="btn-pwa-install-native"
            type="button"
            onClick={onPromptInstall}
            className="mt-4 flex h-13 w-full items-center justify-center gap-2 rounded-2xl bg-[#10B981] text-[15px] font-extrabold text-white shadow-[0_8px_22px_rgba(16,185,129,0.34)] transition hover:bg-[#059669] active:scale-[0.98]"
          >
            <Download className="h-5 w-5" />
            <span>{t.pwaInstallNowBtn}</span>
          </button>
        ) : null}

        {/* Visual step-by-step instructions */}
        <div className="mt-4 space-y-2.5">
          {isIos ? (
            <div className="space-y-2.5 rounded-2xl border border-gray-100 bg-[#F9FAFB] p-3.5">
              <div className="text-[12px] font-extrabold uppercase tracking-wider text-[#059669]">
                {t.pwaIosTitle}
              </div>
              <div className="flex items-center gap-2.5 text-[13px] font-semibold text-[#111827]">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-white text-[#10B981] shadow-sm">
                  <Share className="h-4 w-4" />
                </span>
                <span>1. {t.pwaIosStep1}</span>
              </div>
              <div className="flex items-center gap-2.5 text-[13px] font-semibold text-[#111827]">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-white text-[#10B981] shadow-sm">
                  <PlusSquare className="h-4 w-4" />
                </span>
                <span>2. {t.pwaIosStep2}</span>
              </div>
              <div className="flex items-center gap-2.5 text-[13px] font-semibold text-[#111827]">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-[#10B981] text-white shadow-sm">
                  <Smartphone className="h-4 w-4" />
                </span>
                <span>3. {t.pwaIosStep3}</span>
              </div>
            </div>
          ) : (
            <div className="space-y-2.5 rounded-2xl border border-gray-100 bg-[#F9FAFB] p-3.5">
              <div className="text-[12px] font-extrabold uppercase tracking-wider text-[#059669]">
                {t.pwaAndroidTitle}
              </div>
              <div className="flex items-center gap-2.5 text-[13px] font-semibold text-[#111827]">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-white text-[#10B981] shadow-sm">
                  <MoreVertical className="h-4 w-4" />
                </span>
                <span>1. {t.pwaAndroidStep1}</span>
              </div>
              <div className="flex items-center gap-2.5 text-[13px] font-semibold text-[#111827]">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-white text-[#10B981] shadow-sm">
                  <Download className="h-4 w-4" />
                </span>
                <span>2. {t.pwaAndroidStep2}</span>
              </div>
              <div className="flex items-center gap-2.5 text-[13px] font-semibold text-[#111827]">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-[#10B981] text-white shadow-sm">
                  <Smartphone className="h-4 w-4" />
                </span>
                <span>3. {t.pwaAndroidStep3}</span>
              </div>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mt-4 h-11 w-full rounded-2xl border border-gray-200 bg-white text-[13px] font-bold text-gray-600 transition hover:bg-gray-50"
        >
          {t.pwaJustViewMap}
        </button>
      </div>
    </div>
  );
}
