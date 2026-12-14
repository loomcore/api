import { describe, it, expect } from 'vitest';
import { ConflictError } from '../conflict.error.js';
import { CustomError } from '@loomcore/common/errors';

describe('ConflictError', () => {
  describe('constructor', () => {
    it('should create an error with the given message', () => {
      const error = new ConflictError('Version mismatch');

      expect(error.message).toBe('Version mismatch');
    });

    it('should have statusCode 409', () => {
      const error = new ConflictError('Conflict');

      expect(error.statusCode).toBe(409);
    });

    it('should extend CustomError', () => {
      const error = new ConflictError('Conflict');

      expect(error).toBeInstanceOf(CustomError);
    });

    it('should have undefined details when not provided', () => {
      const error = new ConflictError('Conflict');

      expect(error.details).toBeUndefined();
    });

    it('should store the details when provided', () => {
      const details = { field: 'email' };
      const error = new ConflictError('Duplicate value', details);

      expect(error.details).toEqual(details);
    });

    it('should store a nested details object', () => {
      const details = {
        expectedVersion: 2,
        actualVersion: 3,
        extra: { foo: 'bar' },
      };
      const error = new ConflictError('Version mismatch', details);

      expect(error.details).toEqual(details);
      const typedDetails = error.details as typeof details;
      expect(typedDetails.expectedVersion).toBe(2);
      expect(typedDetails.actualVersion).toBe(3);
      expect(typedDetails.extra.foo).toBe('bar');
    });
  });

  describe('serializeErrors', () => {
    it('should return an array with the message', () => {
      const error = new ConflictError('Version mismatch');

      const serialized = error.serializeErrors();

      expect(serialized).toEqual([{ message: 'Version mismatch' }]);
    });

    it('should return the same format regardless of details', () => {
      const error = new ConflictError('Resource conflict', { expectedVersion: 2, actualVersion: 3 });

      const serialized = error.serializeErrors();

      expect(serialized).toEqual([{ message: 'Resource conflict' }]);
    });
  });

  describe('stack trace', () => {
    it('should capture a stack trace', () => {
      const error = new ConflictError('Test error');

      expect(error.stack).toBeDefined();
      expect(error.stack).toContain('Test error');
    });
  });
});
