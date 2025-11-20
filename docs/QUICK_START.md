# Quick Start Guide

## Prerequisites
- Node.js installed
- Database accessible (PostgreSQL)
- Environment variables configured ✅ (already done)

## Start the Application

### Option 1: Using Separate Terminals (Recommended)

**Terminal 1 - API Server:**
```bash
cd apps/api
npm run dev
```
Wait for: `API server running on localhost:8000`

**Terminal 2 - Admin Dashboard:**
```bash
cd apps/admin
npm run dev
```
Wait for: `✓ Ready in Xms`

**Terminal 3 - Backend (if needed):**
```bash
cd apps/backend
npm run dev
```

### Option 2: Using Turbo (if configured)

From the root directory:
```bash
npm run dev
```

This should start all services simultaneously.

## Verify Everything is Working

1. **Check API Server:**
   - Open: http://localhost:8000
   - Should see: `{"status":"ok","message":"Lead Management API"}`

2. **Check Health Endpoint:**
   - Open: http://localhost:8000/health
   - Should see: `{"status":"ok",...}`

3. **Check Admin Dashboard:**
   - Open: http://localhost:3000
   - Should see: Login page or dashboard

4. **Test API Connection:**
   - In the admin dashboard, go to Leads or Shipments
   - Click "Test API" button
   - Should see: Success message

## Expected Console Output

### API Server (Terminal 1)
```
[DB] New database client connected
API server running on localhost:8000
Socket.IO server running on port 8001
Scheduled lifecycle processing completed
```

### Admin Dashboard (Terminal 2)
```
  ▲ Next.js 14.x.x
  - Local:        http://localhost:3000
  - Network:      http://192.168.x.x:3000

 ✓ Ready in 2.5s
```

## Troubleshooting

### "Failed to fetch" Error
- ✅ Environment variables are configured
- ⚠️ Make sure API server is running on port 8000
- ⚠️ Check browser console for detailed errors
- See: `TROUBLESHOOTING_FAILED_TO_FETCH.md`

### Port Already in Use
```bash
# Windows - Find and kill process
netstat -ano | findstr :8000
taskkill /PID <PID> /F

# Or change port in apps/api/.env
PORT=8080
```

### Database Connection Error
- Verify DATABASE_URL in `apps/api/.env`
- Check database is accessible
- Verify SSL mode is correct

## What's Been Fixed

All critical bugs have been resolved:
1. ✅ Type mismatches in leads client
2. ✅ Missing test endpoints
3. ✅ Array mutation bugs
4. ✅ TypeScript compilation errors
5. ✅ Missing environment variables

See `CRITICAL_BUGS_FIXED.md` for details.

## Next Steps

Once the servers are running:
1. Sign in to the admin dashboard
2. Test lead management functionality
3. Test shipment tracking functionality
4. Verify notifications are working
5. Check that all CRUD operations work

## Production Deployment

For production:
1. Set `NODE_ENV=production` in all .env files
2. Use HTTPS URLs for all services
3. Generate new secure secrets
4. Configure proper CORS origins
5. Enable database SSL
6. Set up monitoring and logging

See production deployment documentation for details.

---

**All configuration is complete!** 🎉

Just start the servers and you're ready to go!
