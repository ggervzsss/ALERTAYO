"use client";

import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { CircleCheckBig, Eye, Lock, MessageSquare, Phone, Siren, Truck, UserCheck } from "lucide-react";
import { toast } from "sonner";
import { Field } from "@/components/common/field";
import { EmptyState, ErrorState, LoadingState } from "@/components/common/states";
import { PriorityBadge, ResponseBadge, SourceBadge, VerificationBadge } from "@/components/common/status-badges";
import { LastUpdated, TimeText } from "@/components/common/timestamp";
import { ReportDetails } from "@/components/incidents/report-details";
import { Timeline } from "@/components/incidents/timeline";
import { AppMap } from "@/components/map/app-map";
import { useApp } from "@/components/providers/app-provider";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { useLiveQuery } from "@/hooks/use-live-query";
import { barangayName, CATEGORY_LABELS, PRIORITY_LABELS, VERIFICATION_LABELS } from "@/lib/domain/constants";
import { errorMessage, NotFoundError } from "@/lib/domain/errors";
import { activeAssignment } from "@/lib/domain/permissions";
import type { Incident, Priority, VerificationState } from "@/lib/domain/types";
import { availableActions, NOTE_MIN, RESOLUTION_NOTE_MIN, type IncidentAction } from "@/lib/domain/workflow";

function useRunAction(incidentId: string) {
  const { backend, persona } = useApp();
  const [busy, setBusy] = useState<string | null>(null);
  async function run(action: IncidentAction, success: string): Promise<boolean> {
    setBusy(action.type);
    try {
      await backend.performAction(persona, incidentId, action);
      toast.success(success);
      return true;
    } catch (err) {
      toast.error(errorMessage(err));
      return false;
    } finally {
      setBusy(null);
    }
  }
  return { run, busy };
}

function ActionCard({ title, icon: Icon, children }: { title: string; icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>; children: React.ReactNode }) {
  return (
    <Card className="p-4">
      <h3 className="mb-3 flex items-center gap-2 font-bold">
        <Icon className="size-4 text-primary" aria-hidden /> {title}
      </h3>
      {children}
    </Card>
  );
}

