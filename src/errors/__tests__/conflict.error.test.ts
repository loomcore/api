import { describe, it, expect } from 'vitest';
import { ConflictError } from '../conflict.error.js';
import { CustomError } from '@loomcore/common/errors';

describe('ConflictError', () => {
  describe('constructor', () => {
    it('should create an error with the given message', () => {
      const error = new ConflictError('Cannot delete entity');

      expect(error.message).toBe('Cannot delete entity');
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
      const details = { dependents: ['entity-1', 'entity-2'] };
      const error = new ConflictError('Cannot delete: has dependents', details);

      expect(error.details).toEqual(details);
    });

    it('should store complex details object', () => {
      const details = {
        dependents: [
          { type: 'Template', id: 'tpl-1', name: 'My Template' },
          { type: 'Query', id: 'qry-1', name: 'My Query' },
        ],
        count: 2,
      };
      const error = new ConflictError('Entity has 2 dependents', details);

      expect(error.details).toEqual(details);
      const typedDetails = error.details as typeof details;
      expect(typedDetails.dependents).toHaveLength(2);
      expect(typedDetails.count).toBe(2);
    });
  });

  describe('serializeErrors', () => {
    it('should return an array with the message', () => {
      const error = new ConflictError('Cannot delete entity');

      const serialized = error.serializeErrors();

      expect(serialized).toEqual([{ message: 'Cannot delete entity' }]);
    });

    it('should return the same format regardless of details', () => {
      const error = new ConflictError('Has dependents', { dependents: ['a', 'b'] });

      const serialized = error.serializeErrors();

      expect(serialized).toEqual([{ message: 'Has dependents' }]);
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
