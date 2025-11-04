# Production Deployment Guide

## Environment Setup

### API Server (.env)
```bash
# Database Configuration
DATABASE_URL=postgresql://username:password@host:port/database

# Server Configuration
PORT=8000
HOST=0.0.0.0
SOCKET_PORT=8001

# CORS Configuration
ALLOWED_ORIGINS=https://yourdomain.com,https://admin.yourdomain.com

# Better Auth Configuration
BETTER_AUTH_SECRET=your-secure-secret-key-here
BETTER_AUTH_URL=https://api.yourdomain.com

# Environment
NODE_ENV=production

# Cleanup Service
CLEANUP_INTERVAL_HOURS=24
```

### Admin App (.env.local)
```bash
# API Configuration
NEXT_PUBLIC_API_URL=https://api.yourdomain.com
NEXT_PUBLIC_SOCKET_URL=https://api.yourdomain.com

# Better Auth Configuration
BETTER_AUTH_SECRET=your-secure-secret-key-here
BETTER_AUTH_URL=https://api.yourdomain.com

# Environment
NODE_ENV=production
```

## Build Commands

### Development
```bash
npm run dev
```

### Production Build
```bash
npm run build:production
```

### Production Start
```bash
npm run start
```

## Deployment Checklist

- [ ] Environment variables configured
- [ ] Database migrations run
- [ ] SSL certificates configured
- [ ] CORS origins updated
- [ ] Health checks configured
- [ ] Logging configured
- [ ] Error monitoring setup
- [ ] Backup strategy in place

## Security Considerations

1. **Environment Variables**: Never commit .env files
2. **CORS**: Restrict origins to your domains only
3. **Database**: Use connection pooling and SSL
4. **Auth**: Use strong secrets and HTTPS only
5. **Logging**: Don't log sensitive information
6. **Rate Limiting**: Implement API rate limiting
7. **Input Validation**: All inputs are validated and sanitized

## Performance Optimizations

1. **Database**: Proper indexing and query optimization
2. **Caching**: Implement Redis for session storage
3. **CDN**: Use CDN for static assets
4. **Compression**: Enable gzip compression
5. **Bundle Size**: Optimize JavaScript bundles
6. **Database Cleanup**: Automated cleanup service runs daily