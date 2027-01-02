import {
  Bell,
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
import type { Language, RouteInfo, TripOrder } from '../types/taxi';
import { buildTelLink, buildWhatsAppLink } from '../utils/links';

interface ActiveOrderCardProps {
  lang: Language;
  order: TripOrder;
  driverRoute?: RouteInfo | null;
  hasLiveGps?: boolean;
  unreadChatCount?: number;
  pushPermission?: NotificationPermission | 'unsupported';
  onEnablePush?: () => void;
  onOpenChat: () => void;
  onCancel: () => void;
  onNewOrder: () => void;
}

export function ActiveOrderCard({
  lang,
  order,
  driverRoute = null,
  hasLiveGps = false,
  unreadChatCount = 0,
  pushPermission = 'unsupported',
  onEnablePush,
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
          isCancelled ? 'bg-[#F4F4F5]' : 'bg-[#EEF7ED]'
        }`}
      >
        <div className="relative flex h-11 w-11 shrink-0 items-center justify-center">
          {(isSearching || order.status === 'accepted') && (
            <span className="animate-soft-pulse absolute inset-0 rounded-full bg-[#60B45A]/30" />
          )}
          <span
            className={`relative flex h-10 w-10 items-center justify-center rounded-full shadow-sm ${
              isCancelled ? 'bg-gray-400 text-white' : 'bg-[#60B45A] text-white'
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
            <h2 className="truncate text-[16px] font-extrabold text-[#141414]">
              {formatOrderStatus(order.status, lang)}
            </h2>
            <span className="shrink-0 rounded-lg bg-white px-2 py-0.5 text-[11px] font-bold text-[#367532] shadow-sm">
              #{order.id.slice(-4).toUpperCase()}
            </span>
          </div>
          <p className="mt-0.5 text-[12px] font-medium text-gray-600">
            {statusSubtext}
          </p>
        </div>
      </div>

      {/* Background Push Notification prompt while waiting */}
      {!isFinished && pushPermission === 'default' && onEnablePush && (
        <button
          id="btn-enable-order-push"
          type="button"
          onClick={onEnablePush}
          className="flex w-full items-center justify-between gap-2.5 rounded-2xl border border-[#C9E3C6] bg-white px-3.5 py-2.5 text-left shadow-sm transition hover:bg-[#EEF7ED] active:scale-[0.99]"
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#EEF7ED] text-[#60B45A]">
              <Bell className="h-4 w-4" strokeWidth={2.2} />
            </span>
            <span className="text-[12px] font-bold leading-snug text-[#141414]">
              {lang === 'kk'
                ? 'Қолданбаны жапсаңыз да көлік келгенін есту үшін қосыңыз'
                : 'Включите уведомления, чтобы узнать о подаче машины в фоне'}
            </span>
          </div>
          <span className="shrink-0 rounded-xl bg-[#60B45A] px-2.5 py-1.5 text-[11px] font-extrabold text-white">
            {lang === 'kk' ? 'Қосу' : 'Вкл'}
          </span>
        </button>
      )}

      {/* Live GPS distance & ETA bar */}
      {hasLiveGps && driverRoute && !isFinished && (
        <div className="flex items-center justify-between rounded-2xl border border-[#60B45A]/25 bg-white px-3.5 py-2.5 shadow-sm">
          <div className="flex items-center gap-2 text-[12px] font-bold text-[#367532]">
            <Radio className="h-4 w-4 animate-pulse" />
            <span>{t.driverEtaTitle}</span>
          </div>
          <div className="flex items-center gap-2 text-[14px] font-extrabold text-[#141414]">
            <span className="text-[#367532]">
              {driverRoute.distanceKm} {t.kmUnit}
            </span>
            <span className="text-gray-300">·</span>
            <span>~{formatDuration(driverRoute.durationMin, lang)}</span>
          </div>
        </div>
      )}

      {/* Driver info + Chat / Call / WhatsApp buttons */}
      {order.driver && (
        <div className="space-y-2.5 rounded-2xl border border-[#F4F4F5] bg-white p-3.5 shadow-sm">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="truncate text-[15px] font-extrabold text-[#141414]">
                {order.driver.name}
              </div>
              <div className="mt-0.5 truncate text-[12px] font-semibold text-gray-500">
                {order.driver.carModel}
                {order.driver.carColor ? ` · ${order.driver.carColor}` : ''}
              </div>
            </div>
            <span className="shrink-0 rounded-xl border border-[#E4E4E7] bg-[#F4F4F5] px-2.5 py-1 text-[13px] font-extrabold tracking-wider text-[#141414]">
              {order.driver.carNumber}
            </span>
          </div>

          <div className={`grid gap-2 ${hasChat ? 'grid-cols-3' : 'grid-cols-2'}`}>
            {hasChat && (
              <button
                id="btn-passenger-open-chat"
                type="button"
                onClick={onOpenChat}
                className="relative flex h-11 items-center justify-center gap-1.5 rounded-xl bg-[#60B45A] text-[12px] font-bold text-white shadow-sm transition hover:bg-[#367532] active:scale-95"
              >
                <MessageSquareText className="h-4 w-4 shrink-0" />
                <span>{t.chatBtn}</span>
                {unreadChatCount > 0 && (
                  <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#141414] px-1 text-[10px] font-extrabold text-white shadow">
                    {unreadChatCount}
                  </span>
                )}
              </button>
            )}
            <a
              href={buildTelLink(order.driver.phone)}
              className="flex h-11 items-center justify-center gap-1.5 rounded-xl bg-[#F4F4F5] text-[12px] font-bold text-[#141414] transition hover:bg-[#EEF7ED] hover:text-[#367532]"
            >
              <Phone className="h-4 w-4 text-[#60B45A]" />
              <span>{t.callBtn}</span>
            </a>
            <a
              href={buildWhatsAppLink(order.driver.phone)}
              target="_blank"
              rel="noreferrer"
              className="flex h-11 items-center justify-center gap-1.5 rounded-xl bg-[#EEF7ED] text-[12px] font-bold text-[#367532] transition hover:bg-[#E2F2E0]"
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
          className="relative flex h-11 w-full items-center justify-center gap-2 rounded-2xl bg-[#60B45A] text-[13px] font-bold text-white shadow-sm transition hover:bg-[#367532]"
        >
          <MessageSquareText className="h-4 w-4" />
          <span>{t.chatBtn}</span>
          {unreadChatCount > 0 && (
            <span className="ml-1 rounded-full bg-white px-2 py-0.5 text-[10px] font-extrabold text-[#367532]">
              {unreadChatCount}
            </span>
          )}
        </button>
      )}

      {/* Route details */}
      <div className="space-y-2 rounded-2xl border border-[#F4F4F5] bg-[#F4F4F5] p-3">
        <div className="flex items-start gap-2.5">
          <span className="mt-1 flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full bg-[#60B45A]">
            <span className="h-1.5 w-1.5 rounded-full bg-white" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="truncate text-[13px] font-bold text-[#141414]">
              {order.fromName}
            </div>
            {order.fromLandmark && (
              <div className="mt-0.5 flex items-center gap-1 text-[11px] text-gray-500">
                <MapPin className="h-3 w-3 shrink-0 text-[#60B45A]" />
                <span className="truncate">{order.fromLandmark}</span>
              </div>
            )}
          </div>
        </div>

        <div className="flex items-start gap-2.5">
          <span className="mt-1 flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-[4px] bg-[#141414]">
            <span className="h-1.5 w-1.5 rounded-[1px] bg-white" />
          </span>
          <div className="min-w-0 flex-1 truncate text-[13px] font-bold text-[#141414]">
            {order.toName}
          </div>
        </div>
      </div>

      {/* Format & price */}
      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-2xl border border-[#F4F4F5] bg-[#F4F4F5] px-3 py-2">
          <div className="text-[10px] font-semibold text-gray-400">
            {t.orderSummaryFormat}
          </div>
          <div className="text-[13px] font-extrabold text-[#141414]">
            {formatRideFormat(order.rideFormat, lang)}
          </div>
        </div>
        <div className="rounded-2xl border border-[#60B45A]/20 bg-[#EEF7ED] px-3 py-2">
          <div className="text-[10px] font-semibold text-[#367532]">
            {t.orderSummaryPrice}
          </div>
          <div className="text-[15px] font-extrabold text-[#367532]">
            {formatPrice(order.price)}
          </div>
        </div>
      </div>

      {order.distanceKm && order.durationMin && !hasLiveGps && (
        <div className="flex items-center justify-center gap-4 text-[12px] font-semibold text-gray-500">
          <span className="inline-flex items-center gap-1">
            <Route className="h-3.5 w-3.5 text-[#60B45A]" />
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
          className="h-12 w-full rounded-2xl bg-[#60B45A] text-[15px] font-bold text-white shadow-[0_6px_18px_rgba(96,180,90,0.3)] transition hover:bg-[#367532] active:scale-[0.98]"
        >
          {t.orderNew}
        </button>
      ) : canCancel ? (
        <button
          id="btn-cancel-order"
          type="button"
          onClick={onCancel}
          className="h-11 w-full rounded-2xl border border-[#E4E4E7] bg-white text-[14px] font-bold text-[#141414] transition hover:bg-[#F4F4F5] active:scale-[0.98]"
        >
          {t.orderCancel}
        </button>
      ) : null}
    </div>
  );
}
