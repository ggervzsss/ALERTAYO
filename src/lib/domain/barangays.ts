import type { BarangayId, GeoPoint } from "./types";

/** The 27 barangays of San Pedro, Laguna. Coordinates: OpenStreetMap contributors (ODbL). */
export const BARANGAY_LIST: { id: BarangayId; name: string; lat: number; lng: number }[] = [
  { id: "bagong-silang", name: "Bagong Silang", lat: 14.33460, lng: 121.02398 },
  { id: "calendola", name: "Calendola", lat: 14.34231, lng: 121.03620 },
  { id: "chrysanthemum", name: "Chrysanthemum", lat: 14.34195, lng: 121.04653 },
  { id: "cuyab", name: "Cuyab", lat: 14.37421, lng: 121.05764 },
  { id: "estrella", name: "Estrella", lat: 14.33462, lng: 121.01959 },
  { id: "fatima", name: "Fatima", lat: 14.35517, lng: 121.05363 },
  { id: "gsis", name: "G.S.I.S.", lat: 14.36394, lng: 121.05677 },
  { id: "landayan", name: "Landayan", lat: 14.35251, lng: 121.06724 },
  { id: "langgam", name: "Langgam", lat: 14.32692, lng: 121.01783 },
  { id: "laram", name: "Laram", lat: 14.32941, lng: 121.02327 },
  { id: "magsaysay", name: "Magsaysay", lat: 14.33778, lng: 121.03291 },
  { id: "maharlika", name: "Maharlika", lat: 14.35963, lng: 121.04512 },
  { id: "narra", name: "Narra", lat: 14.33135, lng: 121.02613 },
  { id: "nueva", name: "Nueva", lat: 14.36193, lng: 121.05658 },
  { id: "pacita-1", name: "Pacita 1", lat: 14.34339, lng: 121.05811 },
  { id: "pacita-2", name: "Pacita 2", lat: 14.34955, lng: 121.05518 },
  { id: "poblacion", name: "Poblacion", lat: 14.36475, lng: 121.05891 },
  { id: "riverside", name: "Riverside", lat: 14.33268, lng: 121.02728 },
  { id: "rosario", name: "Rosario", lat: 14.33815, lng: 121.04659 },
  { id: "sampaguita-village", name: "Sampaguita Village", lat: 14.34466, lng: 121.03572 },
  { id: "san-antonio", name: "San Antonio", lat: 14.36552, lng: 121.04265 },
  { id: "san-lorenzo-ruiz", name: "San Lorenzo Ruiz", lat: 14.35127, lng: 121.05245 },
  { id: "san-roque", name: "San Roque", lat: 14.36705, lng: 121.06135 },
  { id: "san-vicente", name: "San Vicente", lat: 14.35620, lng: 121.04810 },
  { id: "santo-nino", name: "Santo Niño", lat: 14.36640, lng: 121.05734 },
  { id: "united-bayanihan", name: "United Bayanihan", lat: 14.33487, lng: 121.02884 },
  { id: "united-better-living", name: "United Better Living", lat: 14.33695, lng: 121.02149 },
];

export const BARANGAY_CENTROIDS: Record<BarangayId, GeoPoint> = Object.fromEntries(
  BARANGAY_LIST.map((b) => [b.id, { lat: b.lat, lng: b.lng }]),
);
