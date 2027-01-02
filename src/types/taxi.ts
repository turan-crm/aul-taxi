export type Language = 'kk' | 'ru';

export type RideScope = 'district' | 'village';

export type RideFormat = 1 | 2 | 3 | 4 | 'full';

export type PlaceArea = 'shornak' | 'turkestan' | 'other';

export interface Coordinates {
  lat: number;
  lng: number;
}

export interface Place {
  id: string;
  nameKk: string;
  nameRu: string;
  shortKk?: string;
  shortRu?: string;
  area: PlaceArea;
  lat: number;
  lng: number;
  usageCount?: number;
  isPinned?: boolean;
  isDefault?: boolean;
  isCustom?: boolean;
  source?: 'seed' | 'user' | 'nominatim' | 'supabase';
  address?: string;
  createdAt?: string;
}

export interface RouteInfo {
  coordinates: [number, number][]; // [lat, lng] for Leaflet
  distanceKm: number;
  durationMin: number;
  isFallback: boolean;
}

export interface UserProfile {
  id?: string;
  name: string;
  phone: string; // formatted e.g. +7 (701) 123-45-67
  homeSettlementId?: string;
}

export type DriverApprovalStatus = 'pending' | 'approved' | 'rejected';

export interface DriverProfile {
  id: string;
  userId?: string;
  name: string;
  phone: string;
  carModel: string;
  carColor: string;
  carNumber: string;
  isApproved: boolean;
  approvalStatus: DriverApprovalStatus;
  rejectionReason?: string | null;
  isOnline: boolean;
  createdAt?: string;
}

export interface DriverPublicInfo {
  id: string;
  name: string;
  phone: string;
  carModel: string;
  carColor: string;
  carNumber: string;
}

export type OrderStatus =
  | 'searching'
  | 'accepted'
  | 'arrived'
  | 'in_progress'
  | 'completed'
  | 'cancelled';

export interface TripOrder {
  id: string;
  createdAt: string;
  status: OrderStatus;
  fromName: string;
  fromLandmark: string;
  fromCoords: Coordinates;
  toName: string;
  toCoords: Coordinates;
  rideFormat: RideFormat;
  price: number;
  recommendedPrice: number;
  distanceKm?: number;
  durationMin?: number;
  passengerName: string;
  passengerPhone: string;
  driverId?: string | null;
  driver?: DriverPublicInfo | null;
}

export interface LiveGpsPayload {
  lat: number;
  lng: number;
  heading?: number | null;
  ts: number;
}

export interface AppSettings {
  pricePerSeat: number;
  priceFullCar: number;
  priceLocal: number;
}

export interface AdminSession {
  token: string;
  name: string;
  phone: string;
}

export interface AdBannerItem {
  id: string;
  title: string;
  imageUrl: string;
  whatsappPhone?: string | null;
  callPhone?: string | null;
  instagramUrl?: string | null;
  isActive: boolean;
  sortOrder: number;
  clicksCount: number;
  createdAt: string;
}

export type ChatSenderRole = 'passenger' | 'driver';

export interface OrderMessage {
  id: string;
  orderId: string;
  senderRole: ChatSenderRole;
  message: string;
  isRead: boolean;
  createdAt: string;
}

export interface DriverApplication {
  id: string;
  createdAt: string;
  name: string;
  phone: string;
  carModel: string;
  carColor: string;
  plateNumber: string;
}
