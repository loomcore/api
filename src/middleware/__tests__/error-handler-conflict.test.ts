import { describe, it, expect, vi, beforeAll } from 'vitest';
import { Request, Response, NextFunction } from 'express';
import { errorHandler } from '../error-handler.js';
import { ConflictError } from '../../errors/conflict.error.js';
import { setupTestConfig } from '../../__tests__/common-test.utils.js';

describe('errorHandler middleware', () => {
  beforeAll(() => {
    setupTestConfig(true, process.env.TEST_DATABASE === 'postgres' ? 'postgres' : 'mongodb');
  });

  const createMockResponse = () => {
    const res: Partial<Response> = {
      status: vi.fn().mockReturnThis(),
      json: vi.fn().mockReturnThis(),
    };
    return res as Response;
  };

  const createMockRequest = (overrides: Partial<Request> = {}): Request => {
    return {
      path: '/test',
      method: 'DELETE',
      body: {},
      query: {},
      params: {},
      headers: {},
      ...overrides,
    } as Request;
  };

  const mockNext: NextFunction = vi.fn();

  describe('ConflictError handling', () => {
    it('should respond with 409 status for ConflictError', () => {
      const res = createMockResponse();
      const req = createMockRequest();
      const error = new ConflictError('Delete was blocked');

      errorHandler(error, req, res, mockNext);

      expect(res.status).toHaveBeenCalledWith(409);
    });

    it('should serialize a ConflictError with no reasons as a single errors entry', () => {
      const res = createMockResponse();
      const req = createMockRequest();
      const error = new ConflictError('Delete was blocked');

      errorHandler(error, req, res, mockNext);

      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          status: 409,
          errors: [{ message: 'Delete was blocked' }],
        }),
      );
    });

    it('should serialize a ConflictError with reasons into the errors array', () => {
      const res = createMockResponse();
      const req = createMockRequest();
      const error = new ConflictError('Delete was blocked', ['Reason one', 'Reason two']);

      errorHandler(error, req, res, mockNext);

      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          status: 409,
          errors: [
            { message: 'Delete was blocked' },
            { message: 'Reason one' },
            { message: 'Reason two' },
          ],
        }),
      );
    });
  });
});
