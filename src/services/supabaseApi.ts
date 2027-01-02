import { DEFAULT_SETTINGS } from '../config/pricing';
import { compressBannerImage } from '../utils/imageCompress';
import { triggerOrderPush } from './pushService';
import type {
  AdBannerItem,
  AdminSession,
  AppSettings,
  ChatSenderRole,
  Coordinates,
  DriverApprovalStatus,
  DriverProfile,
  DriverPublicInfo,
  LiveGpsPayload,
  OrderMessage,
  OrderStatus,
  Place,
  PlaceArea,
  RideFormat,
  TripOrder,
  UserProfile,
} from '../types/taxi';
import { isSupabaseConfigured, supabase } from './supabaseClient';
import type { RealtimeChannel } from '@supabase/supabase-js';

// ---------- Mappers ----------

function areaFromDb(cityOrArea: string): PlaceArea {
  if (cityOrArea === 'Шорнак') return 'shornak';
  if (cityOrArea === 'Түркістан') return 'turkestan';
  return 'other';
}

export function areaToDb(area: PlaceArea): 'Шорнак' | 'Түркістан' | 'Басқа' {
  if (area === 'shornak') return 'Шорнак';
  if (area === 'turkestan') return 'Түркістан';
  return 'Басқа';
}

interface DbPlaceRow {
  id: string;
  city_or_area: string;
  title: string;
  lat: number;
  lng: number;
  usage_count: number;
  is_pinned: boolean;
  created_at: string;
}

function mapPlace(row: DbPlaceRow): Place {
  const parts = row.title.split('—');
  const short = parts.length > 1 ? parts.slice(1).join('—').trim() : row.title;
  return {
    id: row.id,
    nameKk: row.title,
    nameRu: row.title,
    shortKk: short,
    shortRu: short,
    area: areaFromDb(row.city_or_area),
    lat: row.lat,
    lng: row.lng,
    usageCount: row.usage_count ?? 1,
    isPinned: Boolean(row.is_pinned),
    isDefault: Boolean(row.is_pinned),
    isCustom: !row.is_pinned,
    source: 'supabase',
    createdAt: row.created_at,
  };
}

interface DbOrderRow {
  id: string;
  passenger_name: string;
  passenger_phone: string;
  pickup_lat: number;
  pickup_lng: number;
  pickup_text: string;
  dropoff_lat: number;
  dropoff_lng: number;
  dropoff_text: string;
  seats_type: string;
  price: number;
  status: OrderStatus;
  driver_id: string | null;
  created_at: string;
}

function parsePickupText(pickupText: string): { fromName: string; fromLandmark: string } {
  const sep = ' | ';
  const idx = pickupText.indexOf(sep);
  if (idx === -1) return { fromName: pickupText, fromLandmark: '' };
  return {
    fromName: pickupText.slice(0, idx).trim(),
    fromLandmark: pickupText.slice(idx + sep.length).trim(),
  };
}

function parseRideFormat(seatsType: string): RideFormat {
  if (seatsType === 'full') return 'full';
  const n = Number(seatsType);
  if (n === 1 || n === 2 || n === 3 || n === 4) return n;
  return 1;
}

export function mapOrderRow(row: DbOrderRow): TripOrder {
  const { fromName, fromLandmark } = parsePickupText(row.pickup_text);
  return {
    id: row.id,
    createdAt: row.created_at,
    status: row.status,
    fromName,
    fromLandmark,
    fromCoords: { lat: row.pickup_lat, lng: row.pickup_lng },
    toName: row.dropoff_text,
    toCoords: { lat: row.dropoff_lat, lng: row.dropoff_lng },
    rideFormat: parseRideFormat(row.seats_type),
    price: row.price,
    recommendedPrice: row.price,
    passengerName: row.passenger_name,
    passengerPhone: row.passenger_phone,
    driverId: row.driver_id,
  };
}

interface DbDriverRpcRow {
  id: string;
  user_id?: string;
  name: string;
  phone: string;
  car_model: string;
  car_color: string;
  car_number: string;
  is_approved?: boolean;
  approval_status?: DriverApprovalStatus;
  rejection_reason?: string | null;
  is_online?: boolean;
  created_at?: string;
}

