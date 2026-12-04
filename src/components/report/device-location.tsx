"use client";

import { useState } from "react";
import { LocateFixed } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { PinnedLocation } from "@/lib/domain/types";

type State = { kind: "idle" } | { kind: "requesting" } | { kind: "error"; message: string };

const FALLBACK = "Enter the location in words or place a pin on the map.";

function getPosition(options: PositionOptions): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) => navigator.geolocation.getCurrentPosition(resolve, reject, options));
}

/**
 * Gets this phone's position once, only when the person presses the button.
 * Tries GPS first; if that is slow or unavailable (indoors, desktop), falls
 * back to a quicker network-based position.
 */
export async function locateDevice(): Promise<PinnedLocation> {
  let pos: GeolocationPosition;
  try {
    pos = await getPosition({ enableHighAccuracy: true, timeout: 12000, maximumAge: 0 });
  } catch (err) {
    const e = err as GeolocationPositionError;
    if (e.code === e.PERMISSION_DENIED) throw e;
    pos = await getPosition({ enableHighAccuracy: false, timeout: 15000, maximumAge: 5 * 60 * 1000 });
  }
  return {
    lat: Number(pos.coords.latitude.toFixed(6)),
    lng: Number(pos.coords.longitude.toFixed(6)),
    accuracyM: Math.round(pos.coords.accuracy),
    source: "device",
  };
}

/** Why device location can't work here, or null if it can. */
export function locationUnavailableReason(): string | null {
  if (typeof window === "undefined") return null;
  if (!window.isSecureContext) {
    return "Device location only works when ALERTAYO is opened over a secure (https) connection.";
  }
  if (!("geolocation" in navigator)) return "Device location is not available in this browser.";
  return null;
}

export function DeviceLocationButton({ onLocated }: { onLocated: (pin: PinnedLocation) => void }) {
  const [state, setState] = useState<State>({ kind: "idle" });

  async function request() {
    const reason = locationUnavailableReason();
    if (reason) {
      setState({ kind: "error", message: `${reason} ${FALLBACK}` });
      return;
    }
    setState({ kind: "requesting" });
    try {
      const pin = await locateDevice();
      setState({ kind: "idle" });
      onLocated(pin);
    } catch (err) {
      const e = err as GeolocationPositionError;
      const message =
        e?.code === 1
          ? "Location permission is turned off for this site. Allow location in your browser's site settings and try again, or " +
            FALLBACK.charAt(0).toLowerCase() +
            FALLBACK.slice(1)
          : e?.code === 3
            ? `Getting your location took too long. Move near a window or outdoors and try again, or ${FALLBACK.charAt(0).toLowerCase()}${FALLBACK.slice(1)}`
            : `Your location is unavailable right now. Check that location (GPS) is turned on. ${FALLBACK}`;
      setState({ kind: "error", message });
    }
  }

  return (
    <div className="space-y-1.5">
      <Button type="button" variant="outline" onClick={request} disabled={state.kind === "requesting"}>
        <LocateFixed aria-hidden /> {state.kind === "requesting" ? "Getting location…" : "Use my device location"}
      </Button>
      <p className="text-xs text-muted-foreground">Your browser will ask for permission. Used only for this report.</p>
      {state.kind === "error" ? (
        <p role="alert" className="text-sm font-medium text-orange-900">
          {state.message}
        </p>
      ) : null}
    </div>
  );
}
