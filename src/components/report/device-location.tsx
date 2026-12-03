"use client";

import { useState } from "react";
import { LocateFixed } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { PinnedLocation } from "@/lib/domain/types";

type State = { kind: "idle" } | { kind: "requesting" } | { kind: "error"; message: string };

/** Asks for the device location only when the person presses the button. */
export function DeviceLocationButton({ onLocated }: { onLocated: (pin: PinnedLocation) => void }) {
  const [state, setState] = useState<State>({ kind: "idle" });

  function request() {
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      setState({ kind: "error", message: "Device location is not available in this browser. Enter the location in words or place a pin on the map." });
      return;
    }
    setState({ kind: "requesting" });
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setState({ kind: "idle" });
        onLocated({
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
          accuracyM: Math.round(pos.coords.accuracy),
          source: "device",
        });
      },
      (err) => {
        const message =
          err.code === err.PERMISSION_DENIED
            ? "Location permission was denied. That's okay — enter the location in words or place a pin on the map."
            : err.code === err.TIMEOUT
              ? "Getting your location took too long. Enter the location in words or place a pin on the map."
              : "Your location is unavailable right now. Enter the location in words or place a pin on the map.";
        setState({ kind: "error", message });
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 },
    );
  }

  return (
    <div className="space-y-1.5">
      <Button type="button" variant="outline" onClick={request} disabled={state.kind === "requesting"}>
        <LocateFixed aria-hidden /> {state.kind === "requesting" ? "Getting location…" : "Use my device location"}
      </Button>
      <p className="text-xs text-muted-foreground">Optional. Your browser will ask for permission. Used only for this report.</p>
      {state.kind === "error" ? (
        <p role="alert" className="text-sm font-medium text-orange-900">
          {state.message}
        </p>
      ) : null}
    </div>
  );
}