function mapDriverProfile(row: DbDriverRpcRow): DriverProfile {
  const isApproved =
    row.approval_status === 'approved' || Boolean(row.is_approved);
  const approvalStatus: DriverApprovalStatus =
    row.approval_status ?? (isApproved ? 'approved' : 'pending');
  return {
    id: row.id,
    userId: row.user_id,
    name: row.name,
    phone: row.phone,
    carModel: row.car_model,
    carColor: row.car_color ?? '',
    carNumber: row.car_number,
    isApproved,
    approvalStatus,
    rejectionReason: row.rejection_reason ?? null,
    isOnline: Boolean(row.is_online),
    createdAt: row.created_at,
  };
}

// ---------- Settings ----------

export async function fetchAppSettings(): Promise<AppSettings> {
  if (!supabase) return DEFAULT_SETTINGS;
  try {
    const { data, error } = await supabase.from('settings').select('key, value');
    if (error || !data) return DEFAULT_SETTINGS;
    const map = new Map<string, string>();
    for (const row of data as Array<{ key: string; value: string }>) {
      map.set(row.key, row.value);
    }
    const perSeat = Number(map.get('price_per_seat'));
    const fullCar = Number(map.get('price_full_car'));
    const local = Number(map.get('price_local'));
    return {
      pricePerSeat: Number.isFinite(perSeat) && perSeat > 0 ? perSeat : DEFAULT_SETTINGS.pricePerSeat,
      priceFullCar: Number.isFinite(fullCar) && fullCar > 0 ? fullCar : DEFAULT_SETTINGS.priceFullCar,
      priceLocal: Number.isFinite(local) && local > 0 ? local : DEFAULT_SETTINGS.priceLocal,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

// ---------- Places (ranked: is_pinned DESC, usage_count DESC) ----------

export async function fetchPlacesFromDb(): Promise<Place[] | null> {
  if (!supabase) return null;
  try {
    const { data, error } = await supabase
      .from('places')
      .select('id, city_or_area, title, lat, lng, usage_count, is_pinned, created_at')
      .order('is_pinned', { ascending: false })
      .order('usage_count', { ascending: false })
      .limit(120);

    if (error || !data) return null;
    return (data as DbPlaceRow[]).map(mapPlace);
  } catch {
    return null;
  }
}

export async function upsertOrIncrementPlaceDb(
  title: string,
  area: PlaceArea,
  coords: Coordinates
): Promise<Place | null> {
  if (!supabase) return null;
  const clean = title.trim();
  if (clean.length < 2) return null;

  try {
    const { data, error } = await supabase.rpc('upsert_place_usage', {
      p_title: clean,
      p_city_or_area: areaToDb(area),
      p_lat: coords.lat,
      p_lng: coords.lng,
    });
    if (error || !data) return null;
    return mapPlace(data as DbPlaceRow);
  } catch {
    return null;
  }
}

// ---------- Passenger profile sync ----------

export async function syncPassengerProfileDb(profile: UserProfile): Promise<void> {
  if (!supabase) return;
  try {
    await supabase
      .from('users')
      .upsert(
        {
          name: profile.name.trim(),
          phone: profile.phone.trim(),
          role: 'passenger',
        },
        { onConflict: 'phone', ignoreDuplicates: false }
      );
  } catch {
    // non-fatal for UX
  }
}

// ---------- Orders ----------

export interface CreateOrderInput {
  passengerName: string;
  passengerPhone: string;
  fromCoords: Coordinates;
  fromName: string;
  fromLandmark: string;
  toCoords: Coordinates;
  toName: string;
  rideFormat: RideFormat;
  price: number;
}

export async function createOrderDb(input: CreateOrderInput): Promise<TripOrder | null> {
  if (!supabase) return null;
  const pickupText = input.fromLandmark.trim()
    ? `${input.fromName} | ${input.fromLandmark.trim()}`
    : input.fromName;

  const { data, error } = await supabase
    .from('orders')
    .insert({
      passenger_name: input.passengerName.trim(),
      passenger_phone: input.passengerPhone.trim(),
      pickup_lat: input.fromCoords.lat,
      pickup_lng: input.fromCoords.lng,
      pickup_text: pickupText,
      dropoff_lat: input.toCoords.lat,
      dropoff_lng: input.toCoords.lng,
      dropoff_text: input.toName.trim(),
      seats_type: String(input.rideFormat),
      price: Math.round(input.price),
      status: 'searching',
    })
    .select('*')
    .single();

  if (error || !data) {
    throw new Error(error?.message || 'ORDER_CREATE_FAILED');
  }
  const created = mapOrderRow(data as DbOrderRow);
  void triggerOrderPush({ event: 'new_order', orderId: created.id });
  return created;
}

export async function fetchOrderById(orderId: string): Promise<TripOrder | null> {
  if (!supabase) return null;
  try {
    const { data, error } = await supabase
      .from('orders')
      .select('*')
      .eq('id', orderId)
      .maybeSingle();
    if (error || !data) return null;
    const mapped = mapOrderRow(data as DbOrderRow);
    if (mapped.driverId) {
      mapped.driver = await fetchDriverPublic(mapped.driverId);
    }
    return mapped;
  } catch {
    return null;
  }
}

export async function fetchSearchingOrdersDb(): Promise<TripOrder[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('orders')
    .select('*')
    .eq('status', 'searching')
    .order('created_at', { ascending: false })
    .limit(40);
  if (error || !data) return [];
  return (data as DbOrderRow[]).map(mapOrderRow);
}

export async function fetchActiveDriverOrderDb(driverId: string): Promise<TripOrder | null> {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('orders')
    .select('*')
    .eq('driver_id', driverId)
    .in('status', ['accepted', 'arrived', 'in_progress'])
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error || !data) return null;
  return mapOrderRow(data as DbOrderRow);
}

export async function acceptOrderAtomicDb(
  orderId: string,
  driverId: string
): Promise<TripOrder | null> {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('orders')
    .update({ status: 'accepted', driver_id: driverId })
    .eq('id', orderId)
    .eq('status', 'searching')
    .select('*')
    .maybeSingle();
  if (error || !data) return null;
  const accepted = mapOrderRow(data as DbOrderRow);
  void triggerOrderPush({ event: 'order_status', orderId: accepted.id, status: 'accepted' });
  return accepted;
}

export async function updateOrderStatusDb(
  orderId: string,
  status: OrderStatus
): Promise<TripOrder | null> {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('orders')
    .update({ status })
    .eq('id', orderId)
    .select('*')
    .maybeSingle();
  if (error || !data) return null;
  const updated = mapOrderRow(data as DbOrderRow);
  void triggerOrderPush({ event: 'order_status', orderId: updated.id, status });
  return updated;
}

// ---------- Drivers ----------

export async function registerDriverDb(input: {
  name: string;
  phone: string;
  carModel: string;
  carColor: string;
  carNumber: string;
  password: string;
}): Promise<DriverProfile> {
  if (!supabase) {
    throw new Error('SUPABASE_NOT_CONFIGURED');
  }
  const { data, error } = await supabase.rpc('driver_register', {
    p_name: input.name.trim(),
    p_phone: input.phone.trim(),
    p_car_model: input.carModel.trim(),
    p_car_color: input.carColor.trim(),
    p_car_number: input.carNumber.trim().toUpperCase(),
    p_password: input.password,
  });
  if (error) {
    throw new Error(error.message || 'REGISTER_FAILED');
  }
  return mapDriverProfile(data as DbDriverRpcRow);
}

export async function loginDriverDb(
  phoneOrLogin: string,
  password: string
): Promise<DriverProfile | null> {
  if (!supabase) {
    throw new Error('SUPABASE_NOT_CONFIGURED');
  }
  const { data, error } = await supabase.rpc('driver_login', {
    p_phone: phoneOrLogin.trim(),
    p_password: password,
  });
  if (error) {
    throw new Error(error.message || 'LOGIN_FAILED');
  }
  if (!data) return null;
  return mapDriverProfile(data as DbDriverRpcRow);
}

export async function fetchDriverPublic(driverId: string): Promise<DriverPublicInfo | null> {
  if (!supabase) return null;
  try {
    const { data, error } = await supabase.rpc('get_driver_public', {
      p_driver_id: driverId,
    });
    if (error || !data) return null;
    const row = data as DbDriverRpcRow;
    return {
      id: row.id,
      name: row.name,
      phone: row.phone,
      carModel: row.car_model,
      carColor: row.car_color ?? '',
      carNumber: row.car_number,
    };
  } catch {
    return null;
  }
}

export async function refreshDriverStatusDb(driverId: string): Promise<{
  isApproved: boolean;
  approvalStatus: DriverApprovalStatus;
  rejectionReason: string | null;
  isOnline: boolean;
} | null> {
  if (!supabase) return null;
  try {
    const { data, error } = await supabase
      .from('drivers')
      .select('is_approved, approval_status, rejection_reason, is_online')
      .eq('id', driverId)
      .maybeSingle();
    if (error || !data) return null;
    const row = data as {
      is_approved: boolean;
      approval_status?: DriverApprovalStatus;
      rejection_reason?: string | null;
      is_online: boolean;
    };
    const isApproved =
      row.approval_status === 'approved' || Boolean(row.is_approved);
    return {
      isApproved,
      approvalStatus: row.approval_status ?? (isApproved ? 'approved' : 'pending'),
      rejectionReason: row.rejection_reason ?? null,
      isOnline: Boolean(row.is_online),
    };
  } catch {
    return null;
  }
}

export async function setDriverOnlineDb(driverId: string, isOnline: boolean): Promise<boolean> {
  if (!supabase) return false;
  const { error } = await supabase
    .from('drivers')
    .update({ is_online: isOnline })
    .eq('id', driverId);
  return !error;
}

// ---------- Realtime Subscriptions ----------

export function subscribeToOrderUpdates(
  orderId: string,
  onUpdate: (order: TripOrder) => void
): () => void {
  if (!supabase) return () => {};
  const channel: RealtimeChannel = supabase
    .channel(`order-status-${orderId}`)
    .on(
      'postgres_changes',
      {
        event: 'UPDATE',
        schema: 'public',
        table: 'orders',
        filter: `id=eq.${orderId}`,
      },
      (payload) => {
        if (payload.new) {
          onUpdate(mapOrderRow(payload.new as DbOrderRow));
        }
      }
    )
    .subscribe();

  return () => {
    void supabase?.removeChannel(channel);
  };
}

export function subscribeToSearchingOrders(handlers: {
  onInsert: (order: TripOrder) => void;
  onUpdate: (order: TripOrder) => void;
}): () => void {
  if (!supabase) return () => {};
  const channel: RealtimeChannel = supabase
    .channel('driver-searching-feed')
    .on(
      'postgres_changes',
      {
        event: 'INSERT',
        schema: 'public',
        table: 'orders',
      },
      (payload) => {
        if (payload.new) {
          const order = mapOrderRow(payload.new as DbOrderRow);
          if (order.status === 'searching') handlers.onInsert(order);
        }
      }
    )
    .on(
      'postgres_changes',
      {
        event: 'UPDATE',
        schema: 'public',
        table: 'orders',
      },
      (payload) => {
        if (payload.new) {
          handlers.onUpdate(mapOrderRow(payload.new as DbOrderRow));
        }
      }
    )
    .subscribe();

  return () => {
    void supabase?.removeChannel(channel);
  };
}

export function subscribeToDriverApproval(
  driverId: string,
  onUpdate: (state: {
    isApproved: boolean;
    approvalStatus: DriverApprovalStatus;
    rejectionReason: string | null;
    isOnline: boolean;
  }) => void
): () => void {
  if (!supabase) return () => {};
  const channel = supabase
    .channel(`driver-profile-${driverId}`)
    .on(
      'postgres_changes',
      {
        event: 'UPDATE',
        schema: 'public',
        table: 'drivers',
        filter: `id=eq.${driverId}`,
      },
      (payload) => {
        if (payload.new) {
          const row = payload.new as {
            is_approved: boolean;
            approval_status?: DriverApprovalStatus;
            rejection_reason?: string | null;
            is_online: boolean;
          };
          const isApproved =
            row.approval_status === 'approved' || Boolean(row.is_approved);
          onUpdate({
            isApproved,
            approvalStatus: row.approval_status ?? (isApproved ? 'approved' : 'pending'),
            rejectionReason: row.rejection_reason ?? null,
            isOnline: Boolean(row.is_online),
          });
        }
      }
    )
    .subscribe();

  return () => {
    void supabase?.removeChannel(channel);
  };
}

/**
 * Канал Supabase Realtime Broadcast для живого GPS-трекинга (БЕЗ записи в PostgreSQL).
 * Имя канала строго `order-gps-{orderId}`.
 */
export function createOrderGpsChannel(orderId: string): {
  channel: RealtimeChannel | null;
  sendLocation: (payload: LiveGpsPayload) => void;
  onLocation: (callback: (payload: LiveGpsPayload) => void) => void;
  subscribe: () => void;
  cleanup: () => void;
} {
  if (!supabase || !isSupabaseConfigured) {
    return {
      channel: null,
      sendLocation: () => {},
      onLocation: () => {},
      subscribe: () => {},
      cleanup: () => {},
    };
  }

  const channel = supabase.channel(`order-gps-${orderId}`, {
    config: {
      broadcast: { self: false, ack: false },
    },
  });

  return {
    channel,
    sendLocation: (payload: LiveGpsPayload) => {
      void channel.send({
        type: 'broadcast',
        event: 'location',
        payload,
      });
    },
    onLocation: (callback: (payload: LiveGpsPayload) => void) => {
      channel.on('broadcast', { event: 'location' }, ({ payload }) => {
        if (
          payload &&
          typeof payload.lat === 'number' &&
          typeof payload.lng === 'number'
        ) {
          callback(payload as LiveGpsPayload);
        }
      });
    },
    subscribe: () => {
      channel.subscribe();
    },
    cleanup: () => {
      void supabase?.removeChannel(channel);
    },
  };
}

// ---------- Realtime Settings Subscription ----------

export function subscribeToSettings(onSettingsChange: () => void): () => void {
  if (!supabase) return () => {};
  const channel = supabase
    .channel('public-settings-updates')
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'settings',
      },
      () => {
        onSettingsChange();
      }
    )
    .subscribe();

  return () => {
    void supabase?.removeChannel(channel);
  };
}

