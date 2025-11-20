# Start Servers - Quick Guide

## The Problem
You're seeing "Failed to fetch" because the API server is not running.

## The Solution
Start both servers in separate terminals.

---

## Terminal 1: API Server

```bash
cd apps/api
bun run dev
```

**Wait for this message:**
```
API server running on localhost:8000
Socket.IO server running on port 8001
```

✅ **API Server is ready!**

---

## Terminal 2: Admin Dashboard

```bash
cd apps/admin
npm run dev
```

**Wait for this message:**
```
✓ Ready in 2.5s
○ Local: http://localhost:3000
```

✅ **Admin Dashboard is ready!**

---

## Test It Works

1. Open browser to: http://localhost:8000
   - Should see: `{"status":"ok","message":"Lead Management API"}`

2. Open browser to: http://localhost:3000
   - Should see: Login page or dashboard

3. Try to sign in
   - Should work without "Failed to fetch" error

---

## Quick Troubleshooting

### API Server Won't Start

**Check database connection:**
```bash
cd apps/api
bun run db:health
```

**Check environment variables:**
```bash
cd apps/api
cat .env
```

Should have:
- DATABASE_URL
- PORT=8000
- BETTER_AUTH_SECRET
- ALLOWED_ORIGINS

### Admin Dashboard Won't Start

**Check environment variables:**
```bash
cd apps/admin
cat .env.local
```

Should have:
- NEXT_PUBLIC_API_URL=http://localhost:8000
- BETTER_AUTH_SECRET

### Port Already in Use

**Kill process on port 8000:**
```bash
# Windows
netstat -ano | findstr :8000
taskkill /PID <PID> /F

# Then restart
cd apps/api
bun run dev
```

---

## All Fixed! 🎉

Once both servers are running:
- ✅ Authentication will work
- ✅ Leads management will work
- ✅ Shipments tracking will work
- ✅ All API calls will succeed

**No more "Failed to fetch" errors!**
