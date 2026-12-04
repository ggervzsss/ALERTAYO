"use client";

/**
 * The person's own position on the map, kept up to date while the map is on
 * screen (a blue dot with an accuracy circle), plus a button to centre on it.
 * Only rendered inside the Leaflet map (leaflet-map.tsx).
 */
import L from "leaflet";
import { useCallback, useEffect, useRef, useState } from "react";
import { Circle, CircleMarker, Tooltip, useMap } from "react-leaflet";
import { LocateFixed, LocateOff } from "lucide-react";
import type { GeoPoint } from "@/lib/domain/types";
import { MAP_CENTER } from "@/lib/fixtures/geography";

interface Fix extends GeoPoint {
  accuracy: number;
}

type Status = "starting" | "live" | "denied" | "unavailable";

/** Within this distance of San Pedro, the map follows the first position it gets. */
const NEAR_M = 15000;

export function UserLocationLayer({ onStatus }: { onStatus?: (s: Status, message?: string) => void }) {
  const map = useMap();
  const [fix, setFix] = useState<Fix | null>(null);
  const [status, setStatus] = useState<Status>("starting");
  const centred = useRef(false);
  const wantCentre = useRef(false);
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const onStatusRef = useRef(onStatus);
  useEffect(() => {
    onStatusRef.current = onStatus;
  }, [onStatus]);

  const report = useCallback((s: Status, message?: string) => {
    setStatus(s);
    onStatusRef.current?.(s, message);
  }, []);

  useEffect(() => {
    if (!window.isSecureContext || !("geolocation" in navigator)) {
      const message = window.isSecureContext
        ? "This browser can't share your location."
        : "Your location can only be shown when ALERTAYO is opened over a secure (https) connection.";
      const t = setTimeout(() => report("unavailable", message), 0);
      return () => clearTimeout(t);
    }
    const id = navigator.geolocation.watchPosition(
      (pos) => {
        const next = { lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy: pos.coords.accuracy };
        setFix(next);
        report("live");
        const near = map.distance([next.lat, next.lng], [MAP_CENTER.lat, MAP_CENTER.lng]) < NEAR_M;
        if (wantCentre.current || (!centred.current && near)) {
          centred.current = true;
          wantCentre.current = false;
          map.setView([next.lat, next.lng], Math.max(map.getZoom(), 16));
        }
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          report("denied", "Location permission is off for this site, so your position isn't shown. Allow location in your browser's site settings to see it.");
        } else {
          report("unavailable", "Your location is unavailable right now. Check that location (GPS) is turned on.");
        }
      },
      { enableHighAccuracy: true, maximumAge: 10000, timeout: 30000 },
    );
    return () => navigator.geolocation.clearWatch(id);
  }, [map, report]);

  // Keep taps on the button from reaching the map (which would place a pin).
  const setButton = useCallback((el: HTMLButtonElement | null) => {
    buttonRef.current = el;
    if (el) {
      L.DomEvent.disableClickPropagation(el);
      L.DomEvent.disableScrollPropagation(el);
    }
  }, []);

  function centre() {
    if (fix) map.setView([fix.lat, fix.lng], Math.max(map.getZoom(), 16));
    else wantCentre.current = true;
  }

  const off = status === "denied" || status === "unavailable";

  return (
    <>
      {fix ? (
        <>
          <Circle
            center={[fix.lat, fix.lng]}
            radius={fix.accuracy}
            interactive={false}
            pathOptions={{ color: "#2563eb", weight: 1, fillColor: "#3b82f6", fillOpacity: 0.12 }}
          />
          <CircleMarker
            center={[fix.lat, fix.lng]}
            radius={8}
            pathOptions={{ color: "#fff", weight: 3, fillColor: "#2563eb", fillOpacity: 1 }}
          >
            <Tooltip>You are here (accurate to about {Math.round(fix.accuracy)} m)</Tooltip>
          </CircleMarker>
        </>
      ) : null}
      <button
        ref={setButton}
        type="button"
        onClick={centre}
        disabled={off}
        className="absolute right-2.5 bottom-6 z-1000 inline-flex size-11 items-center justify-center rounded-lg border-2 border-black/20 bg-white text-blue-700 shadow hover:bg-gray-50 disabled:text-gray-400"
        aria-label={off ? "Your location is not available" : "Centre the map on my location"}
        title={off ? "Your location is not available" : "My location"}
      >
        {off ? <LocateOff className="size-5" aria-hidden /> : <LocateFixed className={status === "starting" ? "size-5 animate-pulse" : "size-5"} aria-hidden />}
      </button>
    </>
  );
}