// ---------- Hidden Unified Portal Login (Driver or Admin) ----------

export type PortalLoginResult =
  | { role: 'admin'; session: AdminSession }
  | { role: 'driver'; driver: DriverProfile }
  | null;

export async function portalLoginDb(
  loginOrPhone: string,
  password: string
): Promise<PortalLoginResult> {
  if (!supabase) {
    throw new Error('SUPABASE_NOT_CONFIGURED');
  }

  const { data, error } = await supabase.rpc('portal_login', {
    p_login: loginOrPhone.trim(),
    p_password: password,
  });

  if (error) {
    throw new Error(error.message || 'LOGIN_FAILED');
  }
  if (!data) return null;

  const row = data as Record<string, unknown>;
  if (row.role === 'admin' && typeof row.token === 'string') {
    return {
      role: 'admin',
      session: {
        token: row.token,
        name: String(row.name ?? 'admin'),
        phone: String(row.phone ?? ''),
      },
    };
  }

  return {
    role: 'driver',
    driver: mapDriverProfile(row as unknown as DbDriverRpcRow),
  };
}

// ---------- Admin RPCs (protected by admin_sessions token) ----------

export async function adminLogoutDb(token: string): Promise<void> {
  if (!supabase || !token) return;
  try {
    await supabase.rpc('admin_logout', { p_token: token });
  } catch {
    // ignore
  }
}

