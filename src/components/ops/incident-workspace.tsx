"use client";

import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { ChevronDown, CircleCheckBig, Eye, Lock, Navigation, Phone, Truck, UserCheck } from "lucide-react";
import { toast } from "sonner";
import { CATEGORY_ICONS } from "@/components/common/category-icon";
import { Field } from "@/components/common/field";
import { EmptyState, ErrorState, LoadingState } from "@/components/common/states";
import { RelativeTime } from "@/components/common/timestamp";
import { ReportDetails } from "@/components/incidents/report-details";
import { Timeline } from "@/components/incidents/timeline";
import { AppMap } from "@/components/map/app-map";
import { useApp } from "@/components/providers/app-provider";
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
import type { Incident, IncidentEvent, Priority, VerificationState } from "@/lib/domain/types";
import { availableActions, NOTE_MIN, RESOLUTION_NOTE_MIN, type IncidentAction } from "@/lib/domain/workflow";
import { cn } from "@/lib/utils";
import { StatusLine } from "./incident-status";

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

function Panel({ title, tone = "plain", children }: { title: string; tone?: "plain" | "next"; children: React.ReactNode }) {
  return (
    <Card className={cn("p-4", tone === "next" && "border-primary/40 ring-1 ring-primary/20")}>
      <h2 className="mb-3 text-base font-bold">{title}</h2>
      {children}
    </Card>
  );
}

/** A folded section: shown on request so the page leads with the next step. */
function Fold({ title, defaultOpen = false, children }: { title: string; defaultOpen?: boolean; children: React.ReactNode }) {
  return (
    <details open={defaultOpen} className="group rounded-xl border bg-card shadow-sm">
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-2 px-4 font-semibold [&::-webkit-details-marker]:hidden">
        {title}
        <ChevronDown className="size-5 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden />
      </summary>
      <div className="space-y-5 border-t p-4">{children}</div>
    </details>
  );
}

function SubTitle({ children }: { children: React.ReactNode }) {
  return <h3 className="mb-2 text-sm font-bold">{children}</h3>;
}

/* ------------------------------------------------------------------ shared */

function IncidentHeader({ incident: i, perspective }: { incident: Incident; perspective: "staff" | "responder" }) {
  const assignment = activeAssignment(i);
  const Icon = CATEGORY_ICONS[i.category];
  const urgentOpen = i.priority === "urgent" && i.response !== "resolved";
  return (
    <Card className={cn("p-4", urgentOpen && "border-red-300 bg-red-50/50")}>
      <div className="flex items-start gap-3">
        <span className={cn("inline-flex size-10 shrink-0 items-center justify-center rounded-lg", urgentOpen ? "bg-red-100 text-red-800" : "bg-blue-50 text-primary")}>
          <Icon className="size-5" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-lg leading-snug font-bold">{CATEGORY_LABELS[i.category]}</h2>
          <p className="text-sm text-muted-foreground">
            {i.locationText}, {barangayName(i.barangay)}
          </p>
          <StatusLine incident={i} showVerification={perspective === "staff"} className="mt-2" />
          <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
            <span className="font-mono font-semibold text-foreground">{i.referenceNo}</span>
            {perspective === "staff" && assignment ? (
              <span className="inline-flex items-center gap-1 font-medium text-foreground">
                <UserCheck className="size-3.5" aria-hidden /> {assignment.responderName}
              </span>
            ) : null}
            <RelativeTime iso={i.updatedAt} prefix="Updated" />
          </p>
        </div>
      </div>
    </Card>
  );
}

function telHref(phone: string) {
  return `tel:${phone.replace(/[^0-9+]/g, "")}`;
}

