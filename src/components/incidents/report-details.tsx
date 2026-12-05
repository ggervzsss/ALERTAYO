import { MapPin } from "lucide-react";
import { barangayName, CATEGORY_LABELS } from "@/lib/domain/constants";
import type { Incident, ReportInput } from "@/lib/domain/types";
import { ReceivedPhoto } from "./report-photo";

/** The original report as submitted. */
export function ReportDetails({
  input,
  photo,
  compact = false,
}: {
  input: Pick<ReportInput, "category" | "description" | "barangay" | "locationText" | "pin" | "needsAssistance" | "assistanceDetails">;
  photo?: Incident["photo"] | { status: "local"; dataUrl: string; name: string };
  /** For pages whose header already names the category and place: skip them, the pin and a "No" for assistance. */
  compact?: boolean;
}) {
  return (
    <dl className="grid gap-3 text-sm sm:grid-cols-2">
      {compact ? null : (
        <>
          <div>
            <dt className="text-xs font-semibold text-muted-foreground">Category</dt>
            <dd>{input.category ? CATEGORY_LABELS[input.category] : "—"}</dd>
          </div>
          <div>
            <dt className="text-xs font-semibold text-muted-foreground">Barangay</dt>
            <dd>{barangayName(input.barangay)}</dd>
          </div>
        </>
      )}
      <div className="sm:col-span-2">
        <dt className="text-xs font-semibold text-muted-foreground">Description</dt>
        <dd className="whitespace-pre-wrap">{input.description}</dd>
      </div>
      {compact ? null : (
        <div>
          <dt className="text-xs font-semibold text-muted-foreground">Location or landmark</dt>
          <dd>{input.locationText}</dd>
        </div>
      )}
      {compact ? null : (
      <div>
        <dt className="text-xs font-semibold text-muted-foreground">Map pin</dt>
        <dd className="flex items-center gap-1">
          {input.pin ? (
            <>
              <MapPin className="size-4 text-red-700" aria-hidden />
              {input.pin.lat.toFixed(5)}, {input.pin.lng.toFixed(5)} ({input.pin.source === "device" ? "device location" : "map"})
            </>
          ) : (
            "None"
          )}
        </dd>
      </div>
      )}
      {compact && !input.needsAssistance ? null : (
        <div className="sm:col-span-2">
          <dt className="text-xs font-semibold text-muted-foreground">Assistance needed</dt>
          <dd className={compact ? "font-semibold text-orange-900" : undefined}>
            {input.needsAssistance ? "Yes" : "No"}
            {input.needsAssistance && input.assistanceDetails ? `: ${input.assistanceDetails}` : ""}
          </dd>
        </div>
      )}
      {photo && photo.status !== "none" ? (
        <div className="sm:col-span-2">
          <dt className="text-xs font-semibold text-muted-foreground">Photograph</dt>
          <dd>
            {photo.status === "pending_upload" ? (
              <span className="font-medium text-orange-900">Not uploaded yet — still on the reporting device ({photo.name}).</span>
            ) : photo.status === "received" ? (
              <ReceivedPhoto path={photo.path} name={photo.name} />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element -- local data URL saved on this device
              <img src={photo.dataUrl} alt="Photograph attached to the report" className="mt-1 max-h-60 rounded-md object-contain" />
            )}
          </dd>
        </div>
      ) : null}
    </dl>
  );
}
