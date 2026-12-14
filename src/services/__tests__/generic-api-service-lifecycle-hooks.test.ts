import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import type { Filters, IEntity } from '@loomcore/common/models';
import { GenericApiService } from '../generic-api-service/generic-api.service.js';
import { TestExpressApp } from '../../__tests__/test-express-app.js';
import { TestEntity, testModelSpec } from '../../__tests__/index.js';
import { IDatabase } from '../../databases/models/index.js';
import { getTestMetaOrgContext } from '../../__tests__/test-objects.js';
import { ConflictError } from '../../errors/conflict.error.js';
import type { DeleteResult } from '../../databases/models/delete-result.js';
import type { WriteOperation } from '../write-operation.type.js';
import type { IRequestContext } from '../request-context.interface.js';

/**
 * Test service that tracks lifecycle hook invocations for verification.
 */
class TestableApiService<T extends IEntity> extends GenericApiService<T> {
  public afterWriteCalls: Array<{
    context: IRequestContext;
    operation: WriteOperation;
    result: T | T[] | DeleteResult | null;
    filters?: Filters;
  }> = [];

  public beforeDeleteCalls: Array<{
    context: IRequestContext;
    filters: Filters;
  }> = [];

  public hookCallOrder: string[] = [];

  public beforeDeleteReasons: string[] = [];

  protected override async onAfterWrite(
    context: IRequestContext,
    operation: WriteOperation,
    result: T | T[] | DeleteResult | null,
    filters?: Filters,
  ): Promise<void> {
    this.hookCallOrder.push('onAfterWrite');
    this.afterWriteCalls.push({ context, operation, result, filters });
  }

  protected override async onBeforeDelete(
    context: IRequestContext,
    filters: Filters,
  ): Promise<string[]> {
    this.hookCallOrder.push('onBeforeDelete');
    this.beforeDeleteCalls.push({ context, filters });
    return this.beforeDeleteReasons;
  }

  public getScopeFiltersForTest(context: IRequestContext): Filters {
    return this.getScopeFilters(context);
  }

  public resetTracking(): void {
    this.afterWriteCalls = [];
    this.beforeDeleteCalls = [];
    this.hookCallOrder = [];
    this.beforeDeleteReasons = [];
  }
}