/** What was reported, who reported it and when. */
function ReportSection({ incident: i, showPinNote }: { incident: Incident; showPinNote?: boolean }) {
  const reporter = i.reporter ?? null;
  // Reports saved offline reach the server later; say so when the gap matters.
  const delayed = new Date(i.receivedAt).getTime() - new Date(i.reportedAt).getTime() > 5 * 60_000;
  return (
    <Card className="p-4">
      <h2 className="mb-3 text-base font-bold">Report</h2>
      <ReportDetails input={i} photo={i.photo} compact />
      <div className="mt-3 space-y-1 border-t pt-3 text-sm">
        {i.source === "assistance_desk" ? (
          <p>
            Entered at the assistance desk by <strong>{i.enteredByName}</strong> for {i.assistedPersonAlias}
          </p>
        ) : (
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span>
              Reported by <strong>{reporter?.name ?? "Resident"}</strong>
            </span>
            {reporter?.phone ? (
              <a href={telHref(reporter.phone)} className="inline-flex items-center gap-1 font-semibold text-primary underline">
                <Phone className="size-3.5" aria-hidden /> {reporter.phone}
              </a>
            ) : (
              <span className="text-muted-foreground">No mobile number on file</span>
            )}
          </p>
        )}
        <p className="text-xs text-muted-foreground">
          <RelativeTime iso={i.receivedAt} prefix="Received" />
          {delayed ? (
            <>
              {", "}
              <RelativeTime iso={i.reportedAt} prefix="made offline" />
            </>
          ) : null}
        </p>
      </div>
      {showPinNote && i.pin ? (
        <p className="mt-2 text-xs text-muted-foreground">
          {i.pin.source === "device" ? "Pin from the reporter's phone location" : "Pin placed on the map by the reporter"}
          {i.pin.accuracyM ? `, within about ${Math.round(i.pin.accuracyM)} m` : ""}.
        </p>
      ) : null}
    </Card>
  );
}

function LocationMap({ incident: i }: { incident: Incident }) {
  if (!i.pin) return null;
  return (
    <Card className="overflow-hidden p-0">
      <AppMap className="h-56 w-full" label={`Map of the location for ${i.referenceNo}`} pin={i.pin} center={i.pin} zoom={16} />
    </Card>
  );
}

/* ------------------------------------------------------------------ staff */

function AssignForm({ incident, reassign = false }: { incident: Incident; reassign?: boolean }) {
  const { backend } = useApp();
  const teams = useLiveQuery(() => backend.listResponders(), [backend], ["incidents"]);
  const { run, busy } = useRunAction(incident.id);
  const current = activeAssignment(incident);
  const [responderId, setResponderId] = useState("");
  const [instructions, setInstructions] = useState("");
  const [error, setError] = useState<string | undefined>();
  return (
    <div className="space-y-3">
      <Field label="Response team" required error={error}>
        {(p) => (
          <NativeSelect
            {...p}
            value={responderId}
            onChange={(e) => {
              setResponderId(e.target.value);
              setError(undefined);
            }}
          >
            <option value="">{teams.loading ? "Loading response teams…" : "Select a response team…"}</option>
            {(teams.data ?? []).map((r) => (
              <option key={r.id} value={r.id} disabled={r.id === current?.responderId}>
                {r.name}
                {r.id === current?.responderId ? " (current)" : r.activeAssignments > 0 ? `, ${r.activeAssignments} active` : ", available"}
              </option>
            ))}
          </NativeSelect>
        )}
      </Field>
      <Field label="Instructions for the team (internal)" optional>
        {(p) => <Textarea {...p} rows={2} value={instructions} onChange={(e) => setInstructions(e.target.value)} />}
      </Field>
      <Button
        disabled={busy !== null}
        onClick={async () => {
          const r = teams.data?.find((t) => t.id === responderId);
          if (!r) {
            setError("Select a response team to assign.");
            return;
          }
          if (await run({ type: "assign", responder: r, instructions }, `Assigned to ${r.name}.`)) {
            setResponderId("");
            setInstructions("");
          }
        }}
      >
        <UserCheck aria-hidden /> {busy === "assign" ? "Assigning…" : reassign ? "Reassign" : "Assign team"}
      </Button>
    </div>
  );
}

