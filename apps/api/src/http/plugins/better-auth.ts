/** @format */

import Elysia from 'elysia';
import { auth } from '../../auth';

export const betterAuthPlugins = new Elysia({ name: 'better-auth' })
  .mount(auth.handler)
  .derive(async ({ request: { headers } }) => {
    const session = await auth.api.getSession({ headers });
    return {
      session,
      user: session?.user || null,
    };
  })
  .macro({
    requireAuth: {
      async resolve({ session, set }) {
        if (!session) {
          set.status = 401;
          return { success: false, error: 'Unauthorized', status: 401 };
        }
        return session;
      },
    },
    requireAdmin: {
      async resolve({ session, set }) {
        if (!session) {
          set.status = 401;
          return { success: false, error: 'Unauthorized', status: 401 };
        }
        if (session.user.role !== 'admin') {
          set.status = 403;
          return {
            success: false,
            error: 'Admin access required',
            status: 403,
          };
        }
        return session;
      },
    },
  });

// Cached schema for OpenAPI generation
let _schema: ReturnType<typeof auth.api.generateOpenAPISchema> | null = null;
const getSchema = async () => {
  if (!_schema) {
    _schema = auth.api.generateOpenAPISchema();
  }
  return _schema;
};

export const OpenAPI = {
  getPaths: async (prefix = '/auth') => {
    const { paths } = await getSchema();
    const reference: typeof paths = Object.create(null);

    for (const path of Object.keys(paths)) {
      const key = prefix + path;
      reference[key] = paths[path];

      for (const method of Object.keys(paths[path])) {
        const operation = (reference[key] as any)[method];
        operation.tags = ['Authentication'];
      }
    }

    return reference;
  },

  getComponents: async () => {
    const { components } = await getSchema();
    return components;
  },
} as const;
