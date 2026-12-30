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
      className="animate-fade-in fixed inset-0 z-[720] flex items-end justify-center bg-[#0F1B24]/55 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="pwa-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="animate-sheet-up w-full max-w-md rounded-t-[28px] bg-white p-5 pb-safe shadow-[0_20px_60px_rgba(15,27,36,0.3)] sm:rounded-[28px] sm:p-6"
      >
        <div className="mb-4 flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <img
              src="/logo.png"
              alt={t.appName}
              className="h-12 w-12 shrink-0 rounded-full bg-white object-contain p-0.5 shadow-[0_4px_14px_rgba(15,27,36,0.12)] ring-1 ring-[#E2E8E2]"
            />
            <div>
              <h2
                id="pwa-modal-title"
                className="text-[18px] font-extrabold leading-tight text-[#0F1B24]"
              >
                {t.pwaModalTitle}
              </h2>
              <p className="mt-0.5 text-[12px] font-semibold text-[#367532]">
                {t.appName} · PWA
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={t.close}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#F0F4F0] text-gray-500 transition hover:bg-[#E2E8E2] hover:text-[#0F1B24]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="text-[13px] font-medium leading-relaxed text-gray-600">
          {t.pwaModalDesc}
        </p>

        {justInstalled ? (
          <div className="mt-4 flex items-start gap-2.5 rounded-2xl bg-[#EEF8ED] p-3.5 text-[13px] font-bold text-[#367532]">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />
            <span>{t.pwaInstalledHint}</span>
          </div>
        ) : deferredPrompt ? (
          <button
            id="btn-pwa-install-native"
            type="button"
            onClick={onPromptInstall}
            className="mt-4 flex h-13 w-full items-center justify-center gap-2 rounded-2xl bg-[#60B45A] text-[15px] font-extrabold text-white shadow-[0_8px_22px_rgba(96,180,90,0.34)] transition hover:bg-[#367532] active:scale-[0.98]"
          >
            <Download className="h-5 w-5" />
            <span>{t.pwaInstallNowBtn}</span>
          </button>
        ) : null}

        {/* Visual step-by-step instructions */}
        <div className="mt-4 space-y-2.5">
          {isIos ? (
            <div className="space-y-2.5 rounded-2xl border border-[#EAEFEA] bg-[#F6F9F6] p-3.5">
              <div className="text-[12px] font-extrabold uppercase tracking-wider text-[#367532]">
                {t.pwaIosTitle}
              </div>
              <div className="flex items-center gap-2.5 text-[13px] font-semibold text-[#0F1B24]">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-white text-[#60B45A] shadow-sm">
                  <Share className="h-4 w-4" />
                </span>
                <span>1. {t.pwaIosStep1}</span>
              </div>
              <div className="flex items-center gap-2.5 text-[13px] font-semibold text-[#0F1B24]">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-white text-[#60B45A] shadow-sm">
                  <PlusSquare className="h-4 w-4" />
                </span>
                <span>2. {t.pwaIosStep2}</span>
              </div>
              <div className="flex items-center gap-2.5 text-[13px] font-semibold text-[#0F1B24]">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-[#60B45A] text-white shadow-sm">
                  <Smartphone className="h-4 w-4" />
                </span>
                <span>3. {t.pwaIosStep3}</span>
              </div>
            </div>
          ) : (
            <div className="space-y-2.5 rounded-2xl border border-[#EAEFEA] bg-[#F6F9F6] p-3.5">
              <div className="text-[12px] font-extrabold uppercase tracking-wider text-[#367532]">
                {t.pwaAndroidTitle}
              </div>
              <div className="flex items-center gap-2.5 text-[13px] font-semibold text-[#0F1B24]">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-white text-[#60B45A] shadow-sm">
                  <MoreVertical className="h-4 w-4" />
                </span>
                <span>1. {t.pwaAndroidStep1}</span>
              </div>
              <div className="flex items-center gap-2.5 text-[13px] font-semibold text-[#0F1B24]">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-white text-[#60B45A] shadow-sm">
                  <Download className="h-4 w-4" />
                </span>
                <span>2. {t.pwaAndroidStep2}</span>
              </div>
              <div className="flex items-center gap-2.5 text-[13px] font-semibold text-[#0F1B24]">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-[#60B45A] text-white shadow-sm">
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
          className="mt-4 h-11 w-full rounded-2xl border border-[#E2E8E2] bg-white text-[13px] font-bold text-gray-600 transition hover:bg-[#F6F9F6]"
        >
          {t.pwaJustViewMap}
        </button>
      </div>
    </div>
  );
}