export async function adminListDriversDb(token: string): Promise<DriverProfile[]> {
  if (!supabase) return [];
  const { data, error } = await supabase.rpc('admin_list_drivers', {
    p_token: token,
  });
  if (error) throw new Error(error.message);
  if (!Array.isArray(data)) return [];
  return (data as DbDriverRpcRow[]).map(mapDriverProfile);
}

export async function adminSetDriverApprovalDb(
  token: string,
  driverId: string,
  isApproved: boolean
): Promise<boolean> {
  if (!supabase) return false;
  const { data, error } = await supabase.rpc('admin_set_driver_approval', {
    p_token: token,
    p_driver_id: driverId,
    p_is_approved: isApproved,
  });
  if (error) throw new Error(error.message);
  return Boolean(data);
}

export async function adminUpdateSettingsDb(
  token: string,
  settings: AppSettings
): Promise<boolean> {
  if (!supabase) return false;
  const { data, error } = await supabase.rpc('admin_update_settings', {
    p_token: token,
    p_price_per_seat: Math.round(settings.pricePerSeat),
    p_price_full_car: Math.round(settings.priceFullCar),
    p_price_local: Math.round(settings.priceLocal),
  });
  if (error) throw new Error(error.message);
  return Boolean(data);
}

export async function adminUpdatePlaceDb(
  token: string,
  placeId: string,
  title: string,
  area: PlaceArea,
  isPinned: boolean
): Promise<Place | null> {
  if (!supabase) return null;
  const { data, error } = await supabase.rpc('admin_update_place', {
    p_token: token,
    p_place_id: placeId,
    p_title: title.trim(),
    p_city_or_area: areaToDb(area),
    p_is_pinned: isPinned,
  });
  if (error) throw new Error(error.message);
  if (!data) return null;
  return mapPlace(data as DbPlaceRow);
}

