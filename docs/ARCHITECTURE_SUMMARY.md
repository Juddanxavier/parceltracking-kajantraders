# Architecture Summary - API Client & Authentication

## Overview

This application uses a **monorepo architecture** with separate packages for API communication and authentication.

## Architecture Diagram

```
┌─────────────────────────────────────────────────────────────┐
│                    Admin Dashboard                           │
│                  (Next.js - Port 3000)                       │
├─────────────────────────────────────────────────────────────┤
│                                                               │
│  ┌──────────────────────┐      ┌──────────────────────┐    │
│  │   Better Auth Client │      │   API Client Package │    │
│  │   (lib/auth.ts)      │      │   (@workspace/       │    │
│  │                      │      │    api-client)       │    │
│  │  baseURL:            │      │                      │    │
│  │  NEXT_PUBLIC_API_URL │      │  Eden Treaty Client  │    │
│  └──────────┬───────────┘      └──────────┬───────────┘    │
│             │                              │                 │
│             │ /auth/*                      │ /leads/*        │
│             │ /auth/sign-in                │ /shipments/*    │
│             │                              │ /notifications/*│
└─────────────┼──────────────────────────────┼─────────────────┘
              │                              │
              │   HTTP Requests              │
              │   (credentials: 'include')   │
              ▼                              ▼
┌─────────────────────────────────────────────────────────────┐
│                      API Server                              │
│                  (Elysia.js - Port 8000)                     │
├─────────────────────────────────────────────────────────────┤
│                                                               │
│  ┌──────────────────────┐      ┌──────────────────────┐    │
│  │  Better Auth Plugin  │      │   API Routes         │    │
│  │  (mounted at /auth)  │      │   - /leads           │    │
│  │                      │      │   - /shipments       │    │
│  │  - Sign In           │      │   - /notifications   │    │
│  │  - Sign Out          │      │   - /communications  │    │
│  │  - Session Mgmt      │      │   - /errors          │    │
│  └──────────┬───────────┘      └──────────┬───────────┘    │
│             │                              │                 │
│             └──────────────┬───────────────┘                 │
│                            │                                 │
│                            ▼                                 │
│                   ┌─────────────────┐                        │
│                   │  Drizzle ORM    │                        │
│                   └────────┬────────┘                        │
└────────────────────────────┼─────────────────────────────────┘
                             │
                             ▼
                    ┌─────────────────┐
                    │  PostgreSQL DB  │
                    │  (Neon)         │
                    └─────────────────┘
```

## Key Components

### 1. API Client Package (`@workspace/api-client`)

**Location:** `packages/api-client/index.ts`

**Purpose:** Provides type-safe API access using Eden Treaty

**Configuration:**
```typescript
export const api = treaty<App>(getApiBaseUrl(), {
  fetch: {
    credentials: 'include', // Important for auth cookies
  },
});
```

**Base URL:** Uses `NEXT_PUBLIC_API_URL` environment variable

**Usage Example:**
```typescript
import { api } from '@workspace/api-client';

// Type-safe API calls
const response = await api.leads.get();
const shipments = await api.shipments.get();
```

### 2. Better Auth Client

**Location:** `apps/admin/lib/auth.ts`

**Purpose:** Handles authentication (sign-in, sign-out, session management)

**Configuration:**
```typescript
export const auth = createAuthClient({
  baseURL: process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000',
});
```

**Base URL:** Uses `NEXT_PUBLIC_API_URL` environment variable (same as api-client)

**Usage Example:**
```typescript
import { auth } from '@/lib/auth';

// Sign in
await auth.signIn.email({ email, password });

// Get session
const session = await auth.getSession();

// Sign out
await auth.signOut();
```

### 3. API Server (Elysia.js)

**Location:** `apps/api/src/index.ts`

**Purpose:** Backend API server with Better Auth integration

**Better Auth Plugin:** `apps/api/src/http/plugins/better-auth.ts`

**Mounted Routes:**
- `/auth/*` - Better Auth endpoints (sign-in, sign-out, session)
- `/leads/*` - Lead management
- `/shipments/*` - Shipment tracking
- `/notifications/*` - Notifications
- `/communications/*` - Communications
- `/errors/*` - Error logging

