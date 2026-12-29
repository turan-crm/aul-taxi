import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { Clock, LocateFixed, Loader2, Minus, Plus, Radio, Route } from 'lucide-react';
import { MAP_CONFIG } from '../config/pricing';
import { formatDuration, TRANSLATIONS } from '../i18n/translations';
import type { Coordinates, Language, LiveGpsPayload, RouteInfo } from '../types/taxi';

export type PinMode = 'A' | 'B' | null;

interface MapViewProps {
  lang: Language;
  fromCoords: Coordinates;
  toCoords: Coordinates | null;
  route: RouteInfo | null;
  driverLocation?: LiveGpsPayload | null;
  driverRoute?: RouteInfo | null;
  isRouting: boolean;
  pinMode: PinMode;
  bottomOffsetPx: number;
  isLocating: boolean;
  fitBoundsTrigger: number;
  flyToTarget: { coords: Coordinates; zoom?: number; seq: number } | null;
  onCenterPinChange: (coords: Coordinates, mode: 'A' | 'B') => void;
  onLocateMe: () => void;
}

function createMarkerIcon(label: 'A' | 'B') {
  const isA = label === 'A';
  const color = isA ? '#10B981' : '#111827';
  const inner = isA
    ? `<circle cx="14" cy="14" r="5" fill="#FFFFFF"/>`
    : `<rect x="9.5" y="9.5" width="9" height="9" rx="2" fill="#FFFFFF"/>`;

  return L.divIcon({
    className: 'aul-map-marker',
    html: `
      <div style="position:relative;display:flex;align-items:center;justify-content:center;width:32px;height:32px;">
        <div style="
          width:28px;height:28px;border-radius:9999px;
          background:${color};
          box-shadow:0 4px 12px rgba(17,24,39,0.28);
          border:2.5px solid #FFFFFF;
          display:flex;align-items:center;justify-content:center;
        ">
          <svg width="28" height="28" viewBox="0 0 28 28" xmlns="http://www.w3.org/2000/svg">
            ${inner}
          </svg>
        </div>
      </div>
    `,
    iconSize: [32, 32],
    iconAnchor: [16, 16],
  });
}

function createCarMarkerIcon(headingDeg: number) {
  return L.divIcon({
    className: 'aul-car-marker',
    html: `
      <div style="position:relative;width:44px;height:44px;display:flex;align-items:center;justify-content:center;">
        <div style="
          position:absolute;inset:2px;border-radius:9999px;
          background:rgba(16,185,129,0.18);
          box-shadow:0 0 0 2px rgba(16,185,129,0.35);
        "></div>
        <div style="
          position:relative;width:34px;height:34px;
          transform:rotate(${headingDeg}deg);
          transition:transform 450ms ease-out;
          display:flex;align-items:center;justify-content:center;
          filter:drop-shadow(0 4px 8px rgba(17,24,39,0.32));
        ">
          <svg width="28" height="36" viewBox="0 0 28 36" fill="none" xmlns="http://www.w3.org/2000/svg">
            <rect x="3" y="2" width="22" height="32" rx="8" fill="#10B981" stroke="#FFFFFF" stroke-width="2.5"/>
            <rect x="6" y="7" width="16" height="8" rx="3" fill="#ECFDF5"/>
            <rect x="6.5" y="22" width="15" height="6" rx="2.5" fill="#059669"/>
            <rect x="7" y="15" width="14" height="6.5" rx="2" fill="#FFFFFF" fill-opacity="0.92"/>
          </svg>
        </div>
      </div>
    `,
    iconSize: [44, 44],
    iconAnchor: [22, 22],
  });
}

