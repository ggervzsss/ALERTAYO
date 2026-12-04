"use client";

/**
 * Leaflet map. Loaded only in the browser (see app-map.tsx).
 * Tiles come from the OpenStreetMap tile service and are used under its tile
 * usage policy: visible attribution, normal interactive use only, and no
 * bulk downloading or offline pre-caching of tiles.
 */
import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { createLeafletContext, LeafletContext, type LeafletContextInterface } from "@react-leaflet/core";
import { Circle, CircleMarker, Marker, Popup, TileLayer, Tooltip, useMap, useMapEvents } from "react-leaflet";
import { centerSummary } from "@/lib/domain/centers";
import { barangayName, CATEGORY_LABELS, RESPONSE_LABELS } from "@/lib/domain/constants";
import type { EvacuationCenter, GeoPoint, Incident, PinnedLocation, PublicIncident } from "@/lib/domain/types";
import { MAP_CENTER, MAP_ZOOM } from "@/lib/fixtures/geography";
import { formatManila } from "@/lib/time";
import { UserLocationLayer } from "./user-location";

/** "Open, 42 spaces left": the same status line as the centers list. */
function centerPopupStatus(c: EvacuationCenter): string {
  const s = centerSummary(c);
  return s.detail ? `${s.label}, ${s.detail.charAt(0).toLowerCase()}${s.detail.slice(1)}` : s.label;
}

export interface LeafletMapProps {
  centers?: EvacuationCenter[];
  publicIncidents?: PublicIncident[];
  staffIncidents?: Incident[];
  /** Link for an incident pin's popup. */
  incidentHref?: (i: Incident) => string;
  pin?: PinnedLocation | null;
  onPick?: (p: GeoPoint) => void;
  center?: GeoPoint;
  zoom?: number;
  className?: string;
  onTilesFailed?: () => void;
  /** Show the person's own live position, with a button to centre on it. */
  showUserLocation?: boolean;
  /** Told when the live position starts, or can't be shown (and why). */
  onUserLocationStatus?: (status: "starting" | "live" | "denied" | "unavailable", message?: string) => void;
  label: string;
}

const centerIcon = L.divIcon({
  className: "",
  html: `<div style="width:30px;height:30px;border-radius:8px;background:#1747c5;border:2px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.4);display:flex;align-items:center;justify-content:center;color:#fff;font:700 13px system-ui">EC</div>`,
  iconSize: [30, 30],
  iconAnchor: [15, 15],
});

const pinIcon = L.divIcon({
  className: "",
  html: `<div style="width:26px;height:26px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:#b91c1c;border:3px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.5)"></div>`,
  iconSize: [26, 26],
  iconAnchor: [13, 26],
});

/**
 * Stand-in for react-leaflet's MapContainer that survives being hidden.
 *
 * With Cache Components, Next.js keeps pages you navigate away from inside a
 * hidden React <Activity> instead of unmounting them. Their effects are cleaned
 * up while hidden and re-run when you come back. react-leaflet's MapContainer
 * calls map.remove() in that cleanup but keeps the destroyed map, so on return
 * every layer is re-added to a dead map and Leaflet throws. Here the map is
 * only destroyed once its element has actually left the document (a real
 * unmount); while the page is hidden it stays alive, and the layers simply
 * detach and re-attach.
 */
function PersistentMapContainer({
  center,
  zoom,
  className,
  children,
}: {
  center: L.LatLngExpression;
  zoom: number;
  className?: string;
  children: React.ReactNode;
}) {
  const [context, setContext] = useState<LeafletContextInterface | null>(null);
  const initial = useRef({ center, zoom });
  const mapRef = useRef<L.Map | null>(null);

  // Refs detach and re-attach as the page is hidden and shown; keep one map.
  const containerRef = useCallback((node: HTMLDivElement | null) => {
    if (!node || mapRef.current) return;
    // Mouse-wheel and trackpad zoom when the pointer is over the map (desktop web).
    const map = L.map(node, { scrollWheelZoom: true }).setView(initial.current.center, initial.current.zoom);
    mapRef.current = map;
    setContext(createLeafletContext(map));
  }, []);

  useEffect(() => {
    const map = context?.map;
    if (!map) return;
    // Coming back into view: the container may have been resized while hidden.
    map.invalidateSize();
    return () => {
      const el = map.getContainer();
      // Hidden pages keep their DOM; only tear down after a real unmount.
      setTimeout(() => {
        if (!el.isConnected) map.remove();
      }, 0);
    };
  }, [context]);

  return (
    <div ref={containerRef} className={className}>
      {context ? <LeafletContext value={context}>{children}</LeafletContext> : null}
    </div>
  );
}

