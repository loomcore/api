import { CustomError } from '@loomcore/common/errors';

/**
 * ConflictError (HTTP 409) - Thrown when a request conflicts with the current state
 * of the resource, such as when trying to delete an entity that has dependents.
 *
 * Supports an optional `details` payload (e.g., a list of dependent entities)
 * that is serialized in the error response.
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
