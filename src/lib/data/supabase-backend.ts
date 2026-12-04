/**
 * SupabaseBackend — the production data layer.
 *
 * Every call goes through the SECURITY DEFINER API functions defined in
 * supabase/migrations/*_api.sql, which identify the caller from their session
 * and enforce role and workflow rules on the server. Photos are stored in the
 * private "incident-photos" bucket and shown through short-lived signed URLs.
 */
import type { PostgrestError, SupabaseClient } from "@supabase/supabase-js";
import { FunctionsHttpError } from "@supabase/supabase-js";
import type { CenterUpdateInput } from "../domain/centers";
import { NetworkError, NotFoundError, PermissionError, ValidationError, WorkflowError } from "../domain/errors";
import { filterIncidents, type IncidentFilters } from "../domain/incident-query";
import type {
  Advisory,
  BarangayId,
  EvacuationCenter,
  Incident,
  Persona,
  PhotoAttachment,
  PublicIncident,
  Role,
} from "../domain/types";
import type { IncidentAction } from "../domain/workflow";
import type {
  AdvisoryInput,
  AdvisoryUpdateInput,
  AlertayoBackend,
  IncidentDetail,
  SubmissionEnvelope,
  SubmitResult,
} from "./backend";

export const OFFLINE_MESSAGE = "You're offline. Check your connection and try again.";
const PHOTO_BUCKET = "incident-photos";

export interface ResponderOption extends Persona {
  activeAssignments: number;
}

export interface StaffAccount {
  id: string;
  role: Exclude<Role, "public" | "resident">;
  name: string;
  title: string | null;
  barangay: BarangayId | null;
  email: string;
  isActive: boolean;
  createdAt: string;
  lastSignInAt: string | null;
}

export interface SignUpInput {
  email: string;
  password: string;
  fullName: string;
  barangayId: string;
  phone: string;
  consent: boolean;
}

export interface StaffInput {
  email: string;
  password: string;
  fullName: string;
  title: string;
  role: StaffAccount["role"];
  barangayId?: string;
  /** Required for every account type except city operations. */
  phone?: string;
}

export interface ProfileUpdate {
  name: string;
  phone: string;
  barangay: BarangayId | null;
}

function looksLikeNetworkFailure(message: string): boolean {
  return /failed to fetch|load failed|network ?error|networkerror|fetch failed|timed? ?out/i.test(message);
}

/** Converts a PostgREST error from the API functions into a domain error. */
export function mapPostgrestError(error: PostgrestError): Error {
  const message = error.message || "Something went wrong.";
  switch (error.code) {
    case "28000":
    case "PGRST301":
    case "PGRST303":
      return new PermissionError("Your session has ended. Please sign in again.");
    case "42501":
      return new PermissionError(message);
    case "P0002":
    case "22P02":
      return new NotFoundError(message === "Report not found." ? message : "Not found.");
    case "22023": {
      let fieldErrors: Record<string, string> = {};
      try {
        fieldErrors = JSON.parse(error.details || "{}") as Record<string, string>;
      } catch {
        // Keep the general message.
      }
      return new ValidationError(fieldErrors, message);
    }
    case "P0001":
      return new WorkflowError(message);
    default:
      if (!error.code || looksLikeNetworkFailure(message)) {
        return new NetworkError("Can't reach ALERTAYO right now. Check your connection and try again.");
      }
      return new Error(message);
  }
}

function dataUrlToBlob(dataUrl: string): Blob {
  const [head, body] = dataUrl.split(",", 2);
  const mime = /data:([^;]+)/.exec(head)?.[1] ?? "application/octet-stream";
  const binary = atob(body ?? "");
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}

const EXTENSIONS: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

async function functionError(error: unknown): Promise<Error> {
  if (error instanceof FunctionsHttpError) {
    try {
      const body = (await error.context.json()) as { error?: string; fieldErrors?: Record<string, string> };
      if (body.fieldErrors && Object.keys(body.fieldErrors).length) {
        return new ValidationError(body.fieldErrors, body.error ?? "Please check the highlighted fields.");
      }
      return new Error(body.error ?? "Something went wrong.");
    } catch {
      return new Error("Something went wrong.");
    }
  }
  const message = error instanceof Error ? error.message : String(error);
  if (looksLikeNetworkFailure(message)) return new NetworkError(OFFLINE_MESSAGE);
  return new Error(message);
}

export class SupabaseBackend implements AlertayoBackend {
  constructor(private readonly sb: SupabaseClient) {}

  get client(): SupabaseClient {
    return this.sb;
  }

  private async rpc<T>(fn: string, args?: Record<string, unknown>): Promise<T> {
    if (typeof navigator !== "undefined" && navigator.onLine === false) throw new NetworkError(OFFLINE_MESSAGE);
    let result;
    try {
      result = await this.sb.rpc(fn, args);
    } catch (err) {
      throw new NetworkError(err instanceof Error && !looksLikeNetworkFailure(err.message) ? err.message : OFFLINE_MESSAGE);
    }
    if (result.error) throw mapPostgrestError(result.error);
    return result.data as T;
  }

  // ---- Accounts ---------------------------------------------------------

  async signUp(input: SignUpInput): Promise<void> {
    const { error } = await this.sb.functions.invoke("accounts", { body: { action: "signup", ...input } });
    if (error) throw await functionError(error);
  }

  async createStaffAccount(input: StaffInput): Promise<void> {
    const { error } = await this.sb.functions.invoke("accounts", { body: { action: "create_staff", ...input } });
    if (error) throw await functionError(error);
  }