function PickHandler({ onPick }: { onPick: (p: GeoPoint) => void }) {
  useMapEvents({
    click(e) {
      onPick({ lat: Number(e.latlng.lat.toFixed(6)), lng: Number(e.latlng.lng.toFixed(6)) });
    },
  });
  return null;
}

function FollowPin({ pin }: { pin: PinnedLocation | null | undefined }) {
  const map = useMap();
  const lastKey = useRef<string | null>(null);
  useEffect(() => {
    if (!pin) return;
    const key = `${pin.lat},${pin.lng}`;
    if (key !== lastKey.current) {
      lastKey.current = key;
      if (!map.getBounds().contains([pin.lat, pin.lng])) map.setView([pin.lat, pin.lng]);
    }
  }, [map, pin]);
  return null;
}

export default function LeafletMap({
  centers = [],
  publicIncidents = [],
  staffIncidents = [],
  incidentHref,
  pin,
  onPick,
  center = MAP_CENTER,
  zoom = MAP_ZOOM,
  className,
  onTilesFailed,
  showUserLocation = false,
  onUserLocationStatus,
  label,
}: LeafletMapProps) {
  const failures = useRef(0);
  const tileHandlers = useMemo(
    () => ({
      tileerror: () => {
        failures.current += 1;
        if (failures.current === 4) onTilesFailed?.();
      },
    }),
    [onTilesFailed],
  );

  return (
    <div className={className} role="region" aria-label={label}>
      <PersistentMapContainer center={[center.lat, center.lng]} zoom={zoom} className="h-full w-full rounded-lg">
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          maxZoom={19}
          eventHandlers={tileHandlers}
        />
        {publicIncidents.map((i) => (
          <Circle
            key={i.publicId}
            center={[i.approxArea.lat, i.approxArea.lng]}
            radius={450}
            pathOptions={{
              color: i.status === "resolved" ? "#475a76" : "#b91c1c",
              weight: 1,
              fillOpacity: 0.15,
            }}
          >
            <Popup>
              <strong>{CATEGORY_LABELS[i.category]}</strong> (approximate area)
              <br />
              {barangayName(i.barangay)} · {i.status === "resolved" ? "Resolved" : "Being addressed"}
              <br />
              Updated {formatManila(i.updatedAt)}
              <br />
              <em>Generalized ~1 km area. Exact locations are not shown publicly.</em>
            </Popup>
          </Circle>
        ))}
        {staffIncidents
          .filter((i) => i.pin)
          .map((i) => (
            <CircleMarker
              key={i.id}
              center={[i.pin!.lat, i.pin!.lng]}
              radius={9}
              pathOptions={{
                color: "#fff",
                weight: 2,
                fillColor: i.response === "resolved" ? "#475a76" : i.priority === "urgent" ? "#b91c1c" : "#c2410c",
                fillOpacity: 1,
              }}
            >
              <Popup>
                <strong>
                  {i.referenceNo} · {CATEGORY_LABELS[i.category]}
                </strong>
                <br />
                {RESPONSE_LABELS[i.response]} · {i.priority === "urgent" ? "Urgent" : "Not urgent"}
                <br />
                Updated {formatManila(i.updatedAt)}
                {incidentHref ? (
                  <>
                    <br />
                    <Link href={incidentHref(i)}>Open report</Link>
                  </>
                ) : null}
              </Popup>
            </CircleMarker>
          ))}
        {centers.map((c) => (
          <Marker key={c.id} position={[c.location.lat, c.location.lng]} icon={centerIcon} title={c.name} alt={c.name}>
            <Tooltip>{c.name}</Tooltip>
            <Popup>
              <strong>{c.name}</strong>
              <br />
              {centerPopupStatus(c)}
              <br />
              Updated {formatManila(c.updatedAt)}
              <br />
              {c.addressLabel}
            </Popup>
          </Marker>
        ))}
        {pin?.accuracyM ? <Circle center={[pin.lat, pin.lng]} radius={pin.accuracyM} pathOptions={{ weight: 1 }} /> : null}
        {pin ? <Marker position={[pin.lat, pin.lng]} icon={pinIcon} title="Report location" alt="Report location" /> : null}
        {onPick ? <PickHandler onPick={onPick} /> : null}
        <FollowPin pin={pin} />
        {showUserLocation ? <UserLocationLayer onStatus={onUserLocationStatus} /> : null}
      </PersistentMapContainer>
    </div>
  );
}
