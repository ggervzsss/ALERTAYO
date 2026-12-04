"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  CircleCheckBig,
  CircleEllipsis,
  Construction,
  Droplets,
  HandHelping,
  HardDrive,
  MapPin,
  Pencil,
  RotateCcw,
  Send,
  TrafficCone,
  TriangleExclamationPoint,
} from "lucide-react";
import { toast } from "sonner";
import { Field, FieldError } from "@/components/common/field";
import { useApp } from "@/components/providers/app-provider";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { AppMap } from "@/components/map/app-map";
import { BARANGAYS, barangayName, CATEGORIES, CATEGORY_HINTS, CATEGORY_LABELS } from "@/lib/domain/constants";
import { errorMessage } from "@/lib/domain/errors";
import { RECEIPT_DISCLAIMER, RESIDENT_MESSAGES } from "@/lib/domain/resident-wording";
import type { IncidentCategory, PinnedLocation, ReportInput } from "@/lib/domain/types";
import {
  EMPTY_REPORT_INPUT,
  errorsForStep,
  hasErrors,
  LIMITS,
  REPORT_STEPS,
  validateReportInput,
  type FieldErrors,
} from "@/lib/domain/validation";
import type { DeliveryOutcome } from "@/lib/data/outbox";
import { reverseGeocode } from "@/lib/geo/reverse-geocode";
import { cn } from "@/lib/utils";
import { DeviceLocationButton } from "./device-location";
import { DictationButton } from "./dictation";
import { PhotoInput } from "./photo-input";

const CATEGORY_ICONS: Record<IncidentCategory, React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>> = {
  flooding: Droplets,
  blocked_road: TrafficCone,
  damaged_infrastructure: Construction,
  assistance_request: HandHelping,
  other: CircleEllipsis,
};

type Result =
  | { kind: "received"; incidentId: string; referenceNo: string; photoPending: boolean }
  | { kind: "saved"; clientId: string }
  | { kind: "failed"; clientId: string; error: string };

