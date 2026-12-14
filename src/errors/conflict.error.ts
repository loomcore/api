import { CustomError } from '@loomcore/common/errors';

/**
 * HTTP 409 — a request that conflicts with the current state of the resource.
 */
export class ConflictError extends CustomError {
  statusCode = 409;
  readonly reasons: string[];

  constructor(message: string, reasons: string[] = []) {
    super(message);
    this.reasons = [...reasons];

    Object.setPrototypeOf(this, ConflictError.prototype);

    Error.captureStackTrace(this, ConflictError);
  }

  serializeErrors(): { message: string; field?: string | undefined }[] {
    return [{ message: this.message }, ...this.reasons.map((reason) => ({ message: reason }))];
  }
}