function StaffActions({ incident }: { incident: Incident }) {
  const { persona, backend } = useApp();
  const teams = useLiveQuery(() => backend.listResponders(), [backend], ["incidents"]);
  const { run, busy } = useRunAction(incident.id);
  const allowed = availableActions(persona, incident);
  const current = activeAssignment(incident);

  const [ackNote, setAckNote] = useState("");
  const [verification, setVerification] = useState<VerificationState>(incident.verification);
  const [verNote, setVerNote] = useState("");
  const [priority, setPriority] = useState<Priority>(incident.priority);
  // Resync a selection only when the stored value itself changes (keeps unrelated edits).
  const [syncedVerification, setSyncedVerification] = useState(incident.verification);
  const [syncedPriority, setSyncedPriority] = useState(incident.priority);
  if (incident.verification !== syncedVerification) {
    setSyncedVerification(incident.verification);
    setVerification(incident.verification);
  }
  if (incident.priority !== syncedPriority) {
    setSyncedPriority(incident.priority);
    setPriority(incident.priority);
  }
  const [priNote, setPriNote] = useState("");
  const [responderId, setResponderId] = useState("");
  const [instructions, setInstructions] = useState("");
  const [assignError, setAssignError] = useState<string | undefined>();
  const [resolveNote, setResolveNote] = useState("");
  const [resolveError, setResolveError] = useState<string | undefined>();

  return (
    <div className="space-y-3">
      {allowed.has("acknowledge") ? (
        <ActionCard title="Acknowledge report" icon={Eye}>
          <p className="mb-2 text-sm text-muted-foreground">
            Tells the resident a person has seen the report. It does not mean help is assigned. Verification is not
            required first.
          </p>
          <Field label="Internal note" optional>
            {(p) => <Textarea {...p} rows={2} value={ackNote} onChange={(e) => setAckNote(e.target.value)} />}
          </Field>
          <Button
            className="mt-3"
            disabled={busy !== null}
            onClick={async () => {
              if (await run({ type: "acknowledge", note: ackNote }, "Report acknowledged.")) setAckNote("");
            }}
          >
            <Eye aria-hidden /> {busy === "acknowledge" ? "Saving…" : "Acknowledge"}
          </Button>
        </ActionCard>
      ) : null}

      {allowed.has("set_priority") || allowed.has("set_verification") ? (
        <div className="space-y-3">
          {allowed.has("set_priority") ? (
            <ActionCard title="Assess priority" icon={Siren}>
              <Field label="Priority">
                {(p) => (
                  <NativeSelect {...p} value={priority} onChange={(e) => setPriority(e.target.value as Priority)}>
                    {(Object.keys(PRIORITY_LABELS) as Priority[]).map((k) => (
                      <option key={k} value={k}>
                        {PRIORITY_LABELS[k]}
                      </option>
                    ))}
                  </NativeSelect>
                )}
              </Field>
              <Field label="Reason (internal)" optional className="mt-2">
                {(p) => <Textarea {...p} rows={2} value={priNote} onChange={(e) => setPriNote(e.target.value)} />}
              </Field>
              <Button
                className="mt-3"
                variant="secondary"
                disabled={busy !== null || priority === incident.priority}
                onClick={async () => {
                  if (await run({ type: "set_priority", value: priority, note: priNote }, `Priority set to ${PRIORITY_LABELS[priority]}.`))
                    setPriNote("");
                }}
              >
                Save priority
              </Button>
            </ActionCard>
          ) : null}
          {allowed.has("set_verification") ? (
            <ActionCard title="Verification" icon={CircleCheckBig}>
              <Field label="Verification status">
                {(p) => (
                  <NativeSelect {...p} value={verification} onChange={(e) => setVerification(e.target.value as VerificationState)}>
                    {(Object.keys(VERIFICATION_LABELS) as VerificationState[]).map((k) => (
                      <option key={k} value={k}>
                        {VERIFICATION_LABELS[k]}
                      </option>
                    ))}
                  </NativeSelect>
                )}
              </Field>
              <Field label="How it was checked (internal)" optional className="mt-2">
                {(p) => <Textarea {...p} rows={2} value={verNote} onChange={(e) => setVerNote(e.target.value)} />}
              </Field>
              <Button
                className="mt-3"
                variant="secondary"
                disabled={busy !== null || verification === incident.verification}
                onClick={async () => {
                  if (
                    await run(
                      { type: "set_verification", value: verification, note: verNote },
                      `Marked ${VERIFICATION_LABELS[verification].toLowerCase()}.`,
                    )
                  )
                    setVerNote("");
                }}
              >
                Save verification
              </Button>
            </ActionCard>
          ) : null}
        </div>
      ) : null}

      {allowed.has("assign") || allowed.has("acknowledge") ? (
        <ActionCard title={current ? "Reassign response team" : "Assign a response team"} icon={UserCheck}>
          {current ? (
            <p className="mb-2 text-sm">
              Currently assigned: <strong>{current.responderName}</strong> since <TimeText iso={current.assignedAt} />
            </p>
          ) : null}
          {!allowed.has("assign") ? (
            <p className="text-sm text-muted-foreground">Acknowledge the report first, then assign a response team.</p>
          ) : (
            <>
              <Field label="Response team" required error={assignError}>
                {(p) => (
                  <NativeSelect
                    {...p}
                    value={responderId}
                    onChange={(e) => {
                      setResponderId(e.target.value);
                      setAssignError(undefined);
                    }}
                  >
                    <option value="">{teams.loading ? "Loading response teams…" : "Select a response team…"}</option>
                    {(teams.data ?? []).map((r) => (
                      <option key={r.id} value={r.id} disabled={r.id === current?.responderId}>
                        {r.name}
                        {r.id === current?.responderId
                          ? " (current)"
                          : r.activeAssignments > 0
                            ? ` · ${r.activeAssignments} active`
                            : " · available"}
                      </option>
                    ))}
                  </NativeSelect>
                )}
              </Field>
              <Field label="Instructions for the team (internal)" optional className="mt-2">
                {(p) => <Textarea {...p} rows={2} value={instructions} onChange={(e) => setInstructions(e.target.value)} />}
              </Field>
              <p className="mt-2 text-xs text-muted-foreground">
                The team is notified in the ALERTAYO app. The resident sees that a response team was assigned.
              </p>
              <Button
                className="mt-3"
                disabled={busy !== null}
                onClick={async () => {
                  const r = teams.data?.find((t) => t.id === responderId);
                  if (!r) {
                    setAssignError("Select a response team to assign.");
                    return;
                  }
                  if (await run({ type: "assign", responder: r, instructions }, `Assigned to ${r.name}.`)) {
                    setResponderId("");
                    setInstructions("");
                  }
                }}
              >
                <UserCheck aria-hidden /> {busy === "assign" ? "Assigning…" : current ? "Reassign" : "Assign team"}
              </Button>
            </>
          )}
        </ActionCard>
      ) : null}

      {allowed.has("resolve") ? (
        <ActionCard title="Close as resolved" icon={CircleCheckBig}>
          <p className="mb-2 text-sm text-muted-foreground">
            Usually done by the assigned responder. Staff can close a case (for example a duplicate or a report needing
            no action). The note is shared with the resident.
          </p>
          <Field label="Resolution note (shared with the resident)" required error={resolveError}>
            {(p) => (
              <Textarea
                {...p}
                rows={2}
                value={resolveNote}
                onChange={(e) => {
                  setResolveNote(e.target.value);
                  setResolveError(undefined);
                }}
              />
            )}
          </Field>
          <Button
            className="mt-3"
            variant="outline"
            disabled={busy !== null}
            onClick={async () => {
              if (resolveNote.trim().length < RESOLUTION_NOTE_MIN) {
                setResolveError(`Write a short resolution note (at least ${RESOLUTION_NOTE_MIN} characters).`);
                return;
              }
              if (await run({ type: "resolve", note: resolveNote }, "Incident resolved.")) setResolveNote("");
            }}
          >
            Mark resolved
          </Button>
        </ActionCard>
      ) : null}
    </div>
  );
}

