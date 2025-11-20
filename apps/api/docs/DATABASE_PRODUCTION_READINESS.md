# Database Production Readiness

This document outlines the database production readiness improvements implemented for the parcel tracking API.

## Overview

The database layer has been enhanced with production-ready features including:
- Advanced connection pooling
- Comprehensive health monitoring
- Performance metrics collection
- Automated monitoring scripts

## Connection Pooling

### Configuration

The database connection pool is configured with production-optimized settings:

```typescript
// Default production settings
DB_POOL_MIN=5          // Minimum connections maintained
DB_POOL_MAX=50         // Maximum connections allowed
DB_IDLE_TIMEOUT=30000  // 30 seconds idle timeout
DB_CONNECTION_TIMEOUT=10000  // 10 seconds connection timeout
DB_STATEMENT_TIMEOUT=30000   // 30 seconds statement timeout
DB_QUERY_TIMEOUT=30000       // 30 seconds query timeout
```

### Features

- **Connection Reuse**: Efficient connection pooling reduces overhead
- **Automatic Scaling**: Pool scales between min/max based on demand
- **Health Monitoring**: Pool health is continuously monitored
- **Graceful Shutdown**: Proper cleanup on application termination
- **SSL Support**: Automatic SSL configuration for production environments

## Health Check Endpoints

### Basic Health Check
```
GET /health
```

Returns basic database connectivity status:
```json
{
  "status": "ok",
  "database": {
    "healthy": true,
    "latency": 45,
    "poolStats": {...},
    "dbMetrics": {...}
  },
  "pool": {...},
  "timestamp": "2025-11-07T04:00:00.000Z",
  "correlationId": "abc123",
  "version": "1.0.0",
  "environment": "production"
}
```

### Detailed Health Check
```
GET /health/detailed
```

Returns comprehensive database statistics including connection pool metrics and database performance data.

### Database-Specific Health Check
```
GET /health/database
```

Returns detailed database-specific metrics for monitoring and alerting.

## Monitoring Scripts

### Health Check Test
```bash
npm run db:health
```

Runs comprehensive database health tests including:
- Basic connectivity test
- Connection pool validation
- Load testing (10 concurrent connections)
- Performance metrics collection

### Single Health Check
```bash
npm run db:check
```

Performs a single health check with detailed metrics output.

### Continuous Monitoring
```bash
npm run db:monitor
```

Starts continuous database monitoring with configurable intervals and alerting thresholds.

## Database Metrics

### Connection Metrics
- Active connections count
- Maximum connections limit
- Connection utilization percentage
- Pool statistics (total, idle, waiting)

### Performance Metrics
- Query latency measurements
- Database size tracking
- Active query count
- Connection pool health status

### Alert Thresholds
- Connection utilization > 80%
- Query latency > 1000ms
- Pool utilization > 90%

## Production Deployment

### Environment Variables

Add these to your production environment:

```bash
# Required
DATABASE_URL=postgresql://user:password@host:port/database

# Optional (defaults provided)
DB_POOL_MIN=5
DB_POOL_MAX=50
DB_IDLE_TIMEOUT=30000
DB_CONNECTION_TIMEOUT=10000
DB_STATEMENT_TIMEOUT=30000
DB_QUERY_TIMEOUT=30000
DB_ACQUIRE_TIMEOUT=60000
```

### Monitoring Setup

1. **Health Check Monitoring**: Set up external monitoring to check `/health` endpoint
2. **Database Monitoring**: Use `npm run db:monitor` for continuous monitoring
3. **Alerting**: Configure alerts based on the health check responses
4. **Logging**: All database operations are logged with correlation IDs

### Performance Tuning

The connection pool settings can be adjusted based on your specific requirements:

- **High Traffic**: Increase `DB_POOL_MAX` to 100+
- **Low Latency**: Decrease timeout values
- **Resource Constrained**: Reduce `DB_POOL_MIN` and `DB_POOL_MAX`

## Migration Status

All database migrations are up to date. The schema includes:

- ✅ User management tables
- ✅ Tenant isolation
- ✅ Shipment tracking
- ✅ Lead management
- ✅ Notification system
- ✅ Error logging
- ✅ Notification logging

## Security Features

- SSL/TLS encryption in production
- Connection timeout protection
- Statement timeout protection
- Proper connection cleanup
- Correlation ID tracking for audit trails

## Troubleshooting

### Common Issues

1. **Connection Pool Exhaustion**
   - Check `GET /health/database` for pool metrics
   - Increase `DB_POOL_MAX` if needed
   - Look for connection leaks in application code

2. **High Latency**
   - Monitor query performance with health checks
   - Check database server resources
   - Consider query optimization

3. **Connection Failures**
   - Verify `DATABASE_URL` configuration
   - Check network connectivity
   - Review SSL/TLS settings

### Monitoring Commands

```bash
# Test database health
npm run db:health

# Check current status
npm run db:check

# Start continuous monitoring
npm run db:monitor

# Generate new migrations (if needed)
npm run db:generate

# Apply migrations
npm run db:migrate
```

## Best Practices

1. **Always use connection pooling** - Never create direct database connections
2. **Monitor health endpoints** - Set up external monitoring for production
3. **Use correlation IDs** - All database operations include correlation IDs for tracing
4. **Handle errors gracefully** - Database operations include retry logic and proper error handling
5. **Regular monitoring** - Use the monitoring scripts to track database performance
6. **Proper cleanup** - Ensure connections are properly closed on application shutdown

## Support

For issues related to database connectivity or performance, check:
1. Health check endpoints (`/health`, `/health/detailed`, `/health/database`)
2. Application logs with correlation IDs
3. Database monitoring script output
4. Connection pool statistics