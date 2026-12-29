import {
  CarFront,
  CheckCircle2,
  Clock,
  MapPin,
  MessageCircle,
  MessageSquareText,
  Phone,
  Radio,
  Route,
  XCircle,
} from 'lucide-react';
import {
  formatDuration,
  formatOrderStatus,
  formatPrice,
  formatRideFormat,
  TRANSLATIONS,
} from '../i18n/translations';
import type { AdBannerItem, Language, RouteInfo, TripOrder } from '../types/taxi';
import { buildTelLink, buildWhatsAppLink } from '../utils/links';
import { AdBanner } from './AdBanner';

interface ActiveOrderCardProps {
  lang: Language;
  order: TripOrder;
  ads?: AdBannerItem[];
  driverRoute?: RouteInfo | null;
  hasLiveGps?: boolean;
  unreadChatCount?: number;
  onOpenChat: () => void;
  onCancel: () => void;
  onNewOrder: () => void;
}

export function ActiveOrderCard({
  lang,
  order,
  ads = [],
  driverRoute = null,
  hasLiveGps = false,
  unreadChatCount = 0,
  onOpenChat,
  onCancel,
  onNewOrder,
}: ActiveOrderCardProps) {
  const t = TRANSLATIONS[lang];
  const isSearching = order.status === 'searching';
  const isCancelled = order.status === 'cancelled';
  const isCompleted = order.status === 'completed';
  const isFinished = isCancelled || isCompleted;
  const canCancel =
    order.status === 'searching' ||
    order.status === 'accepted' ||
    order.status === 'arrived';
  const hasChat = order.status !== 'searching' && Boolean(order.driver || order.driverId);

  const statusSubtext =
    order.status === 'searching'
      ? t.orderStatusSearchingSub
      : order.status === 'accepted'
        ? t.driverOnWay
        : order.status === 'arrived'
          ? t.driverArrivedHint
          : order.status === 'in_progress'
            ? t.driverInProgressHint
            : `${order.passengerName} · ${order.passengerPhone}`;

  return (
    <div className="space-y-3 pb-1">
      {/* Status banner */}
      <div
        className={`flex items-center gap-3 rounded-2xl p-3.5 ${
          isCancelled ? 'bg-gray-100' : 'bg-[#ECFDF5]'
        }`}
      >
        <div className="relative flex h-11 w-11 shrink-0 items-center justify-center">
          {(isSearching || order.status === 'accepted') && (
            <span className="animate-soft-pulse absolute inset-0 rounded-full bg-[#10B981]/30" />
          )}
          <span
            className={`relative flex h-10 w-10 items-center justify-center rounded-full shadow-sm ${
              isCancelled ? 'bg-gray-400 text-white' : 'bg-[#10B981] text-white'
            }`}
          >
            {isCancelled ? (
              <XCircle className="h-5 w-5" />
            ) : isCompleted ? (
              <CheckCircle2 className="h-5 w-5" />
            ) : (
              <CarFront className="h-5 w-5" strokeWidth={2.2} />
            )}
          </span>
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <h2 className="truncate text-[16px] font-extrabold text-[#111827]">
              {formatOrderStatus(order.status, lang)}
            </h2>
            <span className="shrink-0 rounded-lg bg-white px-2 py-0.5 text-[11px] font-bold text-[#059669] shadow-sm">
              #{order.id.slice(-4).toUpperCase()}
            </span>
          </div>
          <p className="mt-0.5 text-[12px] font-medium text-gray-600">
            {statusSubtext}
          </p>
        </div>
      </div>

      {/* Live GPS distance & ETA bar */}
      {hasLiveGps && driverRoute && !isFinished && (
        <div className="flex items-center justify-between rounded-2xl border border-[#10B981]/25 bg-white px-3.5 py-2.5 shadow-sm">
          <div className="flex items-center gap-2 text-[12px] font-bold text-[#059669]">
            <Radio className="h-4 w-4 animate-pulse" />
            <span>{t.driverEtaTitle}</span>
          </div>
          <div className="flex items-center gap-2 text-[14px] font-extrabold text-[#111827]">
            <span className="text-[#059669]">
              {driverRoute.distanceKm} {t.kmUnit}
            </span>
            <span className="text-gray-300">·</span>
            <span>~{formatDuration(driverRoute.durationMin, lang)}</span>
          </div>
        </div>
      )}

      {/* Driver info + Chat / Call / WhatsApp buttons */}
      {order.driver && (
        <div className="space-y-2.5 rounded-2xl border border-gray-100 bg-white p-3.5 shadow-sm">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="truncate text-[15px] font-extrabold text-[#111827]">
                {order.driver.name}
              </div>
              <div className="mt-0.5 truncate text-[12px] font-semibold text-gray-500">
                {order.driver.carModel}
                {order.driver.carColor ? ` · ${order.driver.carColor}` : ''}
              </div>
            </div>
            <span className="shrink-0 rounded-xl border border-gray-200 bg-[#F9FAFB] px-2.5 py-1 text-[13px] font-extrabold tracking-wider text-[#111827]">
              {order.driver.carNumber}
            </span>
          </div>

          <div className={`grid gap-2 ${hasChat ? 'grid-cols-3' : 'grid-cols-2'}`}>
            {hasChat && (
              <button
                id="btn-passenger-open-chat"
                type="button"
                onClick={onOpenChat}
                className="relative flex h-11 items-center justify-center gap-1.5 rounded-xl bg-[#10B981] text-[12px] font-bold text-white shadow-sm transition hover:bg-[#059669] active:scale-95"
              >
                <MessageSquareText className="h-4 w-4 shrink-0" />
                <span>{t.chatBtn}</span>
                {unreadChatCount > 0 && (
                  <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#111827] px-1 text-[10px] font-extrabold text-white shadow">
                    {unreadChatCount}
                  </span>
                )}
              </button>
            )}
            <a
              href={buildTelLink(order.driver.phone)}
              className="flex h-11 items-center justify-center gap-1.5 rounded-xl bg-[#F3F4F6] text-[12px] font-bold text-[#111827] transition hover:bg-[#ECFDF5] hover:text-[#059669]"
            >
              <Phone className="h-4 w-4 text-[#10B981]" />
              <span>{t.callBtn}</span>
            </a>
            <a
              href={buildWhatsAppLink(order.driver.phone)}
              target="_blank"
              rel="noreferrer"
              className="flex h-11 items-center justify-center gap-1.5 rounded-xl bg-[#ECFDF5] text-[12px] font-bold text-[#059669] transition hover:bg-[#D1FAE5]"
            >
              <MessageCircle className="h-4 w-4" />
              <span>{t.whatsappBtn}</span>
            </a>
          </div>
        </div>
      )}

      {/* Fallback prominent Chat button if driverId assigned before profile loaded */}
      {!order.driver && hasChat && (
        <button
          id="btn-passenger-open-chat"
          type="button"
          onClick={onOpenChat}
          className="relative flex h-11 w-full items-center justify-center gap-2 rounded-2xl bg-[#10B981] text-[13px] font-bold text-white shadow-sm transition hover:bg-[#059669]"
        >
          <MessageSquareText className="h-4 w-4" />
          <span>{t.chatBtn}</span>
          {unreadChatCount > 0 && (
            <span className="ml-1 rounded-full bg-white px-2 py-0.5 text-[10px] font-extrabold text-[#059669]">
              {unreadChatCount}
            </span>
          )}
        </button>
      )}

      {/* Route details */}
      <div className="space-y-2 rounded-2xl border border-gray-100 bg-[#F9FAFB] p-3">
        <div className="flex items-start gap-2.5">
          <span className="mt-1 flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full bg-[#10B981]">
            <span className="h-1.5 w-1.5 rounded-full bg-white" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="truncate text-[13px] font-bold text-[#111827]">
              {order.fromName}
            </div>
            {order.fromLandmark && (
              <div className="mt-0.5 flex items-center gap-1 text-[11px] text-gray-500">
                <MapPin className="h-3 w-3 shrink-0 text-[#10B981]" />
                <span className="truncate">{order.fromLandmark}</span>
              </div>
            )}
          </div>
        </div>

        <div className="flex items-start gap-2.5">
          <span className="mt-1 flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-[4px] bg-[#111827]">
            <span className="h-1.5 w-1.5 rounded-[1px] bg-white" />
          </span>
          <div className="min-w-0 flex-1 truncate text-[13px] font-bold text-[#111827]">
            {order.toName}
          </div>
        </div>
      </div>

      {/* Format & price */}
      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-2xl border border-gray-100 bg-[#F9FAFB] px-3 py-2">
          <div className="text-[10px] font-semibold text-gray-400">
            {t.orderSummaryFormat}
          </div>
          <div className="text-[13px] font-extrabold text-[#111827]">
            {formatRideFormat(order.rideFormat, lang)}
          </div>
        </div>
        <div className="rounded-2xl border border-[#10B981]/20 bg-[#ECFDF5] px-3 py-2">
          <div className="text-[10px] font-semibold text-[#059669]">
            {t.orderSummaryPrice}
          </div>
          <div className="text-[15px] font-extrabold text-[#059669]">
            {formatPrice(order.price)}
          </div>
        </div>
      </div>

      {order.distanceKm && order.durationMin && !hasLiveGps && (
        <div className="flex items-center justify-center gap-4 text-[12px] font-semibold text-gray-500">
          <span className="inline-flex items-center gap-1">
            <Route className="h-3.5 w-3.5 text-[#10B981]" />
            {order.distanceKm} {t.kmUnit}
          </span>
          <span className="inline-flex items-center gap-1">
            <Clock className="h-3.5 w-3.5 text-gray-400" />
            {formatDuration(order.durationMin, lang)}
          </span>
        </div>
      )}

      {/* Action button */}
      {isFinished ? (
        <button
          id="btn-new-order"
          type="button"
          onClick={onNewOrder}
          className="h-12 w-full rounded-2xl bg-[#10B981] text-[15px] font-bold text-white shadow-[0_6px_18px_rgba(16,185,129,0.3)] transition hover:bg-[#059669] active:scale-[0.98]"
        >
          {t.orderNew}
        </button>
      ) : canCancel ? (
        <button
          id="btn-cancel-order"
          type="button"
          onClick={onCancel}
          className="h-11 w-full rounded-2xl border border-gray-200 bg-white text-[14px] font-bold text-[#111827] transition hover:bg-gray-50 active:scale-[0.98]"
        >
          {t.orderCancel}
        </button>
      ) : null}

      {/* Passenger-only Ad Banner Carousel while waiting / riding */}
      {ads.length > 0 && <AdBanner lang={lang} ads={ads} />}
    </div>
  );
}