function ResponderActions({ incident }: { incident: Incident }) {
  const { persona } = useApp();
  const router = useRouter();
  const { run, busy } = useRunAction(incident.id);
  const allowed = availableActions(persona, incident);
  const [progress, setProgress] = useState("");
  const [share, setShare] = useState(true);
  const [progressError, setProgressError] = useState<string | undefined>();
  const [resolution, setResolution] = useState("");
  const [resolutionError, setResolutionError] = useState<string | undefined>();
  const assignment = activeAssignment(incident);

  return (
    <div className="space-y-3">
      {assignment?.instructions ? (
        <Alert tone="info">
          <Lock aria-hidden />
          <AlertDescription>
            <p>
              <strong>Instructions from {assignment.assignedByName}:</strong> {assignment.instructions}
            </p>
          </AlertDescription>
        </Alert>
      ) : null}
      {allowed.has("record_progress") ? (
        <ActionCard title="Record progress" icon={Truck}>
          <Field label="Progress note" required error={progressError} hint="For example: “On site, moving two families to Landayan Covered Court.”">
            {(p) => (
              <Textarea
                {...p}
                rows={2}
                value={progress}
                onChange={(e) => {
                  setProgress(e.target.value);
                  setProgressError(undefined);
                }}
              />
            )}
          </Field>
          <div className="mt-2 flex items-center gap-3">
            <Switch id="share-progress" checked={share} onCheckedChange={setShare} className="data-[state=checked]:bg-blue-700" />
            <Label htmlFor="share-progress" className="font-normal">
              Share this update with the resident
            </Label>
          </div>
          <Button
            className="mt-3"
            disabled={busy !== null}
            onClick={async () => {
              if (progress.trim().length < NOTE_MIN) {
                setProgressError(`Write a short note (at least ${NOTE_MIN} characters).`);
                return;
              }
              if (await run({ type: "record_progress", note: progress, shareWithResident: share }, "Progress recorded.")) setProgress("");
            }}
          >
            <Truck aria-hidden /> {busy === "record_progress" ? "Saving…" : "Save progress"}
          </Button>
        </ActionCard>
      ) : null}
      {allowed.has("resolve") ? (
        <ActionCard title="Mark assistance completed" icon={CircleCheckBig}>
          <Field
            label="Resolution note (shared with the resident)"
            required
            error={resolutionError}
            hint="Briefly describe what was done. Required to complete the case."
          >
            {(p) => (
              <Textarea
                {...p}
                rows={3}
                value={resolution}
                onChange={(e) => {
                  setResolution(e.target.value);
                  setResolutionError(undefined);
                }}
              />
            )}
          </Field>
          <Button
            className="mt-3"
            disabled={busy !== null}
            onClick={async () => {
              if (resolution.trim().length < RESOLUTION_NOTE_MIN) {
                setResolutionError(`A resolution note is required (at least ${RESOLUTION_NOTE_MIN} characters).`);
                return;
              }
              if (await run({ type: "resolve", note: resolution }, "Marked completed. The case is resolved and leaves your assignment list.")) {
                router.push("/responder");
              }
            }}
          >
            <CircleCheckBig aria-hidden /> Mark completed
          </Button>
        </ActionCard>
      ) : null}
    </div>
  );
}

