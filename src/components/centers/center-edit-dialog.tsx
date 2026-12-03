"use client";

import { useState } from "react";
import { Plus, Trash } from "lucide-react";
import { toast } from "sonner";
import { Field } from "@/components/common/field";
import { useApp } from "@/components/providers/app-provider";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { availableSpaces, validateCenterUpdate } from "@/lib/domain/centers";
import { CENTER_STATUS_LABELS } from "@/lib/domain/constants";
import { errorMessage } from "@/lib/domain/errors";
import type { CenterStatus, EvacuationCenter, ResourceItem, ResourceLevel } from "@/lib/domain/types";
import { newId } from "@/lib/ids";

export function CenterEditDialog({ center, onClose }: { center: EvacuationCenter; onClose: () => void }) {
  const { backend, persona } = useApp();
  const [capacity, setCapacity] = useState(String(center.capacity));
  const [occupancy, setOccupancy] = useState(String(center.occupancy));
  const [status, setStatus] = useState<CenterStatus>(center.status);
  const [needs, setNeeds] = useState(center.needs.join("\n"));
  const [notes, setNotes] = useState(center.notes);
  const [resources, setResources] = useState<ResourceItem[]>(center.resources.map((r) => ({ ...r })));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const cap = Number(capacity);
  const occ = Number(occupancy);
  const preview = Number.isFinite(cap) && Number.isFinite(occ) ? availableSpaces({ capacity: cap, occupancy: occ }) : null;

  const patchResource = (i: number, patch: Partial<ResourceItem>) =>
    setResources((rs) => rs.map((r, idx) => (idx === i ? { ...r, ...patch } : r)));

  async function save() {
    const input = {
      capacity: capacity.trim() === "" ? NaN : cap,
      occupancy: occupancy.trim() === "" ? NaN : occ,
      status,
      needs: needs.split("\n"),
      resources,
      notes,
    };
    const errs = validateCenterUpdate(input);
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    try {
      await backend.updateCenter(persona, center.id, input);
      toast.success("Center information updated.");
      onClose();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>Update {center.name}</DialogTitle>
          <DialogDescription>Changes are shown to residents right away. Available spaces are calculated automatically.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Field label="Capacity" required error={errors.capacity}>
              {(p) => <Input {...p} type="number" inputMode="numeric" min={0} value={capacity} onChange={(e) => setCapacity(e.target.value)} />}
            </Field>
            <Field label="Current occupancy" required error={errors.occupancy}>
              {(p) => <Input {...p} type="number" inputMode="numeric" min={0} value={occupancy} onChange={(e) => setOccupancy(e.target.value)} />}
            </Field>
          </div>
          <p className="text-sm" aria-live="polite">
            Available spaces: <strong>{preview ?? "—"}</strong>
          </p>
          <Field label="Operating status" required>
            {(p) => (
              <NativeSelect {...p} value={status} onChange={(e) => setStatus(e.target.value as CenterStatus)}>
                {(Object.keys(CENTER_STATUS_LABELS) as CenterStatus[]).map((s) => (
                  <option key={s} value={s}>
                    {CENTER_STATUS_LABELS[s]}
                  </option>
                ))}
              </NativeSelect>
            )}
          </Field>
          <fieldset className="space-y-2">
            <legend className="text-sm font-semibold">Supplies</legend>
            {resources.map((r, i) => (
              <div key={r.id} className="grid grid-cols-[1fr_5rem_5rem] gap-2 rounded-lg border p-2 sm:grid-cols-[1fr_5rem_5rem_7rem_auto]">
                <Input aria-label="Supply name" value={r.name} onChange={(e) => patchResource(i, { name: e.target.value })} />
                <Input aria-label={`Quantity of ${r.name || "supply"}`} type="number" min={0} value={r.quantity} onChange={(e) => patchResource(i, { quantity: Number(e.target.value) })} />
                <Input aria-label={`Unit for ${r.name || "supply"}`} value={r.unit} onChange={(e) => patchResource(i, { unit: e.target.value })} />
                <NativeSelect aria-label={`Level of ${r.name || "supply"}`} value={r.level} onChange={(e) => patchResource(i, { level: e.target.value as ResourceLevel })}>
                  <option value="adequate">Adequate</option>
                  <option value="low">Low</option>
                  <option value="out">Out</option>
                </NativeSelect>
                <Button type="button" variant="ghost" size="icon" aria-label={`Remove ${r.name || "supply"}`} onClick={() => setResources((rs) => rs.filter((_, idx) => idx !== i))}>
                  <Trash aria-hidden />
                </Button>
                {errors[`resources.${i}`] ? <p className="col-span-full text-sm text-red-800">{errors[`resources.${i}`]}</p> : null}
              </div>
            ))}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setResources((rs) => [...rs, { id: newId("res"), name: "", quantity: 0, unit: "pcs", level: "adequate" }])}
            >
              <Plus aria-hidden /> Add supply
            </Button>
          </fieldset>
          <Field label="Outstanding needs" optional hint="One per line.">
            {(p) => <Textarea {...p} rows={3} value={needs} onChange={(e) => setNeeds(e.target.value)} />}
          </Field>
          <Field label="Notes" optional>
            {(p) => <Textarea {...p} rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />}
          </Field>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={save} disabled={busy}>
            {busy ? "Saving…" : "Save changes"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