  async changePassword(password: string): Promise<void> {
    if (typeof navigator !== "undefined" && navigator.onLine === false) throw new NetworkError(OFFLINE_MESSAGE);
    if (password.length < 8) throw new ValidationError({ password: "Use at least 8 characters." }, "Use at least 8 characters.");
    const { error } = await this.sb.auth.updateUser({ password });
    if (error) {
      if (/different from the old/i.test(error.message)) {
        throw new ValidationError({ password: "Choose a password different from your current one." }, "Choose a new password.");
      }
      throw new Error(error.message);
    }
  }

  getMyProfile(): Promise<Persona> {
    return this.rpc<Persona>("get_my_profile");
  }

  updateMyProfile(input: ProfileUpdate): Promise<Persona> {
    return this.rpc<Persona>("update_my_profile", { p: input });
  }

  listResponders(): Promise<ResponderOption[]> {
    return this.rpc<ResponderOption[]>("list_responders");
  }

  listStaff(): Promise<StaffAccount[]> {
    return this.rpc<StaffAccount[]>("list_staff");
  }

  setStaffActive(id: string, active: boolean): Promise<StaffAccount[]> {
    return this.rpc<StaffAccount[]>("set_staff_active", { p_id: id, p_active: active });
  }

  // ---- Public information -----------------------------------------------

  listAdvisories(): Promise<Advisory[]> {
    return this.rpc<Advisory[]>("list_advisories");
  }

  async getAdvisory(id: string): Promise<Advisory | null> {
    try {
      return await this.rpc<Advisory | null>("get_advisory", { p_id: id });
    } catch (err) {
      if (err instanceof NotFoundError) return null;
      throw err;
    }
  }

  listCenters(): Promise<EvacuationCenter[]> {
    return this.rpc<EvacuationCenter[]>("list_centers");
  }

  listPublicIncidents(): Promise<PublicIncident[]> {
    return this.rpc<PublicIncident[]>("list_public_incidents");
  }

  // ---- Reports ----------------------------------------------------------

  async submitReport(actor: Persona, s: SubmissionEnvelope): Promise<SubmitResult> {
    const photo = s.input.photo;
    const input = { ...s.input, photo: null };
    const result = await this.rpc<SubmitResult>("submit_report", {
      p: {
        clientId: s.clientId,
        source: s.source,
        reportedAt: s.reportedAt,
        hasPhoto: Boolean(photo),
        photoName: photo?.name ?? null,
        input,
      },
    });
    if (photo && result.incident.photo.status === "pending_upload") {
      try {
        const incident = await this.uploadPhoto(actor, s.clientId, photo);
        return { ...result, incident };
      } catch {
        // The report itself is received. The device keeps the photo and retries it separately.
      }
    }
    return result;
  }

  async uploadPhoto(_actor: Persona, clientId: string, photo: PhotoAttachment): Promise<Incident> {
    if (typeof navigator !== "undefined" && navigator.onLine === false) throw new NetworkError(OFFLINE_MESSAGE);
    const blob = dataUrlToBlob(photo.dataUrl);
    const path = `${clientId}/photo.${EXTENSIONS[blob.type] ?? "jpg"}`;
    const { error } = await this.sb.storage.from(PHOTO_BUCKET).upload(path, blob, {
      contentType: blob.type,
      upsert: false,
      cacheControl: "31536000",
    });
    // A retry after a lost confirmation finds the file already there; that is fine.
    if (error && !/exists|duplicate/i.test(error.message)) {
      throw looksLikeNetworkFailure(error.message)
        ? new NetworkError("The photo could not be sent. It is still saved on this device.")
        : new Error(`The photo could not be sent: ${error.message}`);
    }
    return this.rpc<Incident>("attach_photo", {
      p_client_id: clientId,
      p_path: path,
      p_name: photo.name,
      p_type: blob.type,
      p_size: blob.size,
    });
  }

  async photoUrl(path: string): Promise<string> {
    const { data, error } = await this.sb.storage.from(PHOTO_BUCKET).createSignedUrl(path, 60 * 60);
    if (error || !data) throw new Error("The photo could not be loaded.");
    return data.signedUrl;
  }

  async listIncidents(_actor: Persona, filters?: IncidentFilters): Promise<Incident[]> {
    const all = await this.rpc<Incident[]>("list_incidents");
    return filterIncidents(all, filters ?? {});
  }

  getIncident(_actor: Persona, id: string): Promise<IncidentDetail> {
    return this.rpc<IncidentDetail>("get_incident", { p_id: id });
  }

  findIncidentByClientId(_actor: Persona, clientId: string): Promise<Incident | null> {
    return this.rpc<Incident | null>("find_incident_by_client_id", { p_client_id: clientId });
  }

  performAction(_actor: Persona, incidentId: string, action: IncidentAction): Promise<IncidentDetail> {
    const payload =
      action.type === "assign"
        ? { type: "assign", responderId: action.responder?.id ?? null, instructions: action.instructions ?? "" }
        : action;
    return this.rpc<IncidentDetail>("perform_incident_action", { p_id: incidentId, p_action: payload });
  }

  // ---- Advisories and centers --------------------------------------------

  publishAdvisory(_actor: Persona, input: AdvisoryInput): Promise<Advisory> {
    return this.rpc<Advisory>("publish_advisory", { p: input });
  }

  issueAdvisoryUpdate(_actor: Persona, originalId: string, input: AdvisoryUpdateInput): Promise<Advisory> {
    return this.rpc<Advisory>("issue_advisory_update", { p_original: originalId, p: input });
  }

  updateCenter(_actor: Persona, id: string, input: CenterUpdateInput): Promise<EvacuationCenter> {
    return this.rpc<EvacuationCenter>("update_center", { p_id: id, p: input });
  }
}
