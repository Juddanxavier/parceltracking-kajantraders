# Production Deployment Checklist

This checklist ensures all critical steps are completed before deploying to production.

## Pre-Deployment

### Environment Configuration

- [ ] **Environment variables validated**
  ```bash
  npm run validate:env
  ```
  - All required variables are set
  - No default/example values remain
  - Secrets are cryptographically random
  - All URLs use HTTPS (not HTTP)

- [ ] **Secrets management configured**
  - Secrets stored in secure vault (AWS Secrets Manager, HashiCorp Vault, etc.)
  - No secrets committed to version control
  - Team has documented access procedures
  - Secret rotation schedule established

- [ ] **Database configuration verified**
  - Connection string uses SSL (`?sslmode=require`)
  - Connection pool settings appropriate for expected load
  - Database user has minimum required permissions
  - Backup strategy in place

### Code Quality

- [ ] **Build succeeds**
  ```bash
  npm run build:prod
  ```

- [ ] **Type checking passes**
  ```bash
  cd apps/admin && npm run typecheck
  ```

- [ ] **Linting passes**
  ```bash
  npm run lint
  ```

- [ ] **Tests pass** (if applicable)
  ```bash
  npm test
  ```

### Database

- [ ] **Migrations applied**
  ```bash
  cd apps/api && npm run db:migrate
  ```

- [ ] **Database health check passes**
  ```bash
  cd apps/api && npm run db:health
  ```

- [ ] **Database backup verified**
  - Automated backups configured
  - Backup restoration tested
  - Backup retention policy set

### Security

- [ ] **Authentication configured**
  - `BETTER_AUTH_SECRET` is secure (32+ characters)
  - `BETTER_AUTH_URL` uses HTTPS
  - Session management tested

- [ ] **CORS properly configured**
  - `ALLOWED_ORIGINS` only includes trusted domains
  - No wildcard origins in production
  - Credentials enabled for trusted origins

- [ ] **Rate limiting enabled**
  - Rate limits configured appropriately
  - Rate limit middleware active
  - Tested under load

- [ ] **Input validation active**
  - All endpoints use Zod validation
  - Input sanitization enabled
  - SQL injection prevention verified

- [ ] **Security headers configured**
  - Security headers middleware active
  - CSP, HSTS, X-Frame-Options set
  - Verified with security scanner

### Monitoring & Observability

- [ ] **Health check endpoints accessible**
  - `/health` - Basic health check
  - `/health/detailed` - Detailed metrics
  - `/health/database` - Database status

- [ ] **Logging configured**
  - Structured logging enabled
  - Log levels appropriate for production
  - Log aggregation service configured (e.g., CloudWatch, Datadog)

- [ ] **Error tracking configured**
  - Error logging service active
  - Error notifications configured
  - Correlation IDs tracked

- [ ] **Performance monitoring configured**
  - APM tool configured (optional)
  - Database query monitoring enabled
  - Response time tracking active

- [ ] **Alerting configured**
  - Health check failures alert
  - Error rate threshold alerts
  - Database connection alerts
  - Resource utilization alerts

## Deployment

### Pre-Deployment Steps

- [ ] **Notify team of deployment**
  - Deployment window communicated
  - On-call engineer identified
  - Rollback plan reviewed

- [ ] **Create deployment tag/release**
  ```bash
  git tag -a v1.0.0 -m "Production release v1.0.0"
  git push origin v1.0.0
  ```

- [ ] **Backup current production state**
  - Database backup created
  - Current deployment artifacts saved
  - Configuration backed up

### Deployment Steps

- [ ] **Deploy database migrations**
  ```bash
  cd apps/api && npm run db:migrate
  ```

- [ ] **Deploy API server**
  ```bash
  cd apps/api
  npm run build:prod
  npm run start:prod
  ```

- [ ] **Deploy admin dashboard**
  ```bash
  cd apps/admin
  npm run build:prod
  npm run start:prod
  ```

- [ ] **Verify deployment**
  - Health checks return 200 OK
  - Application accessible
  - No errors in logs

### Post-Deployment Verification

- [ ] **Smoke tests pass**
  - [ ] User can log in
  - [ ] Leads can be created
  - [ ] Leads can be viewed
  - [ ] Shipments can be tracked
  - [ ] Notifications are sent
  - [ ] Real-time updates work

- [ ] **Monitoring checks**
  - [ ] Health endpoints responding
  - [ ] No error spikes in logs
  - [ ] Database connections stable
  - [ ] Response times normal
  - [ ] No memory leaks detected

- [ ] **Security verification**
  - [ ] HTTPS working correctly
  - [ ] Authentication required for protected routes
  - [ ] CORS working as expected
  - [ ] Rate limiting active

## Post-Deployment

### Documentation

- [ ] **Update deployment documentation**
  - Deployment date recorded
  - Changes documented
  - Known issues noted
  - Rollback procedures verified

- [ ] **Update runbooks**
  - Incident response procedures current
  - Contact information updated
  - Common issues documented

### Monitoring

- [ ] **Monitor for 24 hours**
  - Watch error rates
  - Monitor performance metrics
  - Check resource utilization
  - Review user feedback

- [ ] **Schedule post-deployment review**
  - Review deployment process
  - Document lessons learned
  - Update procedures as needed

## Rollback Procedures

If issues are detected, follow these rollback steps:

### Immediate Rollback

1. **Stop current deployment**
   ```bash
   # Stop services
   pm2 stop all  # or your process manager
   ```

2. **Restore previous version**
   ```bash
   # Checkout previous tag
   git checkout v1.0.0-previous
   
   # Rebuild and restart
   npm run build:prod
   npm start
   ```

3. **Rollback database if needed**
   ```bash
   # Restore from backup
   # Follow your database backup restoration procedure
   ```

4. **Verify rollback**
   - Health checks pass
   - Application functional
   - No errors in logs

5. **Notify team**
   - Communicate rollback
   - Document issues encountered
   - Plan remediation

## Emergency Contacts

- **On-Call Engineer:** [Name/Contact]
- **DevOps Team:** [Contact]
- **Database Admin:** [Contact]
- **Product Owner:** [Contact]

## Useful Commands

### Environment Validation
```bash
# Validate API environment
cd apps/api && npm run validate:env

# Validate admin environment
cd apps/admin && npm run validate:env
```

### Health Checks
```bash
# Check API health
curl https://api.yourdomain.com/health

# Check database health
curl https://api.yourdomain.com/health/database

# Check detailed health
curl https://api.yourdomain.com/health/detailed
```

### Database Operations
```bash
# Run migrations
cd apps/api && npm run db:migrate

# Check database health
cd apps/api && npm run db:health

# Monitor database
cd apps/api && npm run db:monitor
```

### Logs
```bash
# View API logs
pm2 logs api  # or your log viewing command

# View admin logs
pm2 logs admin

# View all logs
pm2 logs
```

---

**Last Updated:** 2024-11-07
**Version:** 1.0.0
