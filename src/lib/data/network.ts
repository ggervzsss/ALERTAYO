/**
 * Simulated network conditions for the demo system.
 *
 * "Simulate offline" and the failure modes only affect delivery to the mock
 * backend. They do not change the browser's real connection (map tiles, for
 * example, still load from the internet when it is available).
 */
export type FailureMode =
  | "none"
  | "fail_before_receipt"
  | "fail_after_receipt"
  | "photo_upload_fails";

export const FAILURE_MODE_LABELS: Record<FailureMode, { label: string; help: string }> = {
  none: { label: "No simulated failures", help: "Submissions succeed when the demo connection is online." },
  fail_before_receipt: {
    label: "Fail before receipt",
    help: "The demo system never receives the report. Retrying later sends it once.",
  },
  fail_after_receipt: {
    label: "Lose the confirmation",
    help: "The demo system receives the report but the confirmation is lost. Retrying must not create a duplicate.",
  },
  photo_upload_fails: {
    label: "Photo upload fails",
    help: "Report details are received; the optional photo stays on the device to retry separately.",
  },
};

export interface NetworkConditions {
  /** Effective demo connectivity (browser online AND not simulating offline). */
  online: boolean;
  failureMode: FailureMode;
}

export type NetworkConditionsProvider = () => NetworkConditions;

export const ALWAYS_ONLINE: NetworkConditionsProvider = () => ({ online: true, failureMode: "none" });
