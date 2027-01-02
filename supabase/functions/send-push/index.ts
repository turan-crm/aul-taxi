import { createClient } from 'npm:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const VAPID_PUBLIC_KEY = Deno.env.get('VAPID_PUBLIC_KEY') ?? '';
const VAPID_PRIVATE_KEY = Deno.env.get('VAPID_PRIVATE_KEY') ?? '';
const VAPID_SUBJECT = Deno.env.get('VAPID_SUBJECT') ?? 'mailto:admin@sauran-taxi.kz';
const SUPABASE_URL = Deno.env.get('SUPABASE_URL') ?? '';
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';

if (VAPID_PUBLIC_KEY && VAPID_PRIVATE_KEY) {
  webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);
}

type PushSubRow = {
  id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  role: 'passenger' | 'driver';
  lang: 'kk' | 'ru';
};

type PushPayload = {
  event: 'new_order' | 'order_status' | 'chat_message';
  orderId?: string;
  status?: string;
  senderRole?: 'passenger' | 'driver';
  message?: string;
};

function cleanPhone(raw?: string | null): string {
  return (raw ?? '').replace(/\D/g, '');
}

function buildNotificationCopy(
  event: PushPayload['event'],
  lang: 'kk' | 'ru',
  order: {
    id: string;
    pickup_text?: string | null;
    dropoff_text?: string | null;
    price?: number | null;
    driver_name?: string | null;
    car_model?: string | null;
    car_number?: string | null;
  } | null,
  status?: string,
  message?: string,
  senderRole?: 'passenger' | 'driver'
) {
  const isKk = lang === 'kk';
  const carHint =
    order?.car_model || order?.car_number
      ? ` · ${[order.car_model, order.car_number].filter(Boolean).join(' ')}`
      : '';

  if (event === 'new_order') {
    const routeText = [order?.pickup_text, order?.dropoff_text].filter(Boolean).join(' → ');
    const priceText = order?.price ? ` (${order.price} ₸)` : '';
    return {
      title: isKk ? 'Жаңа тапсырыс!' : 'Новый заказ!',
      body: `${routeText || (isKk ? 'Жаңа сапар' : 'Новая поездка')}${priceText}`,
      tag: `new-order-${order?.id ?? 'feed'}`,
      requireInteraction: true,
      vibrate: [280, 100, 280, 100, 360],
    };
  }

  if (event === 'chat_message') {
    const who =
      senderRole === 'driver'
        ? isKk
          ? 'Жүргізушіден хабарлама'
          : 'Сообщение от водителя'
        : isKk
          ? 'Жолаушыдан хабарлама'
          : 'Сообщение от пассажира';
    return {
      title: who,
      body: (message ?? '').slice(0, 120) || (isKk ? 'Жаңа хабарлама' : 'Новое сообщение'),
      tag: `chat-${order?.id ?? 'order'}`,
      requireInteraction: false,
      vibrate: [180, 80, 180],
    };
  }

  // order_status
  switch (status) {
    case 'accepted':
      return {
        title: isKk ? 'Көлік табылды!' : 'Машина найдена!',
        body: isKk
          ? `Жүргізуші жолға шықты${carHint}`
          : `Водитель выехал к вам${carHint}`,
        tag: `order-${order?.id ?? 'status'}`,
        requireInteraction: true,
        vibrate: [220, 100, 220],
      };
    case 'arrived':
      return {
        title: isKk ? 'Машина келді!' : 'Машина подъехала!',
        body: isKk
          ? `Жүргізуші сізді күтіп тұр${carHint}`
          : `Водитель ожидает вас на месте${carHint}`,
        tag: `order-${order?.id ?? 'status'}`,
        requireInteraction: true,
        vibrate: [300, 100, 300, 100, 380],
      };
    case 'in_progress':
      return {
        title: isKk ? 'Сауран таксиге қош келдіңіз!' : 'Добро пожаловать в Сауран такси!',
        body: isKk ? 'Сапар басталды. Жолыңыз болсын!' : 'Поездка началась. Счастливого пути!',
        tag: `order-${order?.id ?? 'status'}`,
        requireInteraction: false,
        vibrate: [200, 100, 200],
      };
    case 'completed':
      return {
        title: isKk ? 'Сапар аяқталды!' : 'Поездка завершена!',
        body: isKk
          ? 'Сауран таксиді пайдаланғаныңызға рақмет!'
          : 'Спасибо, что используете Сауран такси!',
        tag: `order-${order?.id ?? 'status'}`,
        requireInteraction: false,
        vibrate: [180, 80, 180],
      };
    case 'cancelled':
      return {
        title: isKk ? 'Тапсырыс тоқтатылды' : 'Заказ отменён',
        body: isKk ? 'Қажет болса қайта шақыра аласыз' : 'При необходимости можете заказать снова',
        tag: `order-${order?.id ?? 'status'}`,
        requireInteraction: false,
        vibrate: [180],
      };
    default:
      return {
        title: 'Sauran Audan Taxi Qyzmeti',
        body: isKk ? 'Тапсырыс мәртебесі жаңарды' : 'Статус заказа обновился',
        tag: `order-${order?.id ?? 'status'}`,
        requireInteraction: false,
        vibrate: [180],
      };
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    if (!VAPID_PUBLIC_KEY || !VAPID_PRIVATE_KEY || !SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
      return new Response(
        JSON.stringify({ ok: false, error: 'Push secrets are not configured' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const body = (await req.json()) as PushPayload;
    if (!body?.event || !body.orderId) {
      return new Response(
        JSON.stringify({ ok: false, error: 'Missing event or orderId' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
      auth: { persistSession: false },
    });

    const { data: orderRow, error: orderErr } = await supabase
      .from('orders')
      .select('id, passenger_phone, pickup_text, dropoff_text, price, status, driver_id')
      .eq('id', body.orderId)
      .maybeSingle();

    if (orderErr || !orderRow) {
      return new Response(
        JSON.stringify({ ok: false, error: 'Order not found' }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    let driverInfo: { car_model?: string | null; car_number?: string | null } | null = null;
    if (orderRow.driver_id) {
      const { data: drv } = await supabase
        .from('drivers')
        .select('car_model, car_number')
        .eq('id', orderRow.driver_id)
        .maybeSingle();
      driverInfo = drv ?? null;
    }

    let subscriptions: PushSubRow[] = [];

    if (body.event === 'new_order') {
      // Only approved & online (or any approved) drivers
      const { data: approvedDrivers } = await supabase
        .from('drivers')
        .select('id')
        .eq('is_approved', true);
      const approvedIds = (approvedDrivers ?? []).map((d) => d.id);
      if (approvedIds.length > 0) {
        const { data: subs } = await supabase
          .from('push_subscriptions')
          .select('id, endpoint, p256dh, auth, role, lang')
          .eq('role', 'driver')
          .in('driver_id', approvedIds);
        subscriptions = (subs ?? []) as PushSubRow[];
      }
    } else if (body.event === 'chat_message') {
      if (body.senderRole === 'passenger' && orderRow.driver_id) {
        const { data: subs } = await supabase
          .from('push_subscriptions')
          .select('id, endpoint, p256dh, auth, role, lang')
          .eq('role', 'driver')
          .eq('driver_id', orderRow.driver_id);
        subscriptions = (subs ?? []) as PushSubRow[];
      } else if (body.senderRole === 'driver') {
        const phoneDigits = cleanPhone(orderRow.passenger_phone);
        if (phoneDigits) {
          const { data: subs } = await supabase
            .from('push_subscriptions')
            .select('id, endpoint, p256dh, auth, role, lang')
            .eq('role', 'passenger')
            .eq('passenger_phone', phoneDigits);
          subscriptions = (subs ?? []) as PushSubRow[];
        }
      }
    } else {
      // order_status -> notify passenger
      const phoneDigits = cleanPhone(orderRow.passenger_phone);
      if (phoneDigits) {
        const { data: subs } = await supabase
          .from('push_subscriptions')
          .select('id, endpoint, p256dh, auth, role, lang')
          .eq('role', 'passenger')
          .eq('passenger_phone', phoneDigits);
        subscriptions = (subs ?? []) as PushSubRow[];
      }
    }

    let sent = 0;
    const staleIds: string[] = [];

    await Promise.all(
      subscriptions.map(async (sub) => {
        const copy = buildNotificationCopy(
          body.event,
          sub.lang === 'ru' ? 'ru' : 'kk',
          {
            id: orderRow.id,
            pickup_text: orderRow.pickup_text,
            dropoff_text: orderRow.dropoff_text,
            price: orderRow.price,
            car_model: driverInfo?.car_model,
            car_number: driverInfo?.car_number,
          },
          body.status ?? orderRow.status,
          body.message,
          body.senderRole
        );

        const payload = JSON.stringify({
          ...copy,
          event: body.event,
          status: body.status ?? orderRow.status,
          orderId: orderRow.id,
          url: '/',
        });

        try {
          await webpush.sendNotification(
            {
              endpoint: sub.endpoint,
              keys: {
                p256dh: sub.p256dh,
                auth: sub.auth,
              },
            },
            payload,
            { TTL: 180, urgency: 'high' }
          );
          sent += 1;
        } catch (err: unknown) {
          const statusCode =
            typeof err === 'object' && err !== null && 'statusCode' in err
              ? Number((err as { statusCode?: number }).statusCode)
              : 0;
          if (statusCode === 404 || statusCode === 410) {
            staleIds.push(sub.id);
          }
        }
      })
    );

    if (staleIds.length > 0) {
      await supabase.from('push_subscriptions').delete().in('id', staleIds);
    }

    return new Response(
      JSON.stringify({ ok: true, matched: subscriptions.length, sent, pruned: staleIds.length }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ ok: false, error: err instanceof Error ? err.message : 'Unknown error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
