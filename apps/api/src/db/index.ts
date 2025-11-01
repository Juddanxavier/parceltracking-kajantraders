/** @format */

// Core exports
export * from './client';
export * from './utils';

// Schema exports
export * as schema from './schema/index';
export * from './schema/index';

// Type exports for convenience
export type {
  User,
  NewUser,
  UpdateUser,
  Session,
  Account,
  Verification,
} from './schema/user';
