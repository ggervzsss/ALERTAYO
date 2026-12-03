/** Random identifiers. Uses crypto.randomUUID where available. */
export function newId(prefix = ""): string {
  const uuid =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
  return prefix ? `${prefix}_${uuid}` : uuid;
}

/** Unique client-generated ID for one report submission (idempotency key). */
export function newClientSubmissionId(): string {
  return newId("sub");
}

export function formatReferenceNo(n: number, year = new Date().getFullYear()): string {
  return `AT-${year}-${String(n).padStart(5, "0")}`;
}