/** The one thing to do now, given where the case is. */
function NextStep({ incident }: { incident: Incident }) {
  const { persona } = useApp();
  const { run, busy } = useRunAction(incident.id);
  const allowed = availableActions(persona, incident);
  const current = activeAssignment(incident);
  const [note, setNote] = useState("");

  if (allowed.has("acknowledge")) {
    return (
      <Panel title="Next step: acknowledge" tone="next">
        <p className="mb-3 text-sm text-muted-foreground">Tells the reporter someone has seen it. Then assign a team.</p>
        <Field label="Internal note" optional>
          {(p) => <Textarea {...p} rows={2} value={note} onChange={(e) => setNote(e.target.value)} />}
        </Field>
        <Button
          className="mt-3"
          disabled={busy !== null}
          onClick={async () => {
            if (await run({ type: "acknowledge", note }, "Report acknowledged.")) setNote("");
          }}
        >
          <Eye aria-hidden /> {busy === "acknowledge" ? "Saving…" : "Acknowledge"}
        </Button>
      </Panel>
    );
  }
  if (allowed.has("assign") && !current) {
    return (
      <Panel title="Next step: assign a response team" tone="next">
        <AssignForm incident={incident} />
        <p className="mt-3 text-xs text-muted-foreground">The team sees it in ALERTAYO. The resident only sees that a team was assigned.</p>
      </Panel>
    );
  }
  if (current && incident.response !== "resolved") {
    return (
      <Panel title={`With ${current.responderName}`}>
        <p className="text-sm">
          Assigned <RelativeTime iso={current.assignedAt} />. {incident.response === "in_progress" ? "The team is working on it." : "The team hasn't posted an update yet."}
        </p>
        {current.instructions ? (
          <p className="mt-2 rounded-md bg-muted p-2 text-sm">
            <span className="font-semibold">Your instructions: </span>
            {current.instructions}
          </p>
        ) : null}
        <p className="mt-2 text-xs text-muted-foreground">The team marks it completed. Reassign or close it under More actions.</p>
      </Panel>
    );
  }
  if (incident.response === "resolved") {
    return (
      <Panel title="Resolved">
        <p className="text-sm text-muted-foreground">The outcome is in the history. Notes can still be added.</p>
      </Panel>
    );
  }
  return null;
}

/** Priority and verification together: change either, give a reason if you like, save once. */
function Assessment({ incident }: { incident: Incident }) {
  const { persona } = useApp();
  const { run, busy } = useRunAction(incident.id);
  const allowed = availableActions(persona, incident);
  const [priority, setPriority] = useState<Priority>(incident.priority);
  const [verification, setVerification] = useState<VerificationState>(incident.verification);
  const [note, setNote] = useState("");
  // Follow changes made elsewhere, without dropping an edit in progress.
  const [synced, setSynced] = useState({ p: incident.priority, v: incident.verification });
  if (incident.priority !== synced.p || incident.verification !== synced.v) {
    setSynced({ p: incident.priority, v: incident.verification });
    setPriority(incident.priority);
    setVerification(incident.verification);
  }
  if (!allowed.has("set_priority") && !allowed.has("set_verification")) return null;
  const changed = priority !== incident.priority || verification !== incident.verification;

  async function save() {
    let ok = true;
    if (verification !== incident.verification) {
      ok = await run({ type: "set_verification", value: verification, note }, `Marked ${VERIFICATION_LABELS[verification].toLowerCase()}.`);
    }
    if (ok && priority !== incident.priority) {
      ok = await run({ type: "set_priority", value: priority, note }, `Priority set to ${PRIORITY_LABELS[priority]}.`);
    }
    if (ok) setNote("");
  }

  return (
    <Panel title="Assessment">
      {/* Side by side when the panel has room (full width on a tablet); stacked in the side column and on phones. */}
      <div className="@container">
        <div className="grid gap-3 @sm:grid-cols-2">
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
        <Field label="Verification">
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
        </div>
      </div>
      {changed ? (
        <div className="mt-3 space-y-3">
          <Field label="Reason or how it was checked (internal)" optional>
            {(p) => <Textarea {...p} rows={2} value={note} onChange={(e) => setNote(e.target.value)} />}
          </Field>
          <Button variant="secondary" disabled={busy !== null} onClick={() => void save()}>
            {busy ? "Saving…" : "Save assessment"}
          </Button>
        </div>
      ) : null}
    </Panel>
  );
}

