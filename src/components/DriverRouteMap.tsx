import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { Clock, Maximize2, Minimize2, Route } from 'lucide-react';
import { formatDuration, TRANSLATIONS } from '../i18n/translations';
import { fetchRoute } from '../services/routingService';
import type { Coordinates, Language, OrderStatus, RouteInfo } from '../types/taxi';

interface DriverRouteMapProps {
  lang: Language;
  fromCoords: Coordinates;
  toCoords: Coordinates;
  driverCoords: Coordinates | null;
  orderStatus: OrderStatus;
}

function makePinIcon(label: 'A' | 'B') {
  const isA = label === 'A';
  const color = isA ? '#10B981' : '#111827';
  const inner = isA
    ? `<circle cx="12" cy="12" r="4" fill="#FFFFFF"/>`
    : `<rect x="8" y="8" width="8" height="8" rx="1.5" fill="#FFFFFF"/>`;

  return L.divIcon({
    className: 'aul-driver-pin',
    html: `<div style="width:24px;height:24px;border-radius:9999px;background:${color};border:2px solid #fff;box-shadow:0 3px 10px rgba(17,24,39,0.28);display:flex;align-items:center;justify-content:center;">
      <svg width="24" height="24" viewBox="0 0 24 24">${inner}</svg>
    </div>`,
    iconSize: [24, 24],
    iconAnchor: [12, 12],
  });
}

function makeCarIcon() {
  return L.divIcon({
    className: 'aul-driver-car',
    html: `<div style="width:30px;height:30px;border-radius:9999px;background:#10B981;border:2.5px solid #fff;box-shadow:0 4px 12px rgba(16,185,129,0.45);display:flex;align-items:center;justify-content:center;">
      <div style="width:10px;height:10px;border-radius:9999px;background:#fff;"></div>
    </div>`,
    iconSize: [30, 30],
    iconAnchor: [15, 15],
  });
}

/**
 * Встроенная бесплатная карта (OpenStreetMap + OSRM) для экрана водителя.
 * Показывает маршрут только внутри веб-приложения без сторонних навигаторов.
 */
