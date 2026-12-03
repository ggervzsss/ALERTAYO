export class PermissionError extends Error {
  readonly kind = "permission";
  constructor(message = "This demo role is not allowed to do that.") {
    super(message);
    this.name = "PermissionError";
  }
}

export class WorkflowError extends Error {
  readonly kind = "workflow";
  constructor(message: string) {
    super(message);
    this.name = "WorkflowError";
  }
}

export class ValidationError extends Error {
  readonly kind = "validation";
  constructor(
    public readonly fieldErrors: Record<string, string>,
    message = "Some information is missing or invalid.",
  ) {
    super(message);
    this.name = "ValidationError";
  }
}

/** A simulated connectivity or transport failure. Safe to retry. */
export class NetworkError extends Error {
  readonly kind = "network";
  constructor(message: string) {
    super(message);
    this.name = "NetworkError";
  }
}

export class NotFoundError extends Error {
  readonly kind = "not_found";
  constructor(message = "Record not found.") {
    super(message);
    this.name = "NotFoundError";
  }
}

export function errorMessage(err: unknown): string {
  if (err instanceof Error) return err.message;
  return "Something went wrong.";
}
