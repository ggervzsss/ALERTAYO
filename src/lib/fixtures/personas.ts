import type { Persona } from "../domain/types";

/**
 * Predefined demo personas. Names are synthetic and contact details are
 * placeholders. Selecting a persona is NOT authentication.
 */
export const PERSONAS: Persona[] = [
  {
    id: "public",
    role: "public",
    name: "Public visitor",
    title: "Not signed in",
    barangay: null,
    description: "Can view sample advisories, evacuation centers, preparedness tips, and the public map.",
    contactPlaceholder: "—",
  },
  {
    id: "res-ana",
    role: "resident",
    name: "Ana Dela Paz (demo)",
    title: "Resident · Demo Barangay A",
    barangay: "demo-a",
    description: "Creates reports and sees only her own report history.",
    contactPlaceholder: "09XX-XXX-0001 (placeholder)",
  },
  {
    id: "res-ben",
    role: "resident",
    name: "Ben Santos (demo)",
    title: "Resident · Demo Barangay B",
    barangay: "demo-b",
    description: "Creates reports and sees only his own report history.",
    contactPlaceholder: "09XX-XXX-0002 (placeholder)",
  },
  {
    id: "brgy-a",
    role: "barangay",
    name: "Rosa Lim (demo)",
    title: "Barangay personnel · Demo Barangay A",
    barangay: "demo-a",
    description: "Reviews and manages incidents in Demo Barangay A only.",
    contactPlaceholder: "Barangay desk A (placeholder)",
  },
  {
    id: "brgy-b",
    role: "barangay",
    name: "Mark Reyes (demo)",
    title: "Barangay personnel · Demo Barangay B",
    barangay: "demo-b",
    description: "Reviews and manages incidents in Demo Barangay B only.",
    contactPlaceholder: "Barangay desk B (placeholder)",
  },
  {
    id: "city-ops",
    role: "city",
    name: "Lea Garcia (demo)",
    title: "City personnel · Operations (demo)",
    barangay: null,
    description:
      "Sees incidents across both demo barangays, coordinates assignments, and manages sample advisories and center information.",
    contactPlaceholder: "City operations desk (placeholder)",
  },
  {
    id: "resp-alpha",
    role: "responder",
    name: "Responder Team Alpha (demo)",
    title: "Responder · Team Alpha",
    barangay: null,
    description: "Sees only incidents assigned to Team Alpha and records response progress.",
    contactPlaceholder: "Team Alpha radio (placeholder)",
  },
  {
    id: "resp-bravo",
    role: "responder",
    name: "Responder Team Bravo (demo)",
    title: "Responder · Team Bravo",
    barangay: null,
    description: "Sees only incidents assigned to Team Bravo and records response progress.",
    contactPlaceholder: "Team Bravo radio (placeholder)",
  },
];

/** Synthetic residents who own seeded reports but are not selectable personas. */
export const OTHER_SEED_RESIDENTS: Persona[] = [
  {
    id: "res-carla",
    role: "resident",
    name: "Carla Ramos (demo)",
    title: "Resident · Demo Barangay A",
    barangay: "demo-a",
    description: "Seed-data resident.",
    contactPlaceholder: "09XX-XXX-0003 (placeholder)",
  },
];

export const PUBLIC_PERSONA = PERSONAS[0];

export function getPersona(id: string | null | undefined): Persona | undefined {
  return [...PERSONAS, ...OTHER_SEED_RESIDENTS].find((p) => p.id === id);
}

export function responders(): Persona[] {
  return PERSONAS.filter((p) => p.role === "responder");
}
