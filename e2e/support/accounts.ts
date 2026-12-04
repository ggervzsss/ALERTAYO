/**
 * Test accounts for the local Supabase stack that the Playwright suite runs
 * against (`npm run e2e:stack`). They exist only in that Docker database and
 * are created by e2e/global-setup.ts; the emails match what supabase/seed.sql
 * expects. Never use this password anywhere else.
 */
export const LOCAL_TEST_PASSWORD = "local-e2e-only-2026";

export type TestRole = "resident" | "barangay" | "city" | "responder";

export interface TestAccount {
  key: string;
  email: string;
  fullName: string;
  role: TestRole;
  barangayId: string | null;
  phone: string | null;
  title?: string;
}

const domain = "alert-tayo.vercel.app";

export const ACCOUNTS: TestAccount[] = [
  { key: "city", email: `operations@${domain}`, fullName: "City Operations Desk", role: "city", barangayId: null, phone: null, title: "City Operations Center" },
  { key: "landayan", email: `brgy.landayan@${domain}`, fullName: "Barangay Landayan Operations", role: "barangay", barangayId: "landayan", phone: "0917 000 0001", title: "Barangay operations" },
  { key: "poblacion", email: `brgy.poblacion@${domain}`, fullName: "Barangay Poblacion Operations", role: "barangay", barangayId: "poblacion", phone: "0917 000 0002", title: "Barangay operations" },
  { key: "pacita", email: `brgy.pacita1@${domain}`, fullName: "Barangay Pacita 1 Operations", role: "barangay", barangayId: "pacita-1", phone: "0917 000 0003", title: "Barangay operations" },
  { key: "alpha", email: `team.alpha@${domain}`, fullName: "Rescue Team Alpha", role: "responder", barangayId: null, phone: "0917 000 0004", title: "Rescue" },
  { key: "bravo", email: `team.bravo@${domain}`, fullName: "Road Clearing Team Bravo", role: "responder", barangayId: null, phone: "0917 000 0005", title: "Road clearing" },
  { key: "ana", email: `ana.delacruz@${domain}`, fullName: "Ana Dela Cruz", role: "resident", barangayId: "landayan", phone: "0917 000 0006" },
  { key: "ben", email: `ben.santos@${domain}`, fullName: "Benjamin Santos", role: "resident", barangayId: "poblacion", phone: "0917 000 0007" },
  { key: "carla", email: `carla.mendoza@${domain}`, fullName: "Carla Mendoza", role: "resident", barangayId: "pacita-1", phone: "0917 000 0008" },
  { key: "rodel", email: `rodel.villanueva@${domain}`, fullName: "Rodel Villanueva", role: "resident", barangayId: "san-vicente", phone: "0917 000 0009" },
];

export function account(key: string): TestAccount {
  const a = ACCOUNTS.find((x) => x.key === key);
  if (!a) throw new Error(`No test account "${key}"`);
  return a;
}

/** Accounts the specs sign in as; each gets a saved session in e2e/.auth. */
export const SIGNED_IN = ["ana", "city", "landayan", "alpha"] as const;
export type SignedInKey = (typeof SIGNED_IN)[number];
export const authFile = (key: SignedInKey) => `e2e/.auth/${key}.json`;
