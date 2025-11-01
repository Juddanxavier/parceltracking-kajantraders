/** @format */

import { user, session, account, verification } from './db/schema/user.js';

// Export the schema for Better Auth
export const authSchema = {
  user,
  session,
  account,
  verification,
};