function NoteForm({ incident }: { incident: Incident }) {
  const { persona } = useApp();
  const { run, busy } = useRunAction(incident.id);
  const [note, setNote] = useState("");
  const [visibility, setVisibility] = useState<"internal" | "resident">("internal");
  const [error, setError] = useState<string | undefined>();
  if (!availableActions(persona, incident).has("add_note")) return null;
  return (
    <ActionCard title="Add a note" icon={MessageSquare}>
      <Field label="Note" required error={error}>
        {(p) => (
          <Textarea
            {...p}
            rows={2}
            value={note}
            onChange={(e) => {
              setNote(e.target.value);
              setError(undefined);
            }}
          />
        )}
      </Field>
      <fieldset className="mt-2">
        <legend className="text-sm font-semibold">Who can see it?</legend>
        <div className="mt-1 flex flex-wrap gap-3">
          {(
            [
              { v: "internal", label: "Internal (staff and responders)" },
              { v: "resident", label: "Shared with the resident" },
            ] as const
          ).map((o) => (
            <label key={o.v} className="flex min-h-10 items-center gap-2 text-sm">
              <input
                type="radio"
                name={`note-vis-${incident.id}`}
                checked={visibility === o.v}
                onChange={() => setVisibility(o.v)}
                className="size-4 accent-[var(--primary)]"
              />
              {o.label}
            </label>
          ))}
        </div>
      </fieldset>
      <Button
        className="mt-3"
        variant="secondary"
        disabled={busy !== null}
        onClick={async () => {
          if (note.trim().length < NOTE_MIN) {
            setError(`Write a note (at least ${NOTE_MIN} characters).`);
            return;
          }
          if (await run({ type: "add_note", note, visibility }, "Note added.")) setNote("");
        }}
      >
        Add note
      </Button>
    </ActionCard>
  );
}

