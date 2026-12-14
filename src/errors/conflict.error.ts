import { CustomError } from '@loomcore/common/errors';

/**
 * HTTP 409 — a request that conflicts with the current state of the resource.
 * Optional `details` is an opaque payload forwarded in the error response; the library does not inspect or shape it.
 */
export class ConflictError extends CustomError {
  statusCode = 409;
  details?: unknown;

  constructor(message: string, details?: unknown) {
    super(message);
    this.details = details;

    Object.setPrototypeOf(this, ConflictError.prototype);

    Error.captureStackTrace(this, ConflictError);
  }

  serializeErrors(): { message: string; field?: string | undefined }[] {
    return [{ message: this.message }];
  }
}