export async function adminDeletePlaceDb(
  token: string,
  placeId: string
): Promise<boolean> {
  if (!supabase) return false;
  const { data, error } = await supabase.rpc('admin_delete_place', {
    p_token: token,
    p_place_id: placeId,
  });
  if (error) throw new Error(error.message);
  return Boolean(data);
}

export async function adminListOrdersDb(token: string): Promise<TripOrder[]> {
  if (!supabase) return [];
  const { data, error } = await supabase.rpc('admin_list_orders', {
    p_token: token,
  });
  if (error) throw new Error(error.message);
  if (!Array.isArray(data)) return [];
  return (data as Array<DbOrderRow & { driver?: DbDriverRpcRow | null }>).map((row) => {
    const mapped = mapOrderRow(row);
    if (row.driver) {
      mapped.driver = {
        id: row.driver.id,
        name: row.driver.name,
        phone: row.driver.phone,
        carModel: row.driver.car_model,
        carColor: row.driver.car_color ?? '',
        carNumber: row.driver.car_number,
      };
    }
    return mapped;
  });
}

// ---------- Driver Moderation & Resubmit ----------

export async function driverResubmitDb(input: {
  driverId: string;
  name: string;
  carModel: string;
  carColor: string;
  carNumber: string;
}): Promise<DriverProfile> {
  if (!supabase) throw new Error('SUPABASE_NOT_CONFIGURED');
  const { data, error } = await supabase.rpc('driver_resubmit', {
    p_driver_id: input.driverId,
    p_name: input.name.trim(),
    p_car_model: input.carModel.trim(),
    p_car_color: input.carColor.trim(),
    p_car_number: input.carNumber.trim().toUpperCase(),
  });
  if (error || !data) throw new Error(error?.message || 'RESUBMIT_FAILED');
  return mapDriverProfile(data as DbDriverRpcRow);
}

