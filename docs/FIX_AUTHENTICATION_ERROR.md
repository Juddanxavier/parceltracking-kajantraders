# Fix: Authentication "Failed to Fetch" Error

## Root Cause Analysis

The "Failed to fetch" error during sign-in is caused by **two critical issues**:

### Issue 1: API Server Not Running ❌
The API server on port 8000 is not running, so authentication requests cannot reach the backend.

### Issue 2: Wrong Environment Variable in Auth Client ❌
The admin auth client was using `BASE_ADMIN_URL` instead of `NEXT_PUBLIC_API_URL`.

## Fixes Applied ✅

### 1. Fixed Auth Client Configuration
**File:** `apps/admin/lib/auth.ts`

**Before:**
```typescript
export const auth = createAuthClient({
  baseURL: process.env.BASE_ADMIN_URL || 'http://localhost:8000',
});
```

**After:**
```typescript
export const auth = createAuthClient({
  baseURL: process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000',
});
```

### 2. Environment Variables Configured ✅
All required environment variables are now set in:
- `apps/admin/.env.local` - Contains `NEXT_PUBLIC_API_URL=http://localhost:8000`
- `apps/api/.env` - Contains all API server configuration

## Solution: Start the API Server

The API server **must be running** for authentication to work.

### Step 1: Start API Server

Open a terminal and run:

```bash
cd apps/api
bun run dev
```

**Expected Output:**
```
[DB] New database client connected
API server running on localhost:8000
Socket.IO server running on port 8001
```

### Step 2: Verify API is Running

Open your browser to: http://localhost:8000

You should see:
```json
{"status":"ok","message":"Lead Management API"}
```

### Step 3: Test Authentication Endpoint

Open: http://localhost:8000/auth

You should see the Better Auth API documentation or a response (not a connection error).

### Step 4: Start Admin Dashboard

In a **separate terminal**:

```bash
cd apps/admin
npm run dev
```

**Expected Output:**
```
▲ Next.js 14.x.x
- Local:        http://localhost:3000

✓ Ready in 2.5s
```

### Step 5: Test Sign In

1. Open http://localhost:3000
2. Navigate to the sign-in page
3. Try to sign in
4. Authentication should now work ✅

## Verification Checklist

Before attempting to sign in, verify:

- [ ] API server is running on port 8000
- [ ] You can access http://localhost:8000 and see `{"status":"ok"}`
- [ ] Admin dashboard is running on port 3000
- [ ] Browser console shows no CORS errors
- [ ] Network tab shows requests going to http://localhost:8000/auth

## Common Issues

### Issue: "Failed to fetch" persists

**Check:**
1. Is the API server actually running? Check the terminal.
2. Can you access http://localhost:8000 directly?
3. Check browser console for the actual error message
4. Check API server logs for any errors

### Issue: CORS Error

**Error:** `Access-Control-Allow-Origin` error

**Solution:**
Verify `ALLOWED_ORIGINS` in `apps/api/.env`:
```
ALLOWED_ORIGINS=http://localhost:3000,http://localhost:3001
```

### Issue: Database Connection Error

**Error:** API server fails to start with database error

**Solution:**
1. Verify `DATABASE_URL` in `apps/api/.env`
2. Check database is accessible
3. Run: `cd apps/api && bun run db:health`

### Issue: Port Already in Use

**Error:** `EADDRINUSE: address already in use :::8000`

**Solution:**
```bash
# Windows - Find and kill the process
netstat -ano | findstr :8000
taskkill /PID <PID> /F

# Then restart the API server
cd apps/api
bun run dev
```

## Architecture Overview

```
┌─────────────────────┐
│  Admin Dashboard    │
│  (localhost:3000)   │
│                     │
│  Better Auth Client │
│  baseURL: :8000     │
└──────────┬──────────┘
           │
           │ HTTP Requests
           │ /auth/sign-in
           ▼
┌─────────────────────┐
│   API Server        │
│  (localhost:8000)   │
│                     │
│  Better Auth Server │
│  basePath: /auth    │
│                     │
│  Database Adapter   │
└──────────┬──────────┘
           │
           │ SQL Queries
           ▼
┌─────────────────────┐
│   PostgreSQL DB     │
│   (Neon)            │
└─────────────────────┘
```

## Testing Authentication

Once both servers are running:

### Test 1: API Health
```bash
curl http://localhost:8000
# Expected: {"status":"ok","message":"Lead Management API"}
```

### Test 2: Auth Endpoint
```bash
curl http://localhost:8000/auth
# Expected: Better Auth response (not connection error)
```

### Test 3: Sign In (from browser)
1. Open http://localhost:3000/sign-in
2. Enter credentials
3. Check Network tab - should see POST to http://localhost:8000/auth/sign-in
4. Should receive 200 OK response

## Summary

**What was wrong:**
1. ❌ API server not running
2. ❌ Wrong environment variable in auth client

**What was fixed:**
1. ✅ Updated auth client to use `NEXT_PUBLIC_API_URL`
2. ✅ Configured all environment variables
3. ✅ Created comprehensive documentation

**What you need to do:**
1. ⚠️ Start the API server: `cd apps/api && bun run dev`
2. ⚠️ Start the admin dashboard: `cd apps/admin && npm run dev`
3. ✅ Test authentication

---

**Status:** Configuration fixed ✅  
**Action Required:** Start the servers 🚀
