# Troubleshooting: "Failed to Fetch" Error

## Issue
The admin dashboard shows "Failed to fetch" errors when trying to load data from the API.

## Root Cause
The API server is not running, or the frontend cannot connect to it due to:
1. Missing environment variables
2. API server not started
3. CORS configuration issues
4. Port conflicts

## Solution

### Step 1: Verify Environment Variables

I've fixed the missing environment variables in:
- ✅ `apps/api/.env` - Added PORT, HOST, SOCKET_PORT, ALLOWED_ORIGINS
- ✅ `.env` (root) - Added missing server configuration
- ✅ `apps/admin/.env.local` - Created with API URL configuration

### Step 2: Start the API Server

You need to start the API server. Run one of these commands:

**Option A: From the root directory (recommended)**
```bash
npm run dev
```

**Option B: From the API directory**
```bash
cd apps/api
npm run dev
```

**Option C: Using pnpm (if that's your package manager)**
```bash
pnpm run dev
```

The API server should start on:
- HTTP API: `http://localhost:8000`
- Socket.IO: `http://localhost:8001`

### Step 3: Start the Admin Dashboard

In a separate terminal, start the admin app:

**From the root directory:**
```bash
cd apps/admin
npm run dev
```

The admin dashboard should start on:
- Admin UI: `http://localhost:3000`

### Step 4: Verify Connection

Once both servers are running, you should see:

**API Server Console:**
```
[DB] New database client connected
API server running on localhost:8000
Socket.IO server running on port 8001
```

**Admin Dashboard Console:**
```
✓ Ready in Xms
○ Local: http://localhost:3000
```

### Step 5: Test the Connection

1. Open your browser to `http://localhost:3000`
2. Navigate to the Leads or Shipments page
3. Click the "Test API" button
4. You should see a success message

## Common Issues and Solutions

### Issue: Port Already in Use

**Error:** `EADDRINUSE: address already in use :::8000`

**Solution:**
```bash
# Windows
netstat -ano | findstr :8000
taskkill /PID <PID> /F

# Or change the port in apps/api/.env
PORT=8080
```

### Issue: Database Connection Failed

**Error:** `Database connection failed`

**Solution:**
1. Verify DATABASE_URL in `apps/api/.env`
2. Check if the database is accessible
3. Verify SSL mode is correct for your database

### Issue: CORS Errors

**Error:** `Access to fetch at 'http://localhost:8000' from origin 'http://localhost:3000' has been blocked by CORS`

**Solution:**
Verify ALLOWED_ORIGINS in `apps/api/.env` includes your frontend URL:
```
ALLOWED_ORIGINS=http://localhost:3000,http://localhost:3001
```

### Issue: Authentication Errors

**Error:** `Authentication required` or `401 Unauthorized`

**Solution:**
1. Verify BETTER_AUTH_SECRET matches in both `.env` files
2. Clear browser cookies and try again
3. Sign in again through the login page

## Environment Variables Checklist

### API Server (`apps/api/.env`)
- ✅ DATABASE_URL
- ✅ PORT=8000
- ✅ HOST=localhost
- ✅ SOCKET_PORT=8001
- ✅ ALLOWED_ORIGINS
- ✅ BETTER_AUTH_SECRET
- ✅ BETTER_AUTH_URL
- ✅ NODE_ENV
- ✅ CLEANUP_INTERVAL_HOURS

### Admin Dashboard (`apps/admin/.env.local`)
- ✅ NEXT_PUBLIC_API_URL=http://localhost:8000
- ✅ NEXT_PUBLIC_SOCKET_URL=http://localhost:8001
- ✅ BETTER_AUTH_SECRET
- ✅ BETTER_AUTH_URL
- ✅ NODE_ENV

## Quick Start Commands

**Terminal 1 - Start API Server:**
```bash
cd apps/api
npm run dev
```

**Terminal 2 - Start Admin Dashboard:**
```bash
cd apps/admin
npm run dev
```

**Terminal 3 - Start Backend (if separate):**
```bash
cd apps/backend
npm run dev
```

## Verification Steps

1. ✅ API server running on port 8000
2. ✅ Socket.IO server running on port 8001
3. ✅ Admin dashboard running on port 3000
4. ✅ Database connection successful
5. ✅ CORS configured correctly
6. ✅ Authentication working

## Still Having Issues?

If you're still experiencing "Failed to fetch" errors:

1. **Check the browser console** (F12) for detailed error messages
2. **Check the API server logs** for any errors
3. **Verify network connectivity** - can you access `http://localhost:8000` directly?
4. **Check firewall settings** - ensure localhost connections are allowed
5. **Try a different browser** - rule out browser-specific issues

## Production Deployment Notes

For production deployment:
1. Use HTTPS URLs for all services
2. Set NODE_ENV=production
3. Use secure, randomly generated secrets
4. Configure proper CORS origins (no wildcards)
5. Use environment-specific configuration
6. Enable SSL for database connections

---

**Status:** Configuration files updated ✅
**Next Step:** Start the API server and admin dashboard
