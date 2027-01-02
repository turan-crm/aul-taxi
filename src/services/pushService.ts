import { isSupabaseConfigured, supabase } from './supabaseClient';
import type { Language } from '../types/taxi';

const VAPID_PUBLIC_KEY = (import.meta.env.VITE_VAPID_PUBLIC_KEY ?? '').trim();

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function isPushSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window &&
    Boolean(VAPID_PUBLIC_KEY) &&
    isSupabaseConfigured
  );
}

export function getNotificationPermission(): NotificationPermission | 'unsupported' {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

export interface PushSubscribeParams {
  role: 'passenger' | 'driver';
  lang: Language;
  passengerPhone?: string | null;
  driverId?: string | null;
}

async function saveSubscriptionToDb(
  subscription: PushSubscription,
  params: PushSubscribeParams
): Promise<boolean> {
  if (!supabase) return false;
  const json = subscription.toJSON();
  const endpoint = json.endpoint ?? subscription.endpoint;
  const p256dh = json.keys?.p256dh ?? '';
  const auth = json.keys?.auth ?? '';
  if (!endpoint || !p256dh || !auth) return false;

  const { error } = await supabase.rpc('upsert_push_subscription', {
    p_endpoint: endpoint,
    p_p256dh: p256dh,
    p_auth: auth,
    p_role: params.role,
    p_passenger_phone: params.role === 'passenger' ? params.passengerPhone ?? null : null,
    p_driver_id: params.role === 'driver' ? params.driverId ?? null : null,
    p_lang: params.lang,
    p_user_agent: navigator.userAgent,
  });

  return !error;
}

/**
 * Запрашивает разрешение (по нажатию пользователя), подписывает браузер на Web Push
 * и сохраняет подписку в Supabase `push_subscriptions`.
 */
export async function enablePushNotifications(
  params: PushSubscribeParams
): Promise<'granted' | 'denied' | 'unsupported' | 'error'> {
  if (!isPushSupported()) return 'unsupported';

  try {
    let permission = Notification.permission;
    if (permission === 'default') {
      permission = await Notification.requestPermission();
    }
    if (permission !== 'granted') {
      return 'denied';
    }

    const registration = await navigator.serviceWorker.ready;
    let subscription = await registration.pushManager.getSubscription();
    if (!subscription) {
      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY),
      });
    }

    const saved = await saveSubscriptionToDb(subscription, params);
    return saved ? 'granted' : 'error';
  } catch {
    return 'error';
  }
}

/**
 * Тихо обновляет существующую подписку (например, при смене языка, телефона или роли),
 * если разрешение уже было дано ранее.
 */
export async function syncExistingPushSubscription(
  params: PushSubscribeParams
): Promise<void> {
  if (!isPushSupported() || Notification.permission !== 'granted') return;
  try {
    const registration = await navigator.serviceWorker.ready;
    let subscription = await registration.pushManager.getSubscription();
    if (!subscription) {
      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY),
      });
    }
    await saveSubscriptionToDb(subscription, params);
  } catch {
    // non-fatal
  }
}

export async function triggerOrderPush(payload: {
  event: 'new_order' | 'order_status' | 'chat_message';
  orderId: string;
  status?: string;
  senderRole?: 'passenger' | 'driver';
  message?: string;
}): Promise<void> {
  if (!supabase || !isSupabaseConfigured) return;
  if (!/^[0-9a-f-]{36}$/i.test(payload.orderId)) return;
  try {
    await supabase.functions.invoke('send-push', {
      body: payload,
    });
  } catch {
    // Fire-and-forget: never break order or chat flow if push fails
  }
}
