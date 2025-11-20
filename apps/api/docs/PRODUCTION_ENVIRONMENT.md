# Production Environment Configuration Guide

This document provides comprehensive guidance for configuring environment variables and preparing the application for production deployment.

## Table of Contents

- [Environment Variables](#environment-variables)
- [Production Build Scripts](#production-build-scripts)
- [Monitoring Endpoints](#monitoring-endpoints)
- [Pre-deployment Checklist](#pre-deployment-checklist)
- [Security Best Practices](#security-best-practices)

## Environment Variables

### Required Variables

These variables MUST be set for the application to run:

#### Database Configuration

```bash
# PostgreSQL connection string
DATABASE_URL=postgresql://username:password@hostname:5432/database_name
```

**Requirements:**
- Must be a valid PostgreSQL connection string
- Should use SSL in production (`?sslmode=require`)
- Credentials should be stored securely (e.g., AWS Secrets Manager, HashiCorp Vault)

#### Authentication Configuration

```bash
# Better Auth secret key (minimum 32 characters)
BETTER_AUTH_SECRET=your-secure-random-secret-key-here

# Better Auth URL (should match your API URL)
BETTER_AUTH_URL=https://api.yourdomain.com
```

**Requirements:**
- `BETTER_AUTH_SECRET` must be at least 32 characters
- Must be cryptographically random (use `openssl rand -base64 32`)
- `BETTER_AUTH_URL` should use HTTPS in production
- Never commit secrets to version control

### Server Configuration

```bash
# Server port (default: 8000)
PORT=8000

# Server hostname (default: localhost)
HOST=0.0.0.0

# Socket.IO server port (default: 8001)
SOCKET_PORT=8001

# Allowed CORS origins (comma-separated)
ALLOWED_ORIGINS=https://admin.yourdomain.com,https://app.yourdomain.com
```

**Requirements:**
- Use `0.0.0.0` as HOST in containerized environments
- `ALLOWED_ORIGINS` should only include trusted domains
- Use HTTPS URLs in production

### Environment Type

```bash
# Application environment
NODE_ENV=production
```

**Options:** `development`, `production`, `test`

### Database Connection Pool (Optional but Recommended)

```bash
# Minimum pool size (default: 5)
DB_POOL_MIN=5

# Maximum pool size (default: 50)
DB_POOL_MAX=50

# Idle connection timeout in ms (default: 30000)
DB_IDLE_TIMEOUT=30000

# Connection timeout in ms (default: 10000)
DB_CONNECTION_TIMEOUT=10000

# Statement timeout in ms (default: 30000)
DB_STATEMENT_TIMEOUT=30000

# Query timeout in ms (default: 30000)
DB_QUERY_TIMEOUT=30000

# Connection acquire timeout in ms (default: 60000)
DB_ACQUIRE_TIMEOUT=60000
```

**Recommendations:**
- Adjust pool size based on expected concurrent connections
- Monitor pool utilization using `/health/database` endpoint
- Increase timeouts for long-running queries

### Lifecycle Management

```bash
# Cleanup interval in hours (default: 24)
CLEANUP_INTERVAL_HOURS=24
```

### Tracking Provider APIs (Optional)

Configure tracking providers as needed:

```bash
# FedEx
FEDEX_API_KEY=your-fedex-api-key
FEDEX_API_SECRET=your-fedex-secret
FEDEX_API_ENDPOINT=https://apis.fedex.com
FEDEX_WEBHOOK_URL=https://api.yourdomain.com/shipments/webhook/fedex

# UPS
UPS_API_KEY=your-ups-api-key
UPS_API_SECRET=your-ups-secret
UPS_API_ENDPOINT=https://onlinetools.ups.com/api
UPS_WEBHOOK_URL=https://api.yourdomain.com/shipments/webhook/ups

# DHL
DHL_API_KEY=your-dhl-api-key
DHL_API_ENDPOINT=https://api-eu.dhl.com
DHL_WEBHOOK_URL=https://api.yourdomain.com/shipments/webhook/dhl

# USPS
USPS_API_KEY=your-usps-api-key
USPS_API_ENDPOINT=https://secure.shippingapis.com
USPS_WEBHOOK_URL=https://api.yourdomain.com/shipments/webhook/usps

# Shippo (Multi-carrier)
SHIPPO_API_KEY=your-shippo-api-key
SHIPPO_API_ENDPOINT=https://api.goshippo.com/v1
SHIPPO_WEBHOOK_URL=https://api.yourdomain.com/shipments/webhook/shippo
```

### Communication Providers (Multi-tenant)

Configure communication providers for each tenant:

```bash
# Tenant 1 Configuration
TENANT_1_ID=main-tenant
TENANT_1_DOMAIN=yourdomain.com
TENANT_1_EMAIL_PROVIDER=resend  # or zeptomail
TENANT_1_EMAIL_API_KEY=re_your_resend_api_key
TENANT_1_TWILIO_ACCOUNT_SID=ACyour_twilio_account_sid
TENANT_1_TWILIO_AUTH_TOKEN=your_twilio_auth_token
TENANT_1_TWILIO_PHONE_NUMBER=+1234567890
TENANT_1_TWILIO_WHATSAPP_NUMBER=+1234567890

# Tenant 2 Configuration
TENANT_2_ID=partner-tenant
TENANT_2_DOMAIN=partner.com
TENANT_2_EMAIL_PROVIDER=zeptomail
TENANT_2_EMAIL_API_KEY=zm_your_zeptomail_api_key
TENANT_2_TWILIO_ACCOUNT_SID=ACpartner_twilio_account_sid
TENANT_2_TWILIO_AUTH_TOKEN=partner_twilio_auth_token
TENANT_2_TWILIO_PHONE_NUMBER=+0987654321
TENANT_2_TWILIO_WHATSAPP_NUMBER=+0987654321
```

## Production Build Scripts

### API Server

```bash
# Validate environment variables
npm run validate:env

# Build for production (minified)
npm run build:prod

# Start production server
npm run start:prod

# Or use the standard start (includes validation)
npm start
```

### Admin Dashboard

```bash
# Validate environment variables
npm run validate:env

# Build for production
npm run build:prod

# Start production server
npm run start:prod
```

### Full Stack

From the root directory:

```bash
# Build all applications
npm run build:prod

# Validate all environments
npm run validate:env

# Start API server
npm run start:api

# Start admin dashboard
npm run start:admin

# Start both (requires concurrently package)
npm run start:all
```

## Monitoring Endpoints

The API server exposes several monitoring endpoints for health checks and observability:

### Basic Health Check

```
GET /health
```

**Response:**
```json
{
  "status": "ok",
  "database": {
    "healthy": true,
    "responseTime": 5,
    "timestamp": "2024-11-07T10:30:00.000Z"
  },
  "pool": {
    "total": 10,
    "idle": 8,
    "waiting": 0
  },
  "timestamp": "2024-11-07T10:30:00.000Z",
  "correlationId": "abc123",
  "version": "1.0.0",
  "environment": "production"
}
```

**Use Case:** Load balancer health checks, basic monitoring

### Detailed Health Check

```
GET /health/detailed
```

**Response:**
```json
{
  "status": "ok",
  "database": {
    "healthy": true,
    "responseTime": 5,
    "timestamp": "2024-11-07T10:30:00.000Z"
  },
  "statistics": {
    "leads": {
      "total": 1500,
      "active": 800,
      "converted": 500,
      "failed": 200
    },
    "shipments": {
      "total": 300,
      "active": 150,
      "delivered": 140,
      "exceptions": 10
    }
  },
  "pool": {
    "total": 10,
    "idle": 8,
    "waiting": 0
  },
  "timestamp": "2024-11-07T10:30:00.000Z",
  "correlationId": "abc123",
  "version": "1.0.0",
  "environment": "production"
}
```

**Use Case:** Detailed monitoring dashboards, alerting systems

### Database Health Check

```
GET /health/database
```

**Response:**
```json
{
  "status": "healthy",
  "connection": {
    "healthy": true,
    "responseTime": 5,
    "timestamp": "2024-11-07T10:30:00.000Z"
  },
  "pool": {
    "total": 10,
    "idle": 8,
    "waiting": 0
  },
  "statistics": {
    "leads": {
      "total": 1500,
      "active": 800,
      "converted": 500,
      "failed": 200
    },
    "shipments": {
      "total": 300,
      "active": 150,
      "delivered": 140,
      "exceptions": 10
    }
  },
  "timestamp": "2024-11-07T10:30:00.000Z",
  "correlationId": "abc123"
}
```

**Use Case:** Database-specific monitoring, connection pool analysis

### Root Endpoint

```
GET /
```

**Response:**
```json
{
  "status": "ok",
  "message": "Lead Management API"
}
```

**Use Case:** Basic connectivity test

## Pre-deployment Checklist

### Environment Configuration

- [ ] All required environment variables are set
- [ ] `BETTER_AUTH_SECRET` is cryptographically random and at least 32 characters
- [ ] `DATABASE_URL` uses SSL connection (`?sslmode=require`)
- [ ] `ALLOWED_ORIGINS` only includes trusted domains
- [ ] All URLs use HTTPS (not HTTP)
- [ ] No default/example values remain in production config
- [ ] Secrets are stored in secure secret management system

### Database

- [ ] Database migrations are up to date (`npm run db:migrate`)
- [ ] Database health check passes (`npm run db:health`)
- [ ] Connection pool settings are appropriate for load
- [ ] Database backups are configured
- [ ] Database monitoring is enabled

### Build and Deployment

- [ ] Environment validation passes (`npm run validate:env`)
- [ ] Production build completes successfully (`npm run build:prod`)
- [ ] TypeScript compilation has no errors (`npm run typecheck`)
- [ ] All tests pass (if applicable)
- [ ] Application starts without errors

### Security

- [ ] Rate limiting is enabled
- [ ] CORS is properly configured
- [ ] Authentication middleware is active
- [ ] Input validation is in place
- [ ] Error messages don't expose sensitive information
- [ ] Security headers are configured

### Monitoring

- [ ] Health check endpoints are accessible
- [ ] Monitoring/alerting is configured
- [ ] Log aggregation is set up
- [ ] Error tracking is enabled (e.g., Sentry)
- [ ] Performance monitoring is configured (e.g., APM)

### Documentation

- [ ] Deployment procedures are documented
- [ ] Rollback procedures are documented
- [ ] Incident response plan is in place
- [ ] Team has access to production credentials (via secret manager)

## Security Best Practices

### Secret Management

1. **Never commit secrets to version control**
   - Use `.env` files locally (add to `.gitignore`)
   - Use secret management services in production

2. **Rotate secrets regularly**
   - Database passwords: every 90 days
   - API keys: every 180 days
   - Auth secrets: every 365 days

3. **Use strong secrets**
   ```bash
   # Generate secure random secrets
   openssl rand -base64 32
   ```

### Network Security

1. **Use HTTPS everywhere**
   - API endpoints
   - Admin dashboard
   - WebSocket connections (wss://)

2. **Configure CORS properly**
   - Only allow trusted origins
   - Don't use wildcards in production

3. **Use security headers**
   - Already configured via `securityHeaders()` middleware

### Database Security

1. **Use SSL connections**
   ```bash
   DATABASE_URL=postgresql://user:pass@host:5432/db?sslmode=require
   ```

2. **Principle of least privilege**
   - Database user should only have necessary permissions
   - Consider read-only replicas for reporting

3. **Connection pooling**
   - Prevents connection exhaustion
   - Improves performance

### Application Security

1. **Input validation**
   - All endpoints use Zod validation
   - Input sanitization is enabled

2. **Rate limiting**
   - Configured via `elysia-rate-limit`
   - Prevents abuse and DDoS

3. **Authentication**
   - Better Auth handles session management
   - Protected routes require authentication

4. **Error handling**
   - Errors are logged with correlation IDs
   - User-facing errors don't expose internals

## Troubleshooting

### Environment Validation Fails

Run the validation script to see specific errors:
```bash
npm run validate:env
```

Common issues:
- Missing required variables
- Invalid URL formats
- Default values in production
- Insecure configurations

### Database Connection Issues

Check database health:
```bash
npm run db:health
```

Common issues:
- Incorrect `DATABASE_URL`
- Network connectivity
- SSL configuration
- Connection pool exhausted

### Application Won't Start

1. Check environment validation
2. Check database connectivity
3. Review application logs
4. Verify port availability
5. Check for missing dependencies

## Support

For additional support:
- Review application logs
- Check monitoring dashboards
- Consult the team documentation
- Contact DevOps team

---

**Last Updated:** 2024-11-07
**Version:** 1.0.0