function ResolveForm({ incident, label, onDone }: { incident: Incident; label: string; onDone?: () => void }) {
  const { run, busy } = useRunAction(incident.id);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | undefined>();
  return (
    <div className="space-y-3">
      <Field label="Resolution note (shared with the resident)" required error={error} hint="What was done, in a sentence or two.">
        {(p) => (
          <Textarea
            {...p}
            rows={3}
            value={note}
            onChange={(e) => {
              setNote(e.target.value);
              setError(undefined);
            }}
          />
        )}
      </Field>
      <Button
        disabled={busy !== null}
        onClick={async () => {
          if (note.trim().length < RESOLUTION_NOTE_MIN) {
            setError(`Write a short resolution note (at least ${RESOLUTION_NOTE_MIN} characters).`);
            return;
          }
          if (await run({ type: "resolve", note }, label === "Mark completed" ? "Marked completed." : "Incident resolved.")) {
            setNote("");
            onDone?.();
          }
        }}
      >
        <CircleCheckBig aria-hidden /> {busy === "resolve" ? "Saving…" : label}
      </Button>
    </div>
  );
}

function NoteForm({ incident }: { incident: Incident }) {
  const { run, busy } = useRunAction(incident.id);
  const [note, setNote] = useState("");
  const [visibility, setVisibility] = useState<"internal" | "resident">("internal");
  const [error, setError] = useState<string | undefined>();
  return (
    <div className="space-y-3">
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
      <div className="flex items-center gap-3">
        <Switch
          id={`note-share-${incident.id}`}
          checked={visibility === "resident"}
          onCheckedChange={(v) => setVisibility(v ? "resident" : "internal")}
          className="data-[state=checked]:bg-blue-700"
        />
        <Label htmlFor={`note-share-${incident.id}`} className="font-normal">
          Share with the resident
        </Label>
      </div>
      <Button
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
    </div>
  );
}

function StaffMoreActions({ incident }: { incident: Incident }) {
  const { persona } = useApp();
  const allowed = availableActions(persona, incident);
  const current = activeAssignment(incident);
  const reassign = allowed.has("assign") && !!current;
  const resolve = allowed.has("resolve");
  const note = allowed.has("add_note");
  if (!reassign && !resolve && !note) return null;
  return (
    <Fold title={reassign || resolve ? "More actions" : "Add a note"}>
      {reassign ? (
        <section>
          <SubTitle>Reassign to another team</SubTitle>
          <AssignForm incident={incident} reassign />
        </section>
      ) : null}
      {resolve ? (
        <section>
          <SubTitle>Close as resolved</SubTitle>
          <p className="mb-2 text-xs text-muted-foreground">Usually the team does this. Close it here for a duplicate or a report that needs no action.</p>
          <ResolveForm incident={incident} label="Mark resolved" />
        </section>
      ) : null}
      {note ? (
        <section>
          {reassign || resolve ? <SubTitle>Add a note</SubTitle> : null}
          <NoteForm incident={incident} />
        </section>
      ) : null}
    </Fold>
  );
}