export async function adminModerateDriverDb(
  token: string,
  driverId: string,
  status: DriverApprovalStatus,
  rejectionReason?: string
): Promise<boolean> {
  if (!supabase) return false;
  const { data, error } = await supabase.rpc('admin_moderate_driver', {
    p_token: token,
    p_driver_id: driverId,
    p_status: status,
    p_rejection_reason: rejectionReason?.trim() || null,
  });
  if (error) throw new Error(error.message);
  return Boolean(data);
}

// ---------- Advertising Banners (ads + Storage ad-banners) ----------

interface DbAdRow {
  id: string;
  title: string;
  image_url: string;
  whatsapp_phone: string | null;
  call_phone: string | null;
  instagram_url: string | null;
  is_active: boolean;
  sort_order: number;
  clicks_count: number;
  created_at: string;
}

function mapAdRow(row: DbAdRow): AdBannerItem {
  return {
    id: row.id,
    title: row.title,
    imageUrl: row.image_url,
    whatsappPhone: row.whatsapp_phone,
    callPhone: row.call_phone,
    instagramUrl: row.instagram_url,
    isActive: Boolean(row.is_active),
    sortOrder: row.sort_order ?? 0,
    clicksCount: row.clicks_count ?? 0,
    createdAt: row.created_at,
  };
}