export function DriverRouteMap({
  lang,
  fromCoords,
  toCoords,
  driverCoords,
  orderStatus,
}: DriverRouteMapProps) {
  const t = TRANSLATIONS[lang];
  const mapDivRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerARef = useRef<L.Marker | null>(null);
  const markerBRef = useRef<L.Marker | null>(null);
  const markerCarRef = useRef<L.Marker | null>(null);
  const outlineRef = useRef<L.Polyline | null>(null);
  const lineRef = useRef<L.Polyline | null>(null);

  const [route, setRoute] = useState<RouteInfo | null>(null);
  const [expanded, setExpanded] = useState(false);
  const lastOsrmFetchRef = useRef<number>(0);

  // Initialize map once
  useEffect(() => {
    if (!mapDivRef.current || mapRef.current) return;

    const map = L.map(mapDivRef.current, {
      center: [fromCoords.lat, fromCoords.lng],
      zoom: 14,
      zoomControl: false,
      attributionControl: false,
    });

    L.control.attribution({ position: 'bottomright', prefix: false }).addTo(map);

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap',
      maxZoom: 19,
    }).addTo(map);

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Re-measure Leaflet when toggled between compact card and fullscreen
  useEffect(() => {
    const timer = window.setTimeout(() => {
      mapRef.current?.invalidateSize();
    }, 80);
    return () => window.clearTimeout(timer);
  }, [expanded]);

  // Fetch OSRM route (driver -> pickup before ride starts, or pickup/driver -> dropoff during ride)
  useEffect(() => {
    const now = Date.now();
    // Throttle OSRM refreshes on live GPS ticks (at most once per 7s)
    if (route && now - lastOsrmFetchRef.current < 7000) return;
    lastOsrmFetchRef.current = now;

    const origin = driverCoords ?? fromCoords;
    const target =
      orderStatus === 'in_progress'
        ? toCoords
        : driverCoords
          ? fromCoords
          : toCoords;

    const controller = new AbortController();
    fetchRoute(origin, target, controller.signal)
      .then((info) => {
        if (!controller.signal.aborted) setRoute(info);
      })
      .catch(() => {
        // ignore abort
      });

    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    fromCoords.lat,
    fromCoords.lng,
    toCoords.lat,
    toCoords.lng,
    driverCoords?.lat,
    driverCoords?.lng,
    orderStatus,
  ]);

  // Update markers & polyline
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (!markerARef.current) {
      markerARef.current = L.marker([fromCoords.lat, fromCoords.lng], {
        icon: makePinIcon('A'),
      }).addTo(map);
    } else {
      markerARef.current.setLatLng([fromCoords.lat, fromCoords.lng]);
    }

    if (!markerBRef.current) {
      markerBRef.current = L.marker([toCoords.lat, toCoords.lng], {
        icon: makePinIcon('B'),
      }).addTo(map);
    } else {
      markerBRef.current.setLatLng([toCoords.lat, toCoords.lng]);
    }

    if (driverCoords) {
      if (!markerCarRef.current) {
        markerCarRef.current = L.marker([driverCoords.lat, driverCoords.lng], {
          icon: makeCarIcon(),
          zIndexOffset: 300,
        }).addTo(map);
      } else {
        markerCarRef.current.setLatLng([driverCoords.lat, driverCoords.lng]);
      }
    } else if (markerCarRef.current) {
      markerCarRef.current.remove();
      markerCarRef.current = null;
    }

    if (outlineRef.current) {
      outlineRef.current.remove();
      outlineRef.current = null;
    }
    if (lineRef.current) {
      lineRef.current.remove();
      lineRef.current = null;
    }

    if (route && route.coordinates.length >= 2) {
      outlineRef.current = L.polyline(route.coordinates, {
        color: '#FFFFFF',
        weight: 8,
        opacity: 0.9,
        lineJoin: 'round',
      }).addTo(map);

      lineRef.current = L.polyline(route.coordinates, {
        color: '#10B981',
        weight: 5,
        opacity: 1,
        lineJoin: 'round',
        dashArray: route.isFallback ? '7 7' : undefined,
      }).addTo(map);

      map.fitBounds(L.latLngBounds(route.coordinates), {
        padding: [28, 28],
        maxZoom: 16,
      });
    } else {
      map.fitBounds(
        L.latLngBounds([
          [fromCoords.lat, fromCoords.lng],
          [toCoords.lat, toCoords.lng],
        ]),
        { padding: [28, 28], maxZoom: 16 }
      );
    }
  }, [fromCoords, toCoords, driverCoords, route]);

  return (
    <div
      className={
        expanded
          ? 'fixed inset-0 z-[810] flex flex-col bg-white'
          : 'relative h-52 w-full overflow-hidden rounded-2xl border border-gray-200 bg-[#E9EEF2]'
      }
    >
      <div ref={mapDivRef} className="h-full w-full" />

      {/* Route distance & ETA pill */}
      {route && (
        <div className="pointer-events-none absolute left-2.5 top-2.5 z-[400] flex items-center gap-2 rounded-full bg-white/95 px-3 py-1 text-[11px] font-bold text-[#111827] shadow-md ring-1 ring-black/5">
          <span className="inline-flex items-center gap-1 text-[#059669]">
            <Route className="h-3.5 w-3.5" />
            {route.distanceKm} {t.kmUnit}
          </span>
          <span className="h-3 w-px bg-gray-200" />
          <span className="inline-flex items-center gap-1">
            <Clock className="h-3.5 w-3.5 text-gray-500" />
            {formatDuration(route.durationMin, lang)}
          </span>
        </div>
      )}

      {/* Expand / Collapse button */}
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        aria-label={expanded ? t.close : t.sheetExpand}
        className="absolute right-2.5 top-2.5 z-[400] flex h-9 w-9 items-center justify-center rounded-xl bg-white/95 text-[#111827] shadow-md ring-1 ring-black/5 transition hover:bg-[#ECFDF5] hover:text-[#059669] active:scale-95"
      >
        {expanded ? (
          <Minimize2 className="h-4 w-4" />
        ) : (
          <Maximize2 className="h-4 w-4" />
        )}
      </button>
    </div>
  );
}
