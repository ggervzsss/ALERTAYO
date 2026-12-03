/**
 * The contract between the interface and the data/back-end layer.
 *
 * The prototype implements it with `MockBackend` (IndexedDB in this browser).
 * A production implementation could use Supabase: PostgreSQL tables for each
 * model, Supabase Auth instead of the persona `actor` argument, Storage for
 * photographs, Realtime channels instead of `subscribeToChanges`, and
 * row-level security that mirrors `src/lib/domain/permissions.ts`.
 */
import type { CenterUpdateInput } from "../domain/centers";
import type { IncidentFilters } from "../domain/incident-query";
import type { IncidentAction } from "../domain/workflow";
import type {
  Advisory,
  AdvisoryLevel,
  EvacuationCenter,
  Incident,
  IncidentEvent,
  Persona,
  PhotoAttachment,
  PublicIncident,
  ReportInput,
  ReportSource,
} from "../domain/types";

export interface SubmissionEnvelope {
  /** Client-generated idempotency key. */
  clientId: string;
  source: ReportSource;
  /** Resident who owns the report (null for assistance-desk entries). */
  ownerId: string | null;
  /** When the report was created on the device. */
  reportedAt: string;
  input: ReportInput;
}

export interface SubmitResult {
  incident: Incident;
  /** True when this client ID had already been received (no new records created). */
  alreadyReceived: boolean;
}

export interface IncidentDetail {
  incident: Incident;
  /** Events the actor may see, oldest first. */
  events: IncidentEvent[];
}

export interface AdvisoryInput {
  title: string;
  message: string;
  level: AdvisoryLevel;
  affectedAreas: string[];
  recommendedActions: string[];
}

export interface AdvisoryUpdateInput extends AdvisoryInput {
  changeSummary: string;
}

export interface AlertayoBackend {
  // Public information (no sign-in required)
  listAdvisories(): Promise<Advisory[]>;
  getAdvisory(id: string): Promise<Advisory | null>;
  listCenters(): Promise<EvacuationCenter[]>;
  listPublicIncidents(): Promise<PublicIncident[]>;

  // Reports
  submitReport(actor: Persona, submission: SubmissionEnvelope): Promise<SubmitResult>;
  uploadPhoto(actor: Persona, clientId: string, photo: PhotoAttachment): Promise<Incident>;
  listIncidents(actor: Persona, filters?: IncidentFilters): Promise<Incident[]>;
  getIncident(actor: Persona, id: string): Promise<IncidentDetail>;
  findIncidentByClientId(actor: Persona, clientId: string): Promise<Incident | null>;
  performAction(actor: Persona, incidentId: string, action: IncidentAction): Promise<IncidentDetail>;

  // Advisories and centers management (city personnel)
  publishAdvisory(actor: Persona, input: AdvisoryInput): Promise<Advisory>;
  issueAdvisoryUpdate(actor: Persona, originalId: string, input: AdvisoryUpdateInput): Promise<Advisory>;
  updateCenter(actor: Persona, id: string, input: CenterUpdateInput): Promise<EvacuationCenter>;
}
