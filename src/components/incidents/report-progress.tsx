import { RESIDENT_STEPS, residentStatus } from "@/lib/domain/resident-wording";
import type { ResponseState } from "@/lib/domain/types";
import { cn } from "@/lib/utils";

/**
 * Where a resident's report is: Received → Reviewed → Team assigned → Resolved.
 * One track replaces the separate delivery, verification and response pills.
 */
export function ReportProgress({ response, variant = "compact" }: { response: ResponseState; variant?: "compact" | "full" }) {
  const { label, step } = residentStatus(response);
  const done = response === "resolved";
  const bar = (i: number) => cn("h-1.5 flex-1 rounded-full", i < step ? (done ? "bg-emerald-600" : "bg-primary") : "bg-muted");

  if (variant === "compact") {
    return (
      <span className="flex items-center gap-2">
        <span className="flex w-16 shrink-0 gap-0.5" aria-hidden>
          {RESIDENT_STEPS.map((s, i) => (
            <span key={s} className={bar(i)} />
          ))}
        </span>
        <span className={cn("text-sm font-semibold", done ? "text-emerald-800" : "text-primary")}>{label}</span>
      </span>
    );
  }

  return (
    <div>
      <p className="sr-only">
        Step {step} of {RESIDENT_STEPS.length}: {label}
      </p>
      <ol className="grid grid-cols-4 gap-1" aria-hidden>
        {RESIDENT_STEPS.map((s, i) => (
          <li key={s}>
            <span className={cn("block", bar(i))} />
            <span
              className={cn(
                "mt-1.5 block text-[11px] leading-tight",
                i === step - 1 ? "font-semibold text-foreground" : i < step ? "text-foreground" : "text-muted-foreground",
              )}
            >
              {s}
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}