describe('GenericApiService lifecycle hooks', () => {
  let database: IDatabase;
  let service: TestableApiService<TestEntity>;

  beforeAll(async () => {
    const testSetup = await TestExpressApp.init();
    database = testSetup.database;

    service = new TestableApiService<TestEntity>(
      testSetup.database,
      'testEntity',
      'testEntities',
      testModelSpec
    );
  });

  afterAll(async () => {
    await TestExpressApp.cleanup();
  });

  beforeEach(async () => {
    await TestExpressApp.clearCollections();
    service.resetTracking();
  });

  describe('onAfterWrite', () => {
    describe('create', () => {
      it('should fire onAfterWrite once with operation "create" and the created entity', async () => {
        const entity: Partial<TestEntity> = { name: 'Test Entity', isActive: true };
        const context = getTestMetaOrgContext();

        const created = await service.create(context, entity);

        expect(service.afterWriteCalls).toHaveLength(1);
        expect(service.afterWriteCalls[0].operation).toBe('create');
        expect(service.afterWriteCalls[0].context).toBe(context);
        expect(service.afterWriteCalls[0].result).toEqual(created);
        expect((service.afterWriteCalls[0].result as TestEntity).name).toBe('Test Entity');
      });

      it('should receive undefined filters for a non-delete operation', async () => {
        const context = getTestMetaOrgContext();

        await service.create(context, { name: 'Created', isActive: true });

        expect(service.afterWriteCalls).toHaveLength(1);
        expect(service.afterWriteCalls[0].operation).toBe('create');
        expect(service.afterWriteCalls[0].filters).toBeUndefined();
      });

      it('should not fire onAfterWrite when create fails validation', async () => {
        const context = getTestMetaOrgContext();

        await expect(service.create(context, { name: '' })).rejects.toThrow();

        expect(service.afterWriteCalls).toHaveLength(0);
      });
    });

    describe('createMany', () => {
      it('should fire onAfterWrite once with operation "createMany" for the entire batch', async () => {
        const entities: Partial<TestEntity>[] = [
          { name: 'Entity 1', isActive: true },
          { name: 'Entity 2', isActive: false },
          { name: 'Entity 3', isActive: true },
        ];
        const context = getTestMetaOrgContext();

        const created = await service.createMany(context, entities);

        expect(service.afterWriteCalls).toHaveLength(1);
        expect(service.afterWriteCalls[0].operation).toBe('createMany');
        expect(service.afterWriteCalls[0].context).toBe(context);
        expect(service.afterWriteCalls[0].result).toEqual(created);
        expect(created).toHaveLength(3);
      });

      it('should fire onAfterWrite once even for large batches', async () => {
        const entities: Partial<TestEntity>[] = Array.from({ length: 10 }, (_, i) => ({
          name: `Entity ${i}`,
          isActive: true,
        }));
        const context = getTestMetaOrgContext();

        await service.createMany(context, entities);

        expect(service.afterWriteCalls).toHaveLength(1);
        expect(service.afterWriteCalls[0].operation).toBe('createMany');
        expect((service.afterWriteCalls[0].result as TestEntity[])).toHaveLength(10);
      });

      it('should fire onAfterWrite once with an empty array when createMany is called with no entities', async () => {
        const context = getTestMetaOrgContext();

        await service.createMany(context, []);

        expect(service.afterWriteCalls).toHaveLength(1);
        expect(service.afterWriteCalls[0].operation).toBe('createMany');
        expect(service.afterWriteCalls[0].result).toEqual([]);
      });
    });

    describe('fullUpdateById', () => {
      it('should fire onAfterWrite once with operation "fullUpdateById" and the updated entity', async () => {
        const original = await service.create(getTestMetaOrgContext(), { name: 'Original', isActive: true });
        service.resetTracking();
        const context = getTestMetaOrgContext();

        const updated = await service.fullUpdateById(context, original!._id, {
          name: 'Updated',
          description: 'Full update',
          isActive: false,
        } as TestEntity);

        expect(service.afterWriteCalls).toHaveLength(1);
        expect(service.afterWriteCalls[0].operation).toBe('fullUpdateById');
        expect(service.afterWriteCalls[0].context).toBe(context);
        expect(service.afterWriteCalls[0].result).toEqual(updated);
        expect((service.afterWriteCalls[0].result as TestEntity).name).toBe('Updated');
      });
    });

    describe('partialUpdateById', () => {
      it('should fire onAfterWrite once with operation "partialUpdateById" and the updated entity', async () => {
        const original = await service.create(getTestMetaOrgContext(), { name: 'Original', isActive: true });
        service.resetTracking();
        const context = getTestMetaOrgContext();

        const updated = await service.partialUpdateById(context, original!._id, { name: 'Partial Update' });

        expect(service.afterWriteCalls).toHaveLength(1);
        expect(service.afterWriteCalls[0].operation).toBe('partialUpdateById');
        expect(service.afterWriteCalls[0].context).toBe(context);
        expect(service.afterWriteCalls[0].result).toEqual(updated);
        expect((service.afterWriteCalls[0].result as TestEntity).name).toBe('Partial Update');
      });
    });

    describe('batchUpdate', () => {
      it('should fire onAfterWrite once with operation "batchUpdate" for the entire batch', async () => {
        const created = await service.createMany(getTestMetaOrgContext(), [
          { name: 'Entity 1', isActive: true },
          { name: 'Entity 2', isActive: false },
        ]);
        service.resetTracking();
        const context = getTestMetaOrgContext();

        const updated = await service.batchUpdate(context, [
          { _id: created[0]._id, name: 'Updated 1' },
          { _id: created[1]._id, name: 'Updated 2' },
        ]);

        expect(service.afterWriteCalls).toHaveLength(1);
        expect(service.afterWriteCalls[0].operation).toBe('batchUpdate');
        expect(service.afterWriteCalls[0].context).toBe(context);
        expect(service.afterWriteCalls[0].result).toEqual(updated);
        expect(updated).toHaveLength(2);
      });

      it('should fire onAfterWrite once with an empty array when batchUpdate is called with no entities', async () => {
        const context = getTestMetaOrgContext();

        await service.batchUpdate(context, []);

        expect(service.afterWriteCalls).toHaveLength(1);
        expect(service.afterWriteCalls[0].operation).toBe('batchUpdate');
        expect(service.afterWriteCalls[0].result).toEqual([]);
      });
    });

    describe('update', () => {
      it('should fire onAfterWrite once with operation "update" for all matching entities', async () => {
        await service.createMany(getTestMetaOrgContext(), [
          { name: 'Entity 1', isActive: true, count: 5 },
          { name: 'Entity 2', isActive: true, count: 10 },
          { name: 'Entity 3', isActive: false, count: 15 },
        ]);
        service.resetTracking();
        const context = getTestMetaOrgContext();

        const updated = await service.update(
          context,
          { filters: { isActive: { eq: true } } },
          { description: 'Bulk updated' },
        );

        expect(service.afterWriteCalls).toHaveLength(1);
        expect(service.afterWriteCalls[0].operation).toBe('update');
        expect(service.afterWriteCalls[0].context).toBe(context);
        expect(service.afterWriteCalls[0].result).toEqual(updated);
        expect(updated).toHaveLength(2);
      });
    });

    describe('deleteById', () => {
      it('should fire onAfterWrite once with operation "deleteById" and the DeleteResult', async () => {
        const created = await service.create(getTestMetaOrgContext(), { name: 'To Delete', isActive: true });
        service.resetTracking();
        const context = getTestMetaOrgContext();

        const deleteResult = await service.deleteById(context, created!._id);

        expect(service.afterWriteCalls).toHaveLength(1);
        expect(service.afterWriteCalls[0].operation).toBe('deleteById');
        expect(service.afterWriteCalls[0].context).toBe(context);
        expect(service.afterWriteCalls[0].result).toEqual(deleteResult);
        expect((service.afterWriteCalls[0].result as DeleteResult).count).toBe(1);
      });

      it('should receive the same filters that were passed to onBeforeDelete', async () => {
        const created = await service.create(getTestMetaOrgContext(), { name: 'To Delete', isActive: true });
        service.resetTracking();
        const context = getTestMetaOrgContext();

        await service.deleteById(context, created!._id);

        expect(service.afterWriteCalls).toHaveLength(1);
        expect(service.afterWriteCalls[0].filters).toBe(service.beforeDeleteCalls[0].filters);
        expect(service.afterWriteCalls[0].filters).toEqual({
          _id: { eq: created!._id },
          ...service.getScopeFiltersForTest(context),
        });
      });
    });

    describe('deleteMany', () => {
      it('should fire onAfterWrite once with operation "deleteMany" for the entire operation', async () => {
        await service.createMany(getTestMetaOrgContext(), [
          { name: 'Entity 1', isActive: true },
          { name: 'Entity 2', isActive: true },
          { name: 'Entity 3', isActive: false },
        ]);
        service.resetTracking();
        const context = getTestMetaOrgContext();

        const deleteResult = await service.deleteMany(context, { filters: { isActive: { eq: true } } });

        expect(service.afterWriteCalls).toHaveLength(1);
        expect(service.afterWriteCalls[0].operation).toBe('deleteMany');
        expect(service.afterWriteCalls[0].context).toBe(context);
        expect(service.afterWriteCalls[0].result).toEqual(deleteResult);
        expect((service.afterWriteCalls[0].result as DeleteResult).count).toBe(2);
      });

      it('should receive the same filters that were passed to onBeforeDelete', async () => {
        await service.createMany(getTestMetaOrgContext(), [
          { name: 'Entity 1', isActive: true },
          { name: 'Entity 2', isActive: true },
        ]);
        service.resetTracking();
        const context = getTestMetaOrgContext();

        await service.deleteMany(context, { filters: { isActive: { eq: true } } });

        expect(service.afterWriteCalls).toHaveLength(1);
        expect(service.afterWriteCalls[0].filters).toBeDefined();
        expect(service.afterWriteCalls[0].filters).toBe(service.beforeDeleteCalls[0].filters);
        expect(service.afterWriteCalls[0].filters).toEqual({
          isActive: { eq: true },
          ...service.getScopeFiltersForTest(context),
        });
      });

      it('should fire onAfterWrite once even when no entities match', async () => {
        const context = getTestMetaOrgContext();

        const deleteResult = await service.deleteMany(context, { filters: { name: { eq: 'nonexistent' } } });

        expect(service.afterWriteCalls).toHaveLength(1);
        expect(service.afterWriteCalls[0].operation).toBe('deleteMany');
        expect((service.afterWriteCalls[0].result as DeleteResult).count).toBe(0);
      });
    });
  });

  describe('onBeforeDelete', () => {
    describe('deleteById', () => {
      it('should fire onBeforeDelete before the database delete with filters containing _id and the context scope filters', async () => {
        const created = await service.create(getTestMetaOrgContext(), { name: 'To Delete', isActive: true });
        service.resetTracking();
        const context = getTestMetaOrgContext();

        await service.deleteById(context, created!._id);

        expect(service.beforeDeleteCalls).toHaveLength(1);
        expect(service.beforeDeleteCalls[0].context).toBe(context);
        expect(service.beforeDeleteCalls[0].filters).toEqual({
          _id: { eq: created!._id },
          ...service.getScopeFiltersForTest(context),
        });
      });

      it('should pass onBeforeDelete filters containing both _id and the same values getScopeFilters returns', async () => {
        const created = await service.create(getTestMetaOrgContext(), { name: 'To Delete', isActive: true });
        service.resetTracking();
        const context = getTestMetaOrgContext();
        const scopeFilters = service.getScopeFiltersForTest(context);

        await service.deleteById(context, created!._id);

        const filters = service.beforeDeleteCalls[0].filters;
        expect(filters._id).toEqual({ eq: created!._id });
        expect(filters).toMatchObject(scopeFilters);
        expect(filters).toEqual({ _id: { eq: created!._id }, ...scopeFilters });
      });

      it('should allow the delete when onBeforeDelete returns an empty array', async () => {
        const created = await service.create(getTestMetaOrgContext(), { name: 'To Delete', isActive: true });
        service.resetTracking();
        const context = getTestMetaOrgContext();

        const deleteResult = await service.deleteById(context, created!._id);

        expect(deleteResult.count).toBe(1);
        expect(service.afterWriteCalls).toHaveLength(1);
      });

      it('should throw ConflictError with the returned reasons and skip the delete when onBeforeDelete returns reasons', async () => {
        const created = await service.create(getTestMetaOrgContext(), { name: 'Kept', isActive: true });
        service.resetTracking();
        service.beforeDeleteReasons = ['Reason one', 'Reason two'];
        const context = getTestMetaOrgContext();

        try {
          await service.deleteById(context, created!._id);
          expect.fail('Should have thrown ConflictError');
        } catch (error) {
          expect(error).toBeInstanceOf(ConflictError);
          if (!(error instanceof ConflictError)) {
            throw error;
          }
          expect(error.statusCode).toBe(409);
          expect(error.message).toBe('Delete was blocked');
          expect(error.reasons).toEqual(['Reason one', 'Reason two']);
        }

        const stillExists = await service.getById(context, created!._id);
        expect(stillExists).toBeDefined();
        expect(stillExists.name).toBe('Kept');
        expect(service.afterWriteCalls).toHaveLength(0);
      });
    });

    describe('deleteMany', () => {
      it('should fire onBeforeDelete before the database delete with the prepared query filters', async () => {
        await service.createMany(getTestMetaOrgContext(), [
          { name: 'Entity 1', isActive: true },
          { name: 'Entity 2', isActive: true },
        ]);
        service.resetTracking();
        const context = getTestMetaOrgContext();

        await service.deleteMany(context, { filters: { isActive: { eq: true } } });

        expect(service.beforeDeleteCalls).toHaveLength(1);
        expect(service.beforeDeleteCalls[0].context).toBe(context);
        expect(service.beforeDeleteCalls[0].filters).toBeDefined();
        expect(service.beforeDeleteCalls[0].filters.isActive).toEqual({ eq: true });
        expect(service.beforeDeleteCalls[0].filters).toEqual({
          isActive: { eq: true },
          ...service.getScopeFiltersForTest(context),
        });
      });

      it('should pass the prepared filters including scope filters and never undefined', async () => {
        await service.createMany(getTestMetaOrgContext(), [
          { name: 'Entity 1', isActive: true },
          { name: 'Entity 2', isActive: true },
        ]);
        service.resetTracking();
        const context = getTestMetaOrgContext();
        const scopeFilters = service.getScopeFiltersForTest(context);

        await service.deleteMany(context, { filters: { isActive: { eq: true } } });

        const filters = service.beforeDeleteCalls[0].filters;
        expect(filters).toBeDefined();
        expect(filters).not.toBeUndefined();
        expect(filters.isActive).toEqual({ eq: true });
        expect(filters).toMatchObject(scopeFilters);
        expect(filters).toEqual({ isActive: { eq: true }, ...scopeFilters });
      });

      it('should throw ConflictError with the returned reasons and skip the delete when onBeforeDelete returns reasons', async () => {
        await service.createMany(getTestMetaOrgContext(), [
          { name: 'Kept 1', isActive: true },
          { name: 'Kept 2', isActive: true },
        ]);
        service.resetTracking();
        service.beforeDeleteReasons = ['alpha', 'beta'];
        const context = getTestMetaOrgContext();

        try {
          await service.deleteMany(context, { filters: { isActive: { eq: true } } });
          expect.fail('Should have thrown ConflictError');
        } catch (error) {
          expect(error).toBeInstanceOf(ConflictError);
          if (!(error instanceof ConflictError)) {
            throw error;
          }
          expect(error.statusCode).toBe(409);
          expect(error.message).toBe('Delete was blocked');
          expect(error.reasons).toEqual(['alpha', 'beta']);
        }

        const remaining = await service.getAll(context);
        expect(remaining).toHaveLength(2);
        expect(service.afterWriteCalls).toHaveLength(0);
      });
    });

    describe('non-delete methods', () => {
      it('should not fire onBeforeDelete during create', async () => {
        await service.create(getTestMetaOrgContext(), { name: 'Created', isActive: true });

        expect(service.beforeDeleteCalls).toHaveLength(0);
      });
    });

    describe('order of hook invocations', () => {
      it('should call onBeforeDelete before onAfterWrite in deleteById', async () => {
        const created = await service.create(getTestMetaOrgContext(), { name: 'Test', isActive: true });
        service.resetTracking();

        await service.deleteById(getTestMetaOrgContext(), created!._id);

        expect(service.hookCallOrder).toEqual(['onBeforeDelete', 'onAfterWrite']);
      });

      it('should call onBeforeDelete before onAfterWrite in deleteMany', async () => {
        await service.create(getTestMetaOrgContext(), { name: 'Test', isActive: true });
        service.resetTracking();

        await service.deleteMany(getTestMetaOrgContext(), { filters: { isActive: { eq: true } } });

        expect(service.hookCallOrder).toEqual(['onBeforeDelete', 'onAfterWrite']);
      });
    });
  });

  describe('default no-op behavior', () => {
    it('should succeed on create without a subclass override of onAfterWrite', async () => {
      const defaultService = new GenericApiService<TestEntity>(
        database,
        'testEntity',
        'testEntities',
        testModelSpec,
      );

      const created = await defaultService.create(getTestMetaOrgContext(), { name: 'Test', isActive: true });

      expect(created).toBeDefined();
      expect(created!.name).toBe('Test');
    });

    it('should allow the delete when the default onBeforeDelete returns an empty array', async () => {
      const defaultService = new GenericApiService<TestEntity>(
        database,
        'testEntity',
        'testEntities',
        testModelSpec,
      );
      const created = await defaultService.create(getTestMetaOrgContext(), { name: 'Test', isActive: true });

      const deleteResult = await defaultService.deleteById(getTestMetaOrgContext(), created!._id);

      expect(deleteResult.count).toBe(1);
    });
  });
});
