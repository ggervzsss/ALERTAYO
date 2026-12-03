"use client";

/**
 * Leaflet map. Loaded only in the browser (see demo-map.tsx).
 * Tiles come from the OpenStreetMap tile service and are used under its tile
 * usage policy: visible attribution, normal interactive use only, and no
 * bulk downloading or offline pre-caching of tiles.
 */
import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { useEffect, useMemo, useRef } from "react";
import { Circle, CircleMarker, MapContainer, Marker, Polygon, Popup, TileLayer, Tooltip, useMap, useMapEvents } from "react-leaflet";
import { availableSpaces } from "@/lib/domain/centers";
import { barangayName, CATEGORY_LABELS, CENTER_STATUS_LABELS, RESPONSE_LABELS } from "@/lib/domain/constants";
import type { EvacuationCenter, GeoPoint, HazardArea, Incident, PinnedLocation, PublicIncident } from "@/lib/domain/types";
import { MAP_CENTER, MAP_ZOOM } from "@/lib/fixtures/geography";
import { formatManila } from "@/lib/time";

export interface LeafletMapProps {
  centers?: EvacuationCenter[];
  hazards?: HazardArea[];
  publicIncidents?: PublicIncident[];
  staffIncidents?: Incident[];
  pin?: PinnedLocation | null;
  onPick?: (p: GeoPoint) => void;
  center?: GeoPoint;
  zoom?: number;
  className?: string;
  onTilesFailed?: () => void;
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
  hazards = [],
  publicIncidents = [],
  staffIncidents = [],
  pin,
  onPick,
  center = MAP_CENTER,
  zoom = MAP_ZOOM,
  className,
  onTilesFailed,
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
      <MapContainer center={[center.lat, center.lng]} zoom={zoom} scrollWheelZoom={false} className="h-full w-full rounded-lg">
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          maxZoom={19}
          eventHandlers={tileHandlers}
        />
        {hazards.map((h) => (
          <Polygon
            key={h.id}
            positions={h.polygon.map((p) => [p.lat, p.lng])}
            pathOptions={{ color: "#c2410c", weight: 2, dashArray: "6 4", fillColor: "#fb923c", fillOpacity: 0.25 }}
          >
            <Popup>
              <strong>{h.name}</strong>
              <br />
              {h.description}
            </Popup>
          </Polygon>
        ))}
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
              </Popup>
            </CircleMarker>
          ))}
        {centers.map((c) => (
          <Marker key={c.id} position={[c.location.lat, c.location.lng]} icon={centerIcon} title={c.name} alt={c.name}>
            <Tooltip>{c.name}</Tooltip>
            <Popup>
              <strong>{c.name}</strong>
              <br />
              {CENTER_STATUS_LABELS[c.status]} · {availableSpaces(c)} of {c.capacity} spaces available
              <br />
              Updated {formatManila(c.updatedAt)}
              <br />
              <em>Fictional demo facility.</em>
            </Popup>
          </Marker>
        ))}
        {pin?.accuracyM ? <Circle center={[pin.lat, pin.lng]} radius={pin.accuracyM} pathOptions={{ weight: 1 }} /> : null}
        {pin ? <Marker position={[pin.lat, pin.lng]} icon={pinIcon} title="Report location" alt="Report location" /> : null}
        {onPick ? <PickHandler onPick={onPick} /> : null}
        <FollowPin pin={pin} />
      </MapContainer>
    </div>
  );
}
