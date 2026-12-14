import { describe, it, expect } from 'vitest';
import { ConflictError } from '../conflict.error.js';
import { CustomError } from '@loomcore/common/errors';

describe('ConflictError', () => {
  describe('constructor', () => {
    it('should create an error with the given message', () => {
      const error = new ConflictError('Delete was blocked');

      expect(error.message).toBe('Delete was blocked');
    });

    it('should have statusCode 409', () => {
      const error = new ConflictError('Conflict');

      expect(error.statusCode).toBe(409);
    });

    it('should extend CustomError', () => {
      const error = new ConflictError('Conflict');

      expect(error).toBeInstanceOf(CustomError);
    });

    it('should default reasons to an empty array when none are provided', () => {
      const error = new ConflictError('Conflict');

      expect(error.reasons).toEqual([]);
    });

    it('should store the provided reasons', () => {
      const error = new ConflictError('Delete was blocked', ['Reason one', 'Reason two']);

      expect(error.reasons).toEqual(['Reason one', 'Reason two']);
    });
  });

  describe('serializeErrors', () => {
    it('should return only the message when there are no reasons', () => {
      const error = new ConflictError('Delete was blocked');

      const serialized = error.serializeErrors();

      expect(serialized).toEqual([{ message: 'Delete was blocked' }]);
    });

    it('should return the message followed by each reason', () => {
      const error = new ConflictError('Delete was blocked', ['alpha', 'beta']);

      const serialized = error.serializeErrors();

      expect(serialized).toEqual([
        { message: 'Delete was blocked' },
        { message: 'alpha' },
        { message: 'beta' },
      ]);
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
