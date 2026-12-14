import { describe, it, expect, vi, beforeAll } from 'vitest';
import { Request, Response, NextFunction } from 'express';
import { errorHandler } from '../error-handler.js';
import { ConflictError } from '../../errors/conflict.error.js';
import { BadRequestError } from '../../errors/bad-request.error.js';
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
      const error = new ConflictError('Resource conflict');

      errorHandler(error, req, res, mockNext);

      expect(res.status).toHaveBeenCalledWith(409);
    });

    it('should include the error message in the response', () => {
      const res = createMockResponse();
      const req = createMockRequest();
      const error = new ConflictError('Version mismatch');

      errorHandler(error, req, res, mockNext);

      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          status: 409,
          errors: [{ message: 'Version mismatch' }],
        })
      );
    });

    it('should include details in the response when provided', () => {
      const res = createMockResponse();
      const req = createMockRequest();
      const details = { expectedVersion: 2, actualVersion: 3 };
      const error = new ConflictError('Version mismatch', details);

      errorHandler(error, req, res, mockNext);

      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          status: 409,
          errors: [{ message: 'Version mismatch' }],
          details: { expectedVersion: 2, actualVersion: 3 },
        })
      );
    });

    it('should not include details field when details is undefined', () => {
      const res = createMockResponse();
      const req = createMockRequest();
      const error = new ConflictError('Simple conflict');

      errorHandler(error, req, res, mockNext);

      const jsonCall = vi.mocked(res.json).mock.calls[0][0];
      expect(jsonCall).not.toHaveProperty('details');
      expect(jsonCall.success).toBe(false);
      expect(jsonCall.status).toBe(409);
    });

    it('should handle details with various data types', () => {
      const res = createMockResponse();
      const req = createMockRequest();
      const details = {
        count: 5,
        ids: ['a', 'b', 'c'],
        nested: { level: 1, items: [{ x: 1 }] },
        flag: true,
      };
      const error = new ConflictError('Complex conflict', details);

      errorHandler(error, req, res, mockNext);

      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          details: {
            count: 5,
            ids: ['a', 'b', 'c'],
            nested: { level: 1, items: [{ x: 1 }] },
            flag: true,
          },
        })
      );
    });

    it('should handle details as a simple array', () => {
      const res = createMockResponse();
      const req = createMockRequest();
      const details = ['alpha', 'beta'];
      const error = new ConflictError('Resource conflict', details);

      errorHandler(error, req, res, mockNext);

      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          details: ['alpha', 'beta'],
        })
      );
    });

    it('should handle details as a string', () => {
      const res = createMockResponse();
      const req = createMockRequest();
      const error = new ConflictError('Conflict', 'Additional info');

      errorHandler(error, req, res, mockNext);

      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          details: 'Additional info',
        })
      );
    });
  });

  describe('other CustomError handling', () => {
    it('should not include details for errors without details property', () => {
      const res = createMockResponse();
      const req = createMockRequest();
      const error = new BadRequestError('Invalid input');

      errorHandler(error, req, res, mockNext);

      const jsonCall = vi.mocked(res.json).mock.calls[0][0];
      expect(jsonCall).not.toHaveProperty('details');
      expect(jsonCall.status).toBe(400);
    });
  });

  describe('non-CustomError handling', () => {
    it('should respond with 500 for generic errors', () => {
      const res = createMockResponse();
      const req = createMockRequest();
      const error = new Error('Something went wrong');

      errorHandler(error, req, res, mockNext);

      expect(res.status).toHaveBeenCalledWith(500);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          status: 500,
          errors: [{ message: 'Something went wrong' }],
        })
      );
    });

    it('should not include details for generic errors', () => {
      const res = createMockResponse();
      const req = createMockRequest();
      const error = new Error('Generic error');

      errorHandler(error, req, res, mockNext);

      const jsonCall = vi.mocked(res.json).mock.calls[0][0];
      expect(jsonCall).not.toHaveProperty('details');
    });
  });
});