export function MapView({
  lang,
  fromCoords,
  toCoords,
  route,
  driverLocation = null,
  driverRoute = null,
  isRouting,
  pinMode,
  bottomOffsetPx,
  isLocating,
  fitBoundsTrigger,
  flyToTarget,
  onCenterPinChange,
  onLocateMe,
}: MapViewProps) {
  const t = TRANSLATIONS[lang];
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerARef = useRef<L.Marker | null>(null);
  const markerBRef = useRef<L.Marker | null>(null);
  const carMarkerRef = useRef<L.Marker | null>(null);
  const carPosRef = useRef<{ lat: number; lng: number; heading: number } | null>(null);
  const carAnimRef = useRef<number | null>(null);

  const routeOutlineRef = useRef<L.Polyline | null>(null);
  const routeLineRef = useRef<L.Polyline | null>(null);
  const driverLineOutlineRef = useRef<L.Polyline | null>(null);
  const driverLineRef = useRef<L.Polyline | null>(null);

  const [isDragging, setIsDragging] = useState(false);

  const pinModeRef = useRef<PinMode>(pinMode);
  const bottomOffsetRef = useRef<number>(bottomOffsetPx);
  const suppressMoveEventRef = useRef<boolean>(false);
  const onChangeRef = useRef(onCenterPinChange);

  useEffect(() => {
    pinModeRef.current = pinMode;
  }, [pinMode]);

  useEffect(() => {
    bottomOffsetRef.current = bottomOffsetPx;
  }, [bottomOffsetPx]);

  useEffect(() => {
    onChangeRef.current = onCenterPinChange;
  }, [onCenterPinChange]);

  const getVisualCenterCoords = (map: L.Map): Coordinates => {
    const size = map.getSize();
    const topOffset = 68;
    const visibleHeight = Math.max(
      120,
      size.y - topOffset - bottomOffsetRef.current
    );
    const point = L.point(size.x / 2, topOffset + visibleHeight / 2);
    const latLng = map.containerPointToLatLng(point);
    return { lat: latLng.lat, lng: latLng.lng };
  };

  const centerOnVisualSpot = (
    map: L.Map,
    coords: Coordinates,
    zoom: number,
    animate = true
  ) => {
    const topOffset = 68;
    const offsetY = (bottomOffsetRef.current - topOffset) / 2;
    const targetPoint = map.project([coords.lat, coords.lng], zoom);
    const shiftedCenter = map.unproject(
      targetPoint.add(L.point(0, offsetY)),
      zoom
    );
    suppressMoveEventRef.current = true;
    map.setView(shiftedCenter, zoom, { animate, duration: 0.45 });
    window.setTimeout(() => {
      suppressMoveEventRef.current = false;
    }, animate ? 520 : 80);
  };

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [MAP_CONFIG.DEFAULT_CENTER.lat, MAP_CONFIG.DEFAULT_CENTER.lng],
      zoom: MAP_CONFIG.DEFAULT_ZOOM,
      minZoom: MAP_CONFIG.MIN_ZOOM,
      maxZoom: MAP_CONFIG.MAX_ZOOM,
      zoomControl: false,
      attributionControl: false,
    });

    L.control.attribution({ position: 'topright', prefix: false }).addTo(map);

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap',
      maxZoom: 19,
    }).addTo(map);

    map.on('dragstart', () => {
      if (pinModeRef.current) setIsDragging(true);
    });

    map.on('dragend', () => {
      setIsDragging(false);
      if (suppressMoveEventRef.current) return;
      const mode = pinModeRef.current;
      if (mode) {
        const coords = getVisualCenterCoords(map);
        onChangeRef.current(coords, mode);
      }
    });

    mapRef.current = map;

    window.setTimeout(() => {
      map.invalidateSize();
      centerOnVisualSpot(
        map,
        MAP_CONFIG.DEFAULT_CENTER,
        MAP_CONFIG.DEFAULT_ZOOM,
        false
      );
    }, 60);

    return () => {
      if (carAnimRef.current) cancelAnimationFrame(carAnimRef.current);
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !flyToTarget) return;
    const zoom = flyToTarget.zoom ?? Math.max(map.getZoom(), 15);
    centerOnVisualSpot(map, flyToTarget.coords, zoom, true);
  }, [flyToTarget]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const points: [number, number][] = [];
    if (route && route.coordinates.length >= 2) {
      points.push(...route.coordinates);
    } else {
      points.push([fromCoords.lat, fromCoords.lng]);
      if (toCoords) points.push([toCoords.lat, toCoords.lng]);
    }
    if (driverLocation) {
      points.push([driverLocation.lat, driverLocation.lng]);
    }

    if (points.length >= 2) {
      const bounds = L.latLngBounds(points);
      suppressMoveEventRef.current = true;
      map.fitBounds(bounds, {
        paddingTopLeft: [44, 92],
        paddingBottomRight: [
          44,
          Math.min(bottomOffsetRef.current + 36, map.getSize().y * 0.65),
        ],
        maxZoom: 16,
        animate: true,
      });
      window.setTimeout(() => {
        suppressMoveEventRef.current = false;
      }, 600);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fitBoundsTrigger]);

  // Markers A, B, and Route Polyline
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const showMarkerA = pinMode !== 'A';
    if (showMarkerA) {
      if (!markerARef.current) {
        markerARef.current = L.marker([fromCoords.lat, fromCoords.lng], {
          icon: createMarkerIcon('A'),
          zIndexOffset: 200,
        }).addTo(map);
      } else {
        markerARef.current.setLatLng([fromCoords.lat, fromCoords.lng]);
      }
    } else if (markerARef.current) {
      markerARef.current.remove();
      markerARef.current = null;
    }

    const showMarkerB = Boolean(toCoords) && pinMode !== 'B';
    if (showMarkerB && toCoords) {
      if (!markerBRef.current) {
        markerBRef.current = L.marker([toCoords.lat, toCoords.lng], {
          icon: createMarkerIcon('B'),
          zIndexOffset: 210,
        }).addTo(map);
      } else {
        markerBRef.current.setLatLng([toCoords.lat, toCoords.lng]);
      }
    } else if (markerBRef.current) {
      markerBRef.current.remove();
      markerBRef.current = null;
    }

    if (routeOutlineRef.current) {
      routeOutlineRef.current.remove();
      routeOutlineRef.current = null;
    }
    if (routeLineRef.current) {
      routeLineRef.current.remove();
      routeLineRef.current = null;
    }

    if (route && route.coordinates.length >= 2) {
      routeOutlineRef.current = L.polyline(route.coordinates, {
        color: '#FFFFFF',
        weight: 8,
        opacity: 0.9,
        lineJoin: 'round',
        lineCap: 'round',
      }).addTo(map);

      routeLineRef.current = L.polyline(route.coordinates, {
        color: driverRoute ? '#9CA3AF' : '#10B981',
        weight: driverRoute ? 4 : 5.5,
        opacity: driverRoute ? 0.65 : 1,
        lineJoin: 'round',
        lineCap: 'round',
        dashArray: route.isFallback ? '8 8' : undefined,
      }).addTo(map);
    }
  }, [fromCoords, toCoords, route, pinMode, driverRoute]);

  // Smoothly animated Live Driver Car marker + live route line
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (!driverLocation) {
      if (carAnimRef.current) {
        cancelAnimationFrame(carAnimRef.current);
        carAnimRef.current = null;
      }
      if (carMarkerRef.current) {
        carMarkerRef.current.remove();
        carMarkerRef.current = null;
      }
      carPosRef.current = null;
      return;
    }

    const targetLat = driverLocation.lat;
    const targetLng = driverLocation.lng;
    const prev = carPosRef.current;

    // Derive bearing when GPS heading isn't supplied by device
    let targetHeading =
      typeof driverLocation.heading === 'number' && !Number.isNaN(driverLocation.heading)
        ? driverLocation.heading
        : prev?.heading ?? 0;

    if (
      (driverLocation.heading === null || driverLocation.heading === undefined) &&
      prev
    ) {
      const dLat = targetLat - prev.lat;
      const dLng = targetLng - prev.lng;
      if (Math.abs(dLat) + Math.abs(dLng) > 0.00004) {
        const angleRad = Math.atan2(dLng, dLat);
        targetHeading = (angleRad * 180) / Math.PI;
      }
    }

    if (!carMarkerRef.current || !prev) {
      carMarkerRef.current = L.marker([targetLat, targetLng], {
        icon: createCarMarkerIcon(targetHeading),
        zIndexOffset: 450,
      }).addTo(map);
      carPosRef.current = { lat: targetLat, lng: targetLng, heading: targetHeading };
      return;
    }

    // Update icon heading cleanly
    carMarkerRef.current.setIcon(createCarMarkerIcon(targetHeading));

    // Smooth animation between GPS updates (~1.2s)
    if (carAnimRef.current) cancelAnimationFrame(carAnimRef.current);
    const startLat = prev.lat;
    const startLng = prev.lng;
    const startTime = performance.now();
    const duration = 1200;

    const tick = (now: number) => {
      const tProg = Math.min(1, (now - startTime) / duration);
      // easeOutCubic
      const ease = 1 - Math.pow(1 - tProg, 3);
      const lat = startLat + (targetLat - startLat) * ease;
      const lng = startLng + (targetLng - startLng) * ease;
      carMarkerRef.current?.setLatLng([lat, lng]);
      carPosRef.current = { lat, lng, heading: targetHeading };
      if (tProg < 1) {
        carAnimRef.current = requestAnimationFrame(tick);
      } else {
        carAnimRef.current = null;
      }
    };

    carAnimRef.current = requestAnimationFrame(tick);
  }, [driverLocation]);

  // Driver live approach route line
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (driverLineOutlineRef.current) {
      driverLineOutlineRef.current.remove();
      driverLineOutlineRef.current = null;
    }
    if (driverLineRef.current) {
      driverLineRef.current.remove();
      driverLineRef.current = null;
    }

    if (driverRoute && driverRoute.coordinates.length >= 2) {
      driverLineOutlineRef.current = L.polyline(driverRoute.coordinates, {
        color: '#FFFFFF',
        weight: 9,
        opacity: 0.95,
        lineJoin: 'round',
        lineCap: 'round',
      }).addTo(map);

      driverLineRef.current = L.polyline(driverRoute.coordinates, {
        color: '#059669',
        weight: 5.5,
        opacity: 1,
        lineJoin: 'round',
        lineCap: 'round',
        dashArray: driverRoute.isFallback ? '7 7' : undefined,
      }).addTo(map);
    }
  }, [driverRoute]);

  useEffect(() => {
    const handleResize = () => mapRef.current?.invalidateSize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const handleZoomIn = () => mapRef.current?.zoomIn();
  const handleZoomOut = () => mapRef.current?.zoomOut();

  const isPinA = pinMode === 'A';
  const showCenterPin = pinMode === 'A' || pinMode === 'B';
  const badgeRoute = driverRoute ?? route;
  const isLiveDriverPill = Boolean(driverRoute && driverLocation);

  return (
    <div className="relative isolate z-0 h-full w-full overflow-hidden">
      <div ref={containerRef} className="z-0 h-full w-full" />

      {/* Center draggable pin */}
      {showCenterPin && (
        <div
          className="pointer-events-none fixed inset-x-0 top-[68px] z-[410] flex items-center justify-center transition-[bottom] duration-200"
          style={{ bottom: `${bottomOffsetPx}px` }}
        >
          <div className="relative flex flex-col items-center">
            {bottomOffsetPx <
              (typeof window !== 'undefined' ? window.innerHeight * 0.68 : 560) && (
              <div
                className={`mb-2 whitespace-nowrap rounded-full px-3 py-1 text-[11px] font-semibold shadow-md ring-1 backdrop-blur-md transition-all ${
                  isPinA
                    ? 'bg-white/95 text-[#111827] ring-[#10B981]/25'
                    : 'bg-[#111827]/92 text-white ring-black/10'
                } ${isDragging ? 'scale-95 opacity-80' : 'scale-100 opacity-100'}`}
              >
                {isPinA ? t.dragHintA : t.dragHintB}
              </div>
            )}

            <div
              className={`flex flex-col items-center transition-transform duration-150 ${
                isDragging ? '-translate-y-3 scale-105' : 'animate-pin-settle translate-y-0'
              }`}
            >
              <div
                className={`flex h-10 w-10 items-center justify-center rounded-full border-[3px] border-white shadow-[0_8px_20px_rgba(17,24,39,0.28)] ${
                  isPinA ? 'bg-[#10B981]' : 'bg-[#111827]'
                }`}
              >
                {isPinA ? (
                  <span className="h-3.5 w-3.5 rounded-full bg-white" />
                ) : (
                  <span className="h-3 w-3 rounded-[3px] bg-white" />
                )}
              </div>
              <div
                className={`-mt-0.5 h-4 w-[3px] rounded-b-full shadow-sm ${
                  isPinA ? 'bg-[#059669]' : 'bg-[#111827]'
                }`}
              />
            </div>

            <div
              className={`mt-0.5 h-2 rounded-full bg-[#111827]/25 transition-all duration-150 ${
                isDragging ? 'w-3 opacity-50' : 'w-4 opacity-80'
              }`}
            />
          </div>
        </div>
      )}

      {/* Floating Route Info pill (or Live Driver ETA pill!) */}
      {(badgeRoute || isRouting) && (
        <div
          className="pointer-events-none fixed inset-x-0 z-[430] flex justify-center pt-safe"
          style={{ top: '56px' }}
        >
          <div className="flex items-center gap-2.5 rounded-full bg-white/95 px-3.5 py-1.5 text-[12px] font-semibold text-[#111827] shadow-[0_6px_18px_rgba(17,24,39,0.14)] ring-1 ring-black/5 backdrop-blur-md">
            {isRouting && !isLiveDriverPill ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[#10B981]" />
                <span>{t.routeCalculating}</span>
              </>
            ) : badgeRoute ? (
              <>
                {isLiveDriverPill && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#ECFDF5] px-2 py-0.5 text-[10px] font-bold text-[#059669]">
                    <Radio className="h-3 w-3 animate-pulse" />
                    {t.driverLiveGps}
                  </span>
                )}
                <span className="inline-flex items-center gap-1 text-[#059669]">
                  <Route className="h-3.5 w-3.5" />
                  {badgeRoute.distanceKm} {t.kmUnit}
                </span>
                <span className="h-3 w-px bg-gray-200" />
                <span className="inline-flex items-center gap-1 text-[#111827]">
                  <Clock className="h-3.5 w-3.5 text-[#6B7280]" />
                  ~{formatDuration(badgeRoute.durationMin, lang)}
                </span>
              </>
            ) : null}
          </div>
        </div>
      )}

      {/* Floating right controls */}
      <div
        className="fixed right-3 z-[440] flex flex-col gap-2 transition-[bottom] duration-200 sm:right-4"
        style={{ bottom: `${bottomOffsetPx + 14}px` }}
      >
        <div className="hidden overflow-hidden rounded-2xl bg-white/95 shadow-[0_6px_20px_rgba(17,24,39,0.14)] ring-1 ring-black/5 backdrop-blur-md sm:flex sm:flex-col">
          <button
            type="button"
            onClick={handleZoomIn}
            aria-label="Zoom in"
            className="flex h-10 w-10 items-center justify-center text-[#111827] transition hover:bg-[#ECFDF5] hover:text-[#059669] active:scale-95"
          >
            <Plus className="h-4 w-4" strokeWidth={2.4} />
          </button>
          <div className="h-px bg-gray-100" />
          <button
            type="button"
            onClick={handleZoomOut}
            aria-label="Zoom out"
            className="flex h-10 w-10 items-center justify-center text-[#111827] transition hover:bg-[#ECFDF5] hover:text-[#059669] active:scale-95"
          >
            <Minus className="h-4 w-4" strokeWidth={2.4} />
          </button>
        </div>

        <button
          id="btn-locate-me"
          type="button"
          onClick={onLocateMe}
          disabled={isLocating}
          title={t.locateMe}
          aria-label={t.locateMe}
          className="flex h-12 items-center gap-2 rounded-2xl bg-white/95 px-3.5 text-[12px] font-bold text-[#111827] shadow-[0_6px_20px_rgba(17,24,39,0.16)] ring-1 ring-black/5 backdrop-blur-md transition hover:bg-[#ECFDF5] hover:text-[#059669] active:scale-95 disabled:opacity-70"
        >
          {isLocating ? (
            <Loader2 className="h-5 w-5 animate-spin text-[#10B981]" />
          ) : (
            <LocateFixed className="h-5 w-5 text-[#10B981]" strokeWidth={2.3} />
          )}
          <span className="hidden sm:inline">{t.locateMe}</span>
        </button>
      </div>
    </div>
  );
}
