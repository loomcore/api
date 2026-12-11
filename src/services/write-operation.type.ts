/**
 * Describes the type of write operation that triggered the onAfterWrite hook.
 * Used to inform downstream side effects (e.g., regeneration, invalidation)
 * about the nature of the change.
 */
export type WriteOperation =
  | 'create'
  | 'createMany'
  | 'fullUpdateById'
  | 'partialUpdateById'
  | 'batchUpdate'
  | 'update'
  | 'deleteById'
  | 'deleteMany';
