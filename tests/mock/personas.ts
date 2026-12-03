import type { Persona } from "@/lib/domain/types";

/**
 * Accounts used by the in-memory test backend. Selecting one here is not
 * authentication; the production app signs in through Supabase.
 */
export const PERSONAS: Persona[] = [
  {
    id: "public",
    role: "public",
    name: "Public visitor",
    title: "Not signed in",
    barangay: null,
  },
  {
    id: "res-ana",
    role: "resident",
    name: "Ana Dela Paz",
    title: "Resident · Landayan",
    barangay: "landayan",
  },
  {
    id: "res-ben",
    role: "resident",
    name: "Ben Santos",
    title: "Resident · Poblacion",
    barangay: "poblacion",
  },
  {
    id: "brgy-a",
    role: "barangay",
    name: "Rosa Lim",
    title: "Barangay personnel · Landayan",
    barangay: "landayan",
  },
  {
    id: "brgy-b",
    role: "barangay",
    name: "Mark Reyes",
    title: "Barangay personnel · Poblacion",
    barangay: "poblacion",
  },
  {
    id: "city-ops",
    role: "city",
    name: "Lea Garcia",
    title: "City personnel · Operations",
    barangay: null,
  },
  {
    id: "resp-alpha",
    role: "responder",
    name: "Responder Team Alpha",
    title: "Responder · Team Alpha",
    barangay: null,
  },
  {
    id: "resp-bravo",
    role: "responder",
    name: "Responder Team Bravo",
    title: "Responder · Team Bravo",
    barangay: null,
  },
];

/** Synthetic residents who own seeded reports but are not selectable personas. */
export const OTHER_SEED_RESIDENTS: Persona[] = [
  {
    id: "res-carla",
    role: "resident",
    name: "Carla Ramos",
    title: "Resident · Landayan",
    barangay: "landayan",
  },
];

export const PUBLIC_PERSONA = PERSONAS[0];

export function getPersona(id: string | null | undefined): Persona | undefined {
  return [...PERSONAS, ...OTHER_SEED_RESIDENTS].find((p) => p.id === id);
}

export function responders(): Persona[] {
  return PERSONAS.filter((p) => p.role === "responder");
}
