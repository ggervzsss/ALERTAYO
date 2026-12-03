/**
 * The contract between the interface and the data layer.
 *
 * `SupabaseBackend` implements it for the app (the server identifies the caller
 * from their session, so `actor` is informational there). `MockBackend`
 * implements it in IndexedDB for the unit tests, applying the same rules.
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
  // Shared information (any signed-in account)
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