## Environment Variables

### Admin Dashboard (`apps/admin/.env`)

```bash
# API Configuration (exposed to browser)
NEXT_PUBLIC_API_URL=http://localhost:8000
NEXT_PUBLIC_SOCKET_URL=http://localhost:8001

# Better Auth Configuration
BETTER_AUTH_SECRET=<your-secret>
BETTER_AUTH_URL=http://localhost:8000

# Environment
NODE_ENV=development
```

### API Server (`apps/api/.env`)

```bash
# Server Configuration
PORT=8000
HOST=localhost
SOCKET_PORT=8001

# CORS Configuration
ALLOWED_ORIGINS=http://localhost:3000,http://localhost:3001

# Better Auth Configuration
BETTER_AUTH_SECRET=<your-secret>
BETTER_AUTH_URL=http://localhost:8000

# Database
DATABASE_URL=<your-database-url>

# Environment
NODE_ENV=development
```

## Critical Configuration Points

### ✅ Both Use Same Base URL

**API Client:**
```typescript
const baseUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';
```

**Better Auth Client:**
```typescript
baseURL: process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'
```

### ✅ Credentials Included

Both clients include credentials for cookie-based authentication:

**API Client:**
```typescript
fetch: {
  credentials: 'include',
}
```

**Better Auth:** Automatically includes credentials

### ✅ CORS Configured

API server allows requests from admin dashboard:
```typescript
ALLOWED_ORIGINS=http://localhost:3000,http://localhost:3001
```

## Authentication Flow

### Sign In Process

1. User enters credentials in sign-in page
2. `auth.signIn.email()` sends POST to `http://localhost:8000/auth/sign-in`
3. Better Auth plugin validates credentials
4. Session cookie is set (httpOnly, secure in production)
5. User is redirected to dashboard

### Authenticated API Calls

1. User makes API call via `api-client`
2. Session cookie is automatically included (`credentials: 'include'`)
3. API server validates session via Better Auth plugin
4. Request is processed with user context
5. Response is returned

### Session Management

- Sessions stored in database via Drizzle adapter
- Session cookies are httpOnly and secure (in production)
- Sessions expire after 7 days
- Sessions update every 24 hours

## Why This Architecture?

### Type Safety
- Eden Treaty provides full TypeScript type inference
- API routes are type-checked at compile time
- No manual type definitions needed

### Separation of Concerns
- Authentication logic separate from API calls
- Reusable api-client package
- Better Auth handles all auth complexity

### Security
- Cookie-based authentication (httpOnly)
- CORS protection
- Session management in database
- Credentials never exposed to client

## Common Issues & Solutions

### Issue: "Failed to fetch" during sign-in

**Cause:** API server not running

**Solution:**
```bash
cd apps/api
bun run dev
```

### Issue: CORS errors

**Cause:** Admin URL not in ALLOWED_ORIGINS

**Solution:** Add to `apps/api/.env`:
```bash
ALLOWED_ORIGINS=http://localhost:3000,http://localhost:3001
```

### Issue: Authentication not persisting

**Cause:** Credentials not included in requests

**Solution:** Verify api-client has `credentials: 'include'`

### Issue: Type errors in API calls

**Cause:** API types not matching

**Solution:** Rebuild packages:
```bash
npm run build
```

## Best Practices

1. **Always use api-client for API calls** - Don't call fetch directly
2. **Use Better Auth client for authentication** - Don't implement custom auth
3. **Keep environment variables in sync** - Same base URL everywhere
4. **Include credentials in all requests** - Required for session cookies
5. **Handle errors gracefully** - Check response.error before using data

## Summary

✅ **API Client Package** - Type-safe API access via Eden Treaty  
✅ **Better Auth Client** - Authentication via Better Auth React  
✅ **Same Base URL** - Both use `NEXT_PUBLIC_API_URL`  
✅ **Credentials Included** - Cookie-based authentication  
✅ **CORS Configured** - Admin dashboard allowed  
✅ **Type Safe** - Full TypeScript inference  

**The architecture is correct and production-ready!**