export function ReportForm({ mode }: { mode: "resident" | "desk" }) {
  const { persona, device, online, ready } = useApp();
  const draftKey = mode === "desk" ? `desk:${persona.id}` : persona.id;
  const lockedBarangay = mode === "desk" && persona.role === "barangay" ? persona.barangay : null;
  const defaultInput = (): ReportInput => ({
    ...EMPTY_REPORT_INPUT,
    barangay: persona.barangay,
    ...(mode === "desk" ? { assistedPersonAlias: "" } : {}),
  });

  const [step, setStep] = useState(0);
  const [input, setInput] = useState<ReportInput>(defaultInput);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [showMap, setShowMap] = useState(false);
  const [mapFailed, setMapFailed] = useState(false);
  const [draftState, setDraftState] = useState<"idle" | "loaded" | "saved">("idle");
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [retrying, setRetrying] = useState(false);
  const loadedFor = useRef<string | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const formRef = useRef<HTMLDivElement>(null);

  // Load a saved draft for this account once.
  useEffect(() => {
    if (!ready || loadedFor.current === draftKey) return;
    loadedFor.current = draftKey;
    let cancelled = false;
    device.getDraft(draftKey).then((d) => {
      if (cancelled) return;
      if (d) {
        setInput(d.input);
        setStep(Math.min(d.step, REPORT_STEPS.length - 1));
        setDraftState("loaded");
        if (d.input.pin) setShowMap(true);
      } else {
        setInput({
          ...EMPTY_REPORT_INPUT,
          barangay: persona.barangay,
          ...(mode === "desk" ? { assistedPersonAlias: "" } : {}),
        });
        setStep(0);
        setDraftState("idle");
      }
      setErrors({});
      setResult(null);
    });
    return () => {
      cancelled = true;
    };
  }, [ready, device, draftKey, persona.barangay, mode]);

  // Autosave the draft on this device.
  const dirty = useRef(false);
  useEffect(() => {
    if (!ready || !dirty.current || result) return;
    const t = setTimeout(() => {
      // Re-check at save time: a report sent in the meantime must not come back as a draft.
      if (!dirty.current) return;
      device.saveDraft(draftKey, step, input).then(() => setDraftState("saved"));
    }, 400);
    return () => clearTimeout(t);
  }, [input, step, ready, device, draftKey, result]);

  function update(patch: Partial<ReportInput>) {
    dirty.current = true;
    setInput((cur) => ({ ...cur, ...patch }));
    // Clear errors only for the fields being edited; keep everything entered.
    setErrors((cur) => {
      const next = { ...cur };
      for (const k of Object.keys(patch)) delete next[k as keyof FieldErrors];
      return next;
    });
  }

  function clearErrors(...fields: (keyof FieldErrors)[]) {
    setErrors((cur) => {
      const next = { ...cur };
      for (const f of fields) delete next[f];
      return next;
    });
  }

  /** Appends a dictated phrase to the description. */
  function appendDescription(text: string) {
    dirty.current = true;
    setInput((cur) => {
      const sep = cur.description && !/\s$/.test(cur.description) ? " " : "";
      const phrase = cur.description ? text : text.charAt(0).toUpperCase() + text.slice(1);
      return { ...cur, description: (cur.description + sep + phrase).slice(0, LIMITS.descriptionMax) };
    });
    clearErrors("description");
  }

  // Filling in the address from a pin.
  const [place, setPlace] = useState<"idle" | "looking" | "found" | "none" | "outside">("idle");
  const lookup = useRef<AbortController | null>(null);
  /** The last location text we filled in, so a later pin may replace it but never the person's own words. */
  const autoLocation = useRef<string | null>(null);

  function setPin(pin: PinnedLocation) {
    update({ pin });
    setShowMap(true);
    lookup.current?.abort();
    const ctrl = new AbortController();
    lookup.current = ctrl;
    setPlace("looking");
    reverseGeocode(pin, ctrl.signal)
      .then((guess) => {
        if (ctrl.signal.aborted) return;
        if (!guess.inSanPedro) {
          setPlace("outside");
          return;
        }
        dirty.current = true;
        setInput((cur) => {
          const next = { ...cur };
          const canReplaceText = !cur.locationText.trim() || cur.locationText === autoLocation.current;
          if (guess.label && canReplaceText) {
            next.locationText = guess.label;
            autoLocation.current = guess.label;
          }
          if (guess.barangay && !lockedBarangay) next.barangay = guess.barangay;
          return next;
        });
        clearErrors("locationText", "barangay");
        setPlace(guess.label || guess.barangay ? "found" : "none");
      })
      .catch(() => {
        if (!ctrl.signal.aborted) setPlace("none");
      });
  }

  useEffect(() => () => lookup.current?.abort(), []);

  function goTo(n: number) {
    dirty.current = true;
    setStep(n);
    requestAnimationFrame(() => headingRef.current?.focus());
  }

  function focusFirstError() {
    requestAnimationFrame(() => {
      const el = formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"], fieldset[aria-describedby] input');
      (el ?? headingRef.current)?.focus();
    });
  }

  function next() {
    const all = validateReportInput(input, { mode, actor: persona });
    const stepErrors = errorsForStep(all, step);
    if (hasErrors(stepErrors)) {
      setErrors(stepErrors);
      toast.error("Please check the highlighted fields.");
      focusFirstError();
      return;
    }
    setErrors({});
    goTo(step + 1);
  }

  async function submit() {
    if (submitting) return;
    const all = validateReportInput(input, { mode, actor: persona });
    if (hasErrors(all)) {
      const firstStep = REPORT_STEPS.findIndex((s) => s.fields.some((f) => all[f]));
      setErrors(errorsForStep(all, firstStep));
      goTo(firstStep);
      toast.error("Some information is missing. Your entries were kept.");
      return;
    }
    setSubmitting(true);
    dirty.current = false; // stop any pending autosave of this report
    try {
      const entry = await device.enqueue({
        submittedById: persona.id,
        ownerId: mode === "desk" ? null : persona.id,
        source: mode === "desk" ? "assistance_desk" : "resident_app",
        input,
      });
      await device.clearDraft(draftKey);
      dirty.current = false;
      const outcome = await device.deliver(entry.clientId);
      setResult(toResult(entry.clientId, outcome));
    } catch (err) {
      dirty.current = true;
      toast.error(`Could not save the report on this phone: ${errorMessage(err)}`);
    } finally {
      setSubmitting(false);
    }
  }

  function toResult(clientId: string, outcome: DeliveryOutcome): Result {
    if (outcome.status === "received") {
      return {
        kind: "received",
        incidentId: outcome.incident.id,
        referenceNo: outcome.incident.referenceNo,
        photoPending: outcome.photoPending,
      };
    }
    if (outcome.status === "failed") return { kind: "failed", clientId, error: outcome.error };
    return { kind: "saved", clientId };
  }

  async function retry(clientId: string) {
    setRetrying(true);
    const outcome = await device.deliver(clientId);
    setRetrying(false);
    setResult(toResult(clientId, outcome));
  }

  function startNew() {
    dirty.current = false;
    setInput(defaultInput());
    setErrors({});
    setStep(0);
    setResult(null);
    setDraftState("idle");
    setShowMap(false);
  }

  async function discardDraft() {
    await device.clearDraft(draftKey);
    startNew();
    toast.success("Draft discarded.");
  }

  const detailsBase = mode === "desk" ? "/admin/incidents" : "/my-reports";

  if (result) {
    return (
      <SubmissionResult
        result={result}
        mode={mode}
        detailsHref={(id) => `${detailsBase}/${id}`}
        onRetry={retry}
        retrying={retrying}
        onNew={startNew}
      />
    );
  }

  const stepInfo = REPORT_STEPS[step];
  const isLast = step === REPORT_STEPS.length - 1;

  return (
    <div className="space-y-4">
      <ol className="grid grid-cols-4 gap-1.5" aria-label="Form progress">
        {REPORT_STEPS.map((s, i) => (
          <li key={s.id} aria-current={i === step ? "step" : undefined}>
            <span className={cn("block h-1.5 rounded-full", i <= step ? "bg-primary" : "bg-muted")} />
            <span className={cn("mt-1 block text-[11px] leading-tight", i === step ? "font-semibold" : "text-muted-foreground")}>
              {i + 1}. {s.title}
            </span>
          </li>
        ))}
      </ol>

      {draftState === "loaded" ? (
        <Alert tone="info">
          <HardDrive aria-hidden />
          <AlertTitle>Draft restored</AlertTitle>
          <AlertDescription>
            <p>
              You can continue where you left off.{" "}
              <button type="button" className="font-semibold underline" onClick={discardDraft}>
                Discard draft and start over
              </button>
            </p>
          </AlertDescription>
        </Alert>
      ) : null}

      <Card ref={formRef} className="p-4 sm:p-5">
        <h2 ref={headingRef} tabIndex={-1} className="mb-4 text-lg font-bold outline-none">
          Step {step + 1} of {REPORT_STEPS.length}: {stepInfo.title}
        </h2>

        {step === 0 ? (
          <fieldset aria-describedby={errors.category ? "category-error" : undefined}>
            <legend className="mb-2 text-sm font-semibold">Incident category (required)</legend>
            <div className="grid gap-2 sm:grid-cols-2">
              {CATEGORIES.map((c) => {
                const Icon = CATEGORY_ICONS[c];
                return (
                  <label
                    key={c}
                    className="flex min-h-16 cursor-pointer items-start gap-3 rounded-lg border-2 p-3 has-checked:border-primary has-checked:bg-blue-50 has-focus-visible:outline-3 has-focus-visible:outline-ring"
                  >
                    <input
                      type="radio"
                      name="category"
                      value={c}
                      checked={input.category === c}
                      onChange={() => update({ category: c })}
                      className="mt-1 size-4 accent-(--primary)"
                    />
                    <Icon className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
                    <span>
                      <span className="block font-semibold">{CATEGORY_LABELS[c]}</span>
                      <span className="block text-sm text-muted-foreground">{CATEGORY_HINTS[c]}</span>
                    </span>
                  </label>
                );
              })}
            </div>
            <FieldError id="category-error">{errors.category}</FieldError>
          </fieldset>
        ) : null}

        {step === 1 ? (
          <div className="space-y-5">
            {mode === "desk" ? (
              <Field
                label="Person being assisted"
                required
                hint="Name or initials of the caller or walk-in, for example “J. Dela Cruz (walk-in)”."
                error={errors.assistedPersonAlias}
              >
                {(p) => (
                  <Input
                    {...p}
                    value={input.assistedPersonAlias ?? ""}
                    maxLength={LIMITS.aliasMax}
                    onChange={(e) => update({ assistedPersonAlias: e.target.value })}
                  />
                )}
              </Field>
            ) : null}
            <Field
              label="What is happening?"
              required
              hint={
                input.category === "other"
                  ? "Start with what kind of incident it is (for example a fire, landslide or fallen tree), then describe what you see. You can type or tap Speak."
                  : "Describe what you see: how deep the water is, what is blocked or damaged, who needs help. You can type or tap Speak."
              }
              error={errors.description}
            >
              {(p) => (
                <>
                  <Textarea
                    {...p}
                    rows={4}
                    value={input.description}
                    maxLength={LIMITS.descriptionMax}
                    onChange={(e) => update({ description: e.target.value })}
                  />
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <DictationButton onText={appendDescription} />
                    <p className="ml-auto text-xs text-muted-foreground">
                      {input.description.length}/{LIMITS.descriptionMax}
                    </p>
                  </div>
                </>
              )}
            </Field>
            <Field label="Barangay" required error={errors.barangay}>
              {(p) => (
                <NativeSelect
                  {...p}
                  value={input.barangay ?? ""}
                  disabled={!!lockedBarangay}
                  onChange={(e) => update({ barangay: (e.target.value || null) as ReportInput["barangay"] })}
                >
                  <option value="">Choose…</option>
                  {BARANGAYS.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </NativeSelect>
              )}
            </Field>
            <Field
              label="Location or landmark"
              required
              hint="A street, landmark or nearby place. Avoid exact house numbers."
              error={errors.locationText}
            >
              {(p) => (
                <Input
                  {...p}
                  value={input.locationText}
                  maxLength={LIMITS.locationMax}
                  onChange={(e) => update({ locationText: e.target.value })}
                  autoComplete="off"
                />
              )}
            </Field>

            <fieldset className="space-y-3 rounded-lg border p-3">
              <legend className="px-1 text-sm font-semibold">
                Map pin <span className="font-normal text-muted-foreground">(optional)</span>
              </legend>
              {input.pin ? (
                <p className="flex flex-wrap items-center gap-2 text-sm">
                  <MapPin className="size-4 text-red-700" aria-hidden />
                  Pin set from {input.pin.source === "device" ? "device location" : "the map"} ({input.pin.lat.toFixed(5)},{" "}
                  {input.pin.lng.toFixed(5)}){input.pin.accuracyM ? `, accuracy about ${input.pin.accuracyM} m` : ""}.
                  <Button type="button" variant="outline" size="sm" onClick={() => update({ pin: null })}>
                    Remove pin
                  </Button>
                </p>
              ) : (
                <p className="text-sm text-muted-foreground">No pin. The location text above is enough.</p>
              )}
              {input.pin ? (
                <p className="text-sm text-muted-foreground" aria-live="polite">
                  {place === "looking"
                    ? "Finding the address…"
                    : place === "found"
                      ? "Barangay and location filled in from the pin. Edit them if they are not right."
                      : place === "outside"
                        ? "This pin looks to be outside San Pedro. Check the location."
                        : place === "none"
                          ? "We couldn't find the address for this pin. Enter the location in words above."
                          : null}
                </p>
              ) : null}
              <div className="flex flex-wrap gap-2">
                <DeviceLocationButton
                  onLocated={(pin) => {
                    setPin(pin);
                    toast.success("Your location is pinned on the map. Check that the pin looks right.");
                  }}
                />
                <Button type="button" variant="outline" onClick={() => setShowMap((v) => !v)} aria-expanded={showMap}>
                  <MapPin aria-hidden /> {showMap ? "Hide map" : "Place a pin on the map"}
                </Button>
              </div>
              {showMap ? (
                mapFailed ? (
                  <p role="alert" className="text-sm font-medium text-orange-900">
                    The map could not load (map tiles need an internet connection). Describe the location in words instead.
                  </p>
                ) : (
                  <div>
                    <p className="mb-1 text-xs text-muted-foreground">Tap the map to place the pin where the incident is.</p>
                    <AppMap
                      className="h-64 w-full"
                      label="Map for placing a report pin"
                      pin={input.pin}
                      onPick={(p) => setPin({ ...p, source: "map" })}
                      onTilesFailed={() => setMapFailed(true)}
                    />
                  </div>
                )
              ) : null}
              <FieldError>{errors.pin}</FieldError>
            </fieldset>

            <PhotoInput value={input.photo} onChange={(photo) => update({ photo })} error={errors.photo} />
          </div>
        ) : null}

        {step === 2 ? (
          <div className="space-y-5">
            <fieldset aria-describedby={errors.needsAssistance ? "assist-error" : undefined}>
              <legend className="mb-2 text-sm font-semibold">Is assistance needed? (required)</legend>
              <div className="grid gap-2 sm:grid-cols-2">
                {[
                  { v: true, label: "Yes, assistance is needed" },
                  { v: false, label: "No, just reporting" },
                ].map((o) => (
                  <label
                    key={String(o.v)}
                    className="flex min-h-12 cursor-pointer items-center gap-3 rounded-lg border-2 p-3 font-semibold has-checked:border-primary has-checked:bg-blue-50 has-focus-visible:outline-3 has-focus-visible:outline-ring"
                  >
                    <input
                      type="radio"
                      name="needs-assistance"
                      checked={input.needsAssistance === o.v}
                      onChange={() => update({ needsAssistance: o.v })}
                      className="size-4 accent-(--primary)"
                    />
                    {o.label}
                  </label>
                ))}
              </div>
              <FieldError id="assist-error">{errors.needsAssistance}</FieldError>
            </fieldset>
            {input.needsAssistance ? (
              <Field
                label="What kind of assistance?"
                optional
                hint="A short explanation, e.g. “transport for 3 people”. Do not include medical details or names."
                error={errors.assistanceDetails}
              >
                {(p) => (
                  <Textarea
                    {...p}
                    rows={3}
                    value={input.assistanceDetails}
                    maxLength={LIMITS.assistanceMax}
                    onChange={(e) => update({ assistanceDetails: e.target.value })}
                  />
                )}
              </Field>
            ) : null}
            <Alert tone="caution">
              <TriangleExclamationPoint aria-hidden />
              <AlertDescription>
                <p>
                  If anyone is in immediate danger, call{" "}
                  <a href="tel:911" className="font-semibold underline">
                    911
                  </a>{" "}
                  now. Reports are reviewed by operations staff before a team is sent.
                </p>
              </AlertDescription>
            </Alert>
          </div>
        ) : null}

        {isLast ? <ReviewSummary input={input} mode={mode} onEdit={goTo} /> : null}
      </Card>

      {isLast ? (
        <Alert tone={online ? "info" : "warning"}>
          <HardDrive aria-hidden />
          <AlertTitle>{online ? "Ready to send" : "You're offline"}</AlertTitle>
          <AlertDescription>
            <p>
              {online
                ? "Your report is saved on this phone first, then sent. If sending fails it stays saved so you can retry."
                : "Your report will be saved on this phone and sent automatically when you're back online."}
            </p>
          </AlertDescription>
        </Alert>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-2">
        {step > 0 ? (
          <Button type="button" variant="outline" onClick={() => goTo(step - 1)}>
            <ArrowLeft aria-hidden /> Back
          </Button>
        ) : (
          <span />
        )}
        {isLast ? (
          <Button type="button" size="lg" onClick={submit} disabled={submitting}>
            <Send aria-hidden />
            {submitting ? "Saving and sending…" : online ? "Send report" : "Save report on this phone"}
          </Button>
        ) : (
          <Button type="button" size="lg" onClick={next}>
            Next <ArrowRight aria-hidden />
          </Button>
        )}
      </div>
      <p className="text-xs text-muted-foreground" aria-live="polite">
        {draftState === "saved" ? "Draft saved on this device." : " "}
      </p>
    </div>
  );
}

function ReviewSummary({ input, mode, onEdit }: { input: ReportInput; mode: "resident" | "desk"; onEdit: (step: number) => void }) {
  const rows: { label: string; value: React.ReactNode; step: number }[] = [
    { label: "Category", value: input.category ? CATEGORY_LABELS[input.category] : "—", step: 0 },
    ...(mode === "desk" ? [{ label: "Person assisted", value: input.assistedPersonAlias || "—", step: 1 }] : []),
    { label: "Description", value: input.description || "—", step: 1 },
    { label: "Barangay", value: barangayName(input.barangay), step: 1 },
    { label: "Location or landmark", value: input.locationText || "—", step: 1 },
    {
      label: "Map pin",
      value: input.pin ? `${input.pin.lat.toFixed(5)}, ${input.pin.lng.toFixed(5)} (${input.pin.source === "device" ? "device location" : "map"})` : "None",
      step: 1,
    },
    {
      label: "Photo",
      value: input.photo ? (
        // eslint-disable-next-line @next/next/no-img-element -- local data URL preview
        <img src={input.photo.dataUrl} alt="Attached photograph" className="mt-1 h-24 rounded-md object-cover" />
      ) : (
        "None"
      ),
      step: 1,
    },
    {
      label: "Assistance needed",
      value:
        input.needsAssistance === null ? "—" : input.needsAssistance ? `Yes${input.assistanceDetails ? ` — ${input.assistanceDetails}` : ""}` : "No",
      step: 2,
    },
  ];
  return (
    <div>
      <p className="mb-3 text-sm text-muted-foreground">Check your report before sending. You can edit any section.</p>
      <dl className="divide-y rounded-lg border">
        {rows.map((r) => (
          <div key={r.label} className="flex items-start gap-3 p-3">
            <div className="min-w-0 flex-1">
              <dt className="text-xs font-semibold text-muted-foreground">{r.label}</dt>
              <dd className="mt-0.5 text-sm wrap-break-word whitespace-pre-wrap">{r.value}</dd>
            </div>
            <Button type="button" variant="ghost" size="sm" onClick={() => onEdit(r.step)}>
              <Pencil aria-hidden /> Edit<span className="sr-only"> {r.label}</span>
            </Button>
          </div>
        ))}
      </dl>
    </div>
  );
}

function SubmissionResult({
  result,
  mode,
  detailsHref,
  onRetry,
  retrying,
  onNew,
}: {
  result: Result;
  mode: "resident" | "desk";
  detailsHref: (id: string) => string;
  onRetry: (clientId: string) => void;
  retrying: boolean;
  onNew: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => ref.current?.focus(), [result]);
  return (
    <div ref={ref} tabIndex={-1} className="space-y-4 outline-none" aria-live="polite">
      {result.kind === "received" ? (
        <Alert tone="info">
          <CircleCheckBig aria-hidden />
          <AlertTitle className="text-base">{RESIDENT_MESSAGES.received_new}</AlertTitle>
          <AlertDescription>
            <p>
              Reference number: <strong className="text-base">{result.referenceNo}</strong>
            </p>
            <p>{RECEIPT_DISCLAIMER}</p>
            {result.photoPending ? (
              <p className="font-semibold text-orange-900">
                The photo could not be sent yet. It stays on this phone; you can retry it from the report details.
              </p>
            ) : null}
          </AlertDescription>
        </Alert>
      ) : result.kind === "saved" ? (
        <Alert tone="caution">
          <HardDrive aria-hidden />
          <AlertTitle className="text-base">{RESIDENT_MESSAGES.saved_on_device}</AlertTitle>
          <AlertDescription>
            <p>It will be sent automatically when you’re back online. You can also send it from My reports.</p>
          </AlertDescription>
        </Alert>
      ) : (
        <Alert tone="danger">
          <TriangleExclamationPoint aria-hidden />
          <AlertTitle className="text-base">Not sent yet — your report is still saved on this phone.</AlertTitle>
          <AlertDescription>
            <p>{result.error}</p>
            <p>Retrying is safe: the same report will never be created twice.</p>
          </AlertDescription>
        </Alert>
      )}
      <div className="flex flex-wrap gap-2">
        {result.kind === "failed" ? (
          <Button onClick={() => onRetry(result.clientId)} disabled={retrying}>
            <RotateCcw aria-hidden /> {retrying ? "Retrying…" : "Retry sending"}
          </Button>
        ) : null}
        {result.kind === "received" ? (
          <Button asChild>
            <Link href={detailsHref(result.incidentId)}>{mode === "desk" ? "Open report" : "View report and updates"}</Link>
          </Button>
        ) : mode === "resident" ? (
          <Button asChild variant="outline">
            <Link href={`/my-reports/${result.clientId}`}>View saved report</Link>
          </Button>
        ) : null}
        <Button variant="outline" onClick={onNew}>
          {mode === "desk" ? "Enter another report" : "Report another incident"}
        </Button>
      </div>
    </div>
  );
}
