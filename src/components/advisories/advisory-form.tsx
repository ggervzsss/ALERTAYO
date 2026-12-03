"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Field } from "@/components/common/field";
import { useApp } from "@/components/providers/app-provider";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { validateAdvisoryInput } from "@/lib/domain/advisories";
import { ADVISORY_LEVEL_LABELS, BARANGAYS } from "@/lib/domain/constants";
import { errorMessage, ValidationError } from "@/lib/domain/errors";
import type { Advisory, AdvisoryLevel } from "@/lib/domain/types";

const ALL_AREAS = "All barangays";
const AREA_OPTIONS = [ALL_AREAS, ...BARANGAYS.map((b) => b.name)];

/** Publish a new advisory, or issue an update/replacement of an existing one. */
export function AdvisoryFormDialog({
  open,
  onOpenChange,
  original,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  original?: Advisory;
}) {
  const { backend, persona } = useApp();
  const isUpdate = !!original;
  const [title, setTitle] = useState(original?.title ?? "");
  const [message, setMessage] = useState(original?.message ?? "");
  const [level, setLevel] = useState<AdvisoryLevel>(original?.level ?? "caution");
  const [areas, setAreas] = useState<string[]>(original?.affectedAreas ?? []);
  const [actions, setActions] = useState((original?.recommendedActions ?? []).join("\n"));
  const [changeSummary, setChangeSummary] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  async function submit() {
    const input = {
      title,
      message,
      level,
      affectedAreas: areas,
      recommendedActions: actions.split("\n").map((a) => a.trim()).filter(Boolean),
      changeSummary,
    };
    const errs = validateAdvisoryInput(input, isUpdate);
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    try {
      if (original) await backend.issueAdvisoryUpdate(persona, original.id, input);
      else await backend.publishAdvisory(persona, input);
      toast.success(isUpdate ? "Update published. The earlier advisory is now marked outdated." : "Advisory published. Residents see it right away.");
      onOpenChange(false);
    } catch (err) {
      if (err instanceof ValidationError) setErrors(err.fieldErrors);
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>{isUpdate ? "Issue an update or correction" : "Publish an advisory"}</DialogTitle>
          <DialogDescription>
            {isUpdate
              ? "Published wording is never edited. This creates a new advisory that replaces the earlier one; the original stays visible, marked outdated."
              : "Published advisories appear immediately for every signed-in resident and staff member."}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          {isUpdate ? (
            <Field label="What changed?" required error={errors.changeSummary} hint="Shown to the public with the update.">
              {(p) => <Textarea {...p} rows={2} value={changeSummary} onChange={(e) => setChangeSummary(e.target.value)} />}
            </Field>
          ) : null}
          <Field label="Title" required error={errors.title}>
            {(p) => <Input {...p} value={title} onChange={(e) => setTitle(e.target.value)} />}
          </Field>
          <Field label="Level" required>
            {(p) => (
              <NativeSelect {...p} value={level} onChange={(e) => setLevel(e.target.value as AdvisoryLevel)}>
                {(Object.keys(ADVISORY_LEVEL_LABELS) as AdvisoryLevel[]).map((l) => (
                  <option key={l} value={l}>
                    {ADVISORY_LEVEL_LABELS[l]}
                  </option>
                ))}
              </NativeSelect>
            )}
          </Field>
          <Field label="Message" required error={errors.message}>
            {(p) => <Textarea {...p} rows={4} value={message} onChange={(e) => setMessage(e.target.value)} />}
          </Field>
          <fieldset aria-describedby={errors.affectedAreas ? "areas-error" : undefined}>
            <legend className="text-sm font-semibold">Affected areas (required)</legend>
            <div className="mt-1 flex flex-wrap gap-2">
              {AREA_OPTIONS.map((a) => (
                <label key={a} className="flex min-h-10 items-center gap-2 rounded-md border px-3 text-sm">
                  <input
                    type="checkbox"
                    checked={areas.includes(a)}
                    onChange={(e) => setAreas((cur) => (e.target.checked ? [...cur, a] : cur.filter((x) => x !== a)))}
                    className="size-4 accent-[var(--primary)]"
                  />
                  {a}
                </label>
              ))}
            </div>
            {errors.affectedAreas ? (
              <p id="areas-error" className="mt-1 text-sm font-medium text-red-800">
                {errors.affectedAreas}
              </p>
            ) : null}
          </fieldset>
          <Field label="Recommended actions" optional hint="One per line.">
            {(p) => <Textarea {...p} rows={3} value={actions} onChange={(e) => setActions(e.target.value)} />}
          </Field>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={submit} disabled={busy}>
            {busy ? "Publishing…" : isUpdate ? "Publish update" : "Publish advisory"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