export async function fetchActiveAdsDb(): Promise<AdBannerItem[]> {
  if (!supabase) return [];
  try {
    const { data, error } = await supabase
      .from('ads')
      .select('*')
      .eq('is_active', true)
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: false });
    if (error || !data) return [];
    return (data as DbAdRow[]).map(mapAdRow);
  } catch {
    return [];
  }
}

export function subscribeToAds(onChange: () => void): () => void {
  if (!supabase) return () => {};
  const channel = supabase
    .channel('public-ads-updates')
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'ads' },
      () => onChange()
    )
    .subscribe();
  return () => {
    void supabase?.removeChannel(channel);
  };
}

export async function incrementAdClickDb(adId: string): Promise<void> {
  if (!supabase) return;
  try {
    await supabase.rpc('increment_ad_click', { p_ad_id: adId });
  } catch {
    // non-fatal
  }
}

export async function uploadAdBannerImage(file: File): Promise<string> {
  if (!supabase) throw new Error('SUPABASE_NOT_CONFIGURED');
  const { blob, extension, contentType } = await compressBannerImage(file, 1080, 0.82);
  const filePath = `banner-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${extension}`;

  const { error } = await supabase.storage
    .from('ad-banners')
    .upload(filePath, blob, {
      contentType,
      cacheControl: '31536000',
      upsert: false,
    });

  if (error) {
    throw new Error(error.message || 'UPLOAD_FAILED');
  }

  const { data } = supabase.storage.from('ad-banners').getPublicUrl(filePath);
  return data.publicUrl;
}

export async function adminListAdsDb(token: string): Promise<AdBannerItem[]> {
  if (!supabase) return [];
  const { data, error } = await supabase.rpc('admin_list_ads', { p_token: token });
  if (error) throw new Error(error.message);
  if (!Array.isArray(data)) return [];
  return (data as DbAdRow[]).map(mapAdRow);
}

export async function adminCreateAdDb(
  token: string,
  input: {
    title: string;
    imageUrl: string;
    whatsappPhone?: string;
    callPhone?: string;
    instagramUrl?: string;
    isActive?: boolean;
    sortOrder?: number;
  }
): Promise<AdBannerItem> {
  if (!supabase) throw new Error('SUPABASE_NOT_CONFIGURED');
  const { data, error } = await supabase.rpc('admin_create_ad', {
    p_token: token,
    p_title: input.title.trim(),
    p_image_url: input.imageUrl.trim(),
    p_whatsapp_phone: input.whatsappPhone?.trim() || null,
    p_call_phone: input.callPhone?.trim() || null,
    p_instagram_url: input.instagramUrl?.trim() || null,
    p_is_active: input.isActive ?? true,
    p_sort_order: input.sortOrder ?? 0,
  });
  if (error || !data) throw new Error(error?.message || 'AD_CREATE_FAILED');
  return mapAdRow(data as DbAdRow);
}

