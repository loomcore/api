/**
 * Describes the type of write operation that triggered the onAfterWrite hook.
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
