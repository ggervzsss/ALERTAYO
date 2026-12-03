/**
 * Network conditions seen by the data layer. In the app only `online` varies
 * (the browser's connection). Failure modes let the unit tests' MockBackend
 * reproduce lost requests and lost confirmations.
 */
export type FailureMode =
  | "none"
  | "fail_before_receipt"
  | "fail_after_receipt"
  | "photo_upload_fails";

export interface NetworkConditions {
  online: boolean;
  failureMode: FailureMode;
}

export type NetworkConditionsProvider = () => NetworkConditions;

export const ALWAYS_ONLINE: NetworkConditionsProvider = () => ({ online: true, failureMode: "none" });