export async function adminUpdateAdDb(
  token: string,
  adId: string,
  input: {
    title: string;
    imageUrl: string;
    whatsappPhone?: string;
    callPhone?: string;
    instagramUrl?: string;
    isActive: boolean;
    sortOrder: number;
  }
): Promise<AdBannerItem> {
  if (!supabase) throw new Error('SUPABASE_NOT_CONFIGURED');
  const { data, error } = await supabase.rpc('admin_update_ad', {
    p_token: token,
    p_ad_id: adId,
    p_title: input.title.trim(),
    p_image_url: input.imageUrl.trim(),
    p_whatsapp_phone: input.whatsappPhone?.trim() || null,
    p_call_phone: input.callPhone?.trim() || null,
    p_instagram_url: input.instagramUrl?.trim() || null,
    p_is_active: input.isActive,
    p_sort_order: input.sortOrder,
  });
  if (error || !data) throw new Error(error?.message || 'AD_UPDATE_FAILED');
  return mapAdRow(data as DbAdRow);
}

export async function adminDeleteAdDb(token: string, adId: string): Promise<boolean> {
  if (!supabase) return false;
  const { data, error } = await supabase.rpc('admin_delete_ad', {
    p_token: token,
    p_ad_id: adId,
  });
  if (error) throw new Error(error.message);
  return Boolean(data);
}

// ---------- Order Chat (order_messages + Realtime) ----------

interface DbMessageRow {
  id: string;
  order_id: string;
  sender_role: ChatSenderRole;
  message: string;
  is_read: boolean;
  created_at: string;
}

function mapMessageRow(row: DbMessageRow): OrderMessage {
  return {
    id: row.id,
    orderId: row.order_id,
    senderRole: row.sender_role,
    message: row.message,
    isRead: Boolean(row.is_read),
    createdAt: row.created_at,
  };
}

export async function fetchOrderMessagesDb(orderId: string): Promise<OrderMessage[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('order_messages')
    .select('*')
    .eq('order_id', orderId)
    .order('created_at', { ascending: true });
  if (error || !data) return [];
  return (data as DbMessageRow[]).map(mapMessageRow);
}

export async function sendOrderMessageDb(
  orderId: string,
  senderRole: ChatSenderRole,
  message: string
): Promise<OrderMessage | null> {
  if (!supabase) return null;
  const clean = message.trim();
  if (!clean) return null;
  const { data, error } = await supabase
    .from('order_messages')
    .insert({
      order_id: orderId,
      sender_role: senderRole,
      message: clean,
      is_read: false,
    })
    .select('*')
    .single();
  if (error || !data) return null;
  const saved = mapMessageRow(data as DbMessageRow);
  void triggerOrderPush({ event: 'chat_message', orderId, senderRole, message: clean });
  return saved;
}

export async function markOrderMessagesReadDb(
  orderId: string,
  readerRole: ChatSenderRole
): Promise<void> {
  if (!supabase) return;
  const peerRole: ChatSenderRole = readerRole === 'passenger' ? 'driver' : 'passenger';
  try {
    await supabase
      .from('order_messages')
      .update({ is_read: true })
      .eq('order_id', orderId)
      .eq('sender_role', peerRole)
      .eq('is_read', false);
  } catch {
    // non-fatal
  }
}

export function subscribeToOrderMessages(
  orderId: string,
  handlers: {
    onInsert: (msg: OrderMessage) => void;
    onUpdate?: (msg: OrderMessage) => void;
  }
): () => void {
  if (!supabase) return () => {};
  const channel = supabase
    .channel(`order-chat-${orderId}`)
    .on(
      'postgres_changes',
      {
        event: 'INSERT',
        schema: 'public',
        table: 'order_messages',
        filter: `order_id=eq.${orderId}`,
      },
      (payload) => {
        if (payload.new) {
          handlers.onInsert(mapMessageRow(payload.new as DbMessageRow));
        }
      }
    )
    .on(
      'postgres_changes',
      {
        event: 'UPDATE',
        schema: 'public',
        table: 'order_messages',
        filter: `order_id=eq.${orderId}`,
      },
      (payload) => {
        if (payload.new && handlers.onUpdate) {
          handlers.onUpdate(mapMessageRow(payload.new as DbMessageRow));
        }
      }
    )
    .subscribe();

  return () => {
    void supabase?.removeChannel(channel);
  };
}