export function IncidentWorkspace({ perspective }: { perspective: "staff" | "responder" }) {
  const { id } = useParams<{ id: string }>();
  const { backend, persona } = useApp();
  const q = useLiveQuery(
    async () => {
      try {
        return await backend.getIncident(persona, id);
      } catch (err) {
        if (err instanceof NotFoundError) return null;
        throw err;
      }
    },
    [backend, persona, id],
    ["incidents"],
  );

  if (q.loading) return <LoadingState label="Loading incident…" />;
  if (q.error) return <ErrorState message={q.error} onRetry={q.reload} />;
  if (!q.data) {
    return (
      <EmptyState
        title="Incident not available"
        description={
          perspective === "responder"
            ? "It is not assigned to your team (it may have been reassigned or resolved)."
            : "It is outside your area of responsibility, or the link is incorrect."
        }
      />
    );
  }
  const { incident: i, events } = q.data;
  const reporter = i.reporter ?? null;
  const assignment = activeAssignment(i);

  return (
    <div className="space-y-4">
      <Card className="p-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-lg font-bold">{i.referenceNo}</span>
          <PriorityBadge value={i.priority} />
          <VerificationBadge value={i.verification} />
          <ResponseBadge value={i.response} />
          <SourceBadge source={i.source} />
        </div>
        <h2 className="mt-2 text-lg font-bold">
          {CATEGORY_LABELS[i.category]} — {barangayName(i.barangay)}
        </h2>
        {assignment ? (
          <p className="mt-1 flex items-center gap-1.5 text-sm">
            <UserCheck className="size-4 text-primary" aria-hidden /> Assigned to <strong>{assignment.responderName}</strong>
          </p>
        ) : null}
        <LastUpdated iso={i.updatedAt} className="mt-2" />
      </Card>

      <div className="grid gap-4 lg:grid-cols-[1fr_minmax(0,22rem)]">
        <div className="space-y-4">
          <Card className="p-4">
            <h3 className="mb-3 font-bold">Report</h3>
            <ReportDetails input={i} photo={i.photo} />
            <div className="mt-3 space-y-1 border-t pt-3 text-sm">
              {i.source === "assistance_desk" ? (
                <p>
                  Entered at the assistance desk by <strong>{i.enteredByName}</strong> for: {i.assistedPersonAlias}
                </p>
              ) : (
                <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span>
                    Reported by <strong>{reporter?.name ?? "Resident"}</strong>
                  </span>
                  {reporter?.phone ? (
                    <a href={`tel:${reporter.phone.replace(/[^0-9+]/g, "")}`} className="inline-flex items-center gap-1 font-semibold text-primary underline">
                      <Phone className="size-3.5" aria-hidden /> {reporter.phone}
                    </a>
                  ) : (
                    <span className="text-muted-foreground">· No mobile number on file</span>
                  )}
                </p>
              )}
              <p className="text-xs text-muted-foreground">
                Created <TimeText iso={i.reportedAt} /> · Received <TimeText iso={i.receivedAt} />
              </p>
            </div>
          </Card>
          {i.pin ? (
            <Card className="p-4">
              <h3 className="font-bold">Reported location</h3>
              <p className="mb-2 text-xs text-muted-foreground">{i.pin.source === "device" ? "From the reporter's phone location" : "Placed on the map by the reporter"}{i.pin.accuracyM ? ` · ±${Math.round(i.pin.accuracyM)} m` : ""}</p>
              <AppMap className="h-56 w-full" label={`Map of the location for ${i.referenceNo}`} pin={i.pin} center={i.pin} zoom={16} />
            </Card>
          ) : null}
          <Card className="p-4">
            <h3 className="mb-3 font-bold">Activity history</h3>
            <Timeline events={events} audience="staff" />
          </Card>
        </div>
        <div className="space-y-3">
          {perspective === "staff" ? <StaffActions key={i.id} incident={i} /> : <ResponderActions incident={i} />}
          <NoteForm incident={i} />
          {i.response === "resolved" ? (
            <Alert tone="neutral">
              <CircleCheckBig aria-hidden />
              <AlertDescription>
                <p>This incident is resolved. Notes can still be added to the history.</p>
              </AlertDescription>
            </Alert>
          ) : null}
        </div>
      </div>
    </div>
  );
}