function StaffView({ incident: i, events }: { incident: Incident; events: IncidentEvent[] }) {
  return (
    <div className="space-y-4">
      <IncidentHeader incident={i} perspective="staff" />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
        <div className="space-y-3 lg:col-start-2 lg:row-start-1">
          <NextStep key={`${i.id}-${i.response}`} incident={i} />
          <Assessment key={i.id} incident={i} />
          <StaffMoreActions key={`${i.id}-more`} incident={i} />
        </div>
        <div className="space-y-4 lg:col-start-1 lg:row-start-1">
          <ReportSection incident={i} showPinNote />
          <LocationMap incident={i} />
          <Card className="p-4">
            <h2 className="mb-3 text-base font-bold">History</h2>
            <Timeline events={events} audience="staff" />
          </Card>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ response team */

function directionsHref(i: Incident): string {
  if (i.pin) return `https://www.google.com/maps/dir/?api=1&destination=${i.pin.lat},${i.pin.lng}`;
  const q = `${i.locationText}, ${barangayName(i.barangay)}, San Pedro, Laguna`;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
}

function ProgressForm({ incident }: { incident: Incident }) {
  const { run, busy } = useRunAction(incident.id);
  const [progress, setProgress] = useState("");
  const [share, setShare] = useState(true);
  const [error, setError] = useState<string | undefined>();
  return (
    <div className="space-y-3">
      <Field label="Progress note" required error={error} hint="For example: “On site, moving two families to Landayan Covered Court.”">
        {(p) => (
          <Textarea
            {...p}
            rows={2}
            value={progress}
            onChange={(e) => {
              setProgress(e.target.value);
              setError(undefined);
            }}
          />
        )}
      </Field>
      <div className="flex items-center gap-3">
        <Switch id={`share-progress-${incident.id}`} checked={share} onCheckedChange={setShare} className="data-[state=checked]:bg-blue-700" />
        <Label htmlFor={`share-progress-${incident.id}`} className="font-normal">
          Share this update with the resident
        </Label>
      </div>
      <Button
        disabled={busy !== null}
        onClick={async () => {
          if (progress.trim().length < NOTE_MIN) {
            setError(`Write a short note (at least ${NOTE_MIN} characters).`);
            return;
          }
          if (await run({ type: "record_progress", note: progress, shareWithResident: share }, "Progress recorded.")) setProgress("");
        }}
      >
        <Truck aria-hidden /> {busy === "record_progress" ? "Saving…" : "Save progress"}
      </Button>
    </div>
  );
}

function ResponderView({ incident: i, events }: { incident: Incident; events: IncidentEvent[] }) {
  const { persona } = useApp();
  const router = useRouter();
  const allowed = availableActions(persona, i);
  const assignment = activeAssignment(i);
  const phone = i.reporter?.phone ?? null;
  const started = i.response === "in_progress";

  return (
    <div className="space-y-4">
      <IncidentHeader incident={i} perspective="responder" />

      {assignment?.instructions ? (
        <section aria-labelledby="instructions" className="rounded-xl border border-blue-300 bg-blue-50 p-4 text-blue-950">
          <h2 id="instructions" className="flex items-center gap-2 text-sm font-bold">
            <Lock className="size-4" aria-hidden /> Instructions from {assignment.assignedByName}
          </h2>
          <p className="mt-1 text-base">{assignment.instructions}</p>
        </section>
      ) : null}

      <div className="grid grid-cols-2 gap-2">
        {phone ? (
          <Button asChild variant="outline" className="min-h-12">
            <a href={telHref(phone)}>
              <Phone aria-hidden /> Call reporter
            </a>
          </Button>
        ) : (
          <p className="flex min-h-12 items-center justify-center rounded-md border border-dashed px-2 text-center text-xs text-muted-foreground">No number on file</p>
        )}
        <Button asChild variant="outline" className="min-h-12">
          <a href={directionsHref(i)} target="_blank" rel="noopener noreferrer">
            <Navigation aria-hidden /> Directions<span className="sr-only"> (opens a map app)</span>
          </a>
        </Button>
      </div>

      {allowed.has("record_progress") ? (
        started ? (
          <>
            <Panel title="Mark completed" tone="next">
              <ResolveForm incident={i} label="Mark completed" onDone={() => router.push("/responder")} />
            </Panel>
            <Fold title="Post another update">
              <ProgressForm incident={i} />
            </Fold>
          </>
        ) : (
          <>
            <Panel title="Post an update" tone="next">
              <ProgressForm incident={i} />
            </Panel>
            <Fold title="Mark completed">
              <ResolveForm incident={i} label="Mark completed" onDone={() => router.push("/responder")} />
            </Fold>
          </>
        )
      ) : null}

      <ReportSection incident={i} />
      <LocationMap incident={i} />
      <Fold title="History">
        <Timeline events={events} audience="staff" />
      </Fold>
    </div>
  );
}

/* ------------------------------------------------------------------ page */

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
  const { incident, events } = q.data;
  return perspective === "staff" ? <StaffView incident={incident} events={events} /> : <ResponderView incident={incident} events={events} />;
}
