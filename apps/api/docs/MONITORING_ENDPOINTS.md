# Monitoring Endpoints Reference

Quick reference guide for all monitoring and health check endpoints.

## Overview

The API server exposes several endpoints for monitoring application health, database status, and system metrics. These endpoints are designed for:

- Load balancer health checks
- Monitoring dashboards
- Alerting systems
- Operational visibility

## Endpoints

### 1. Basic Health Check

**Endpoint:** `GET /health`

**Purpose:** Quick health check for load balancers and basic monitoring

**Response Time:** < 100ms (typical)

**Response Example:**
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

**Status Codes:**
- `200 OK` - System is healthy
- `503 Service Unavailable` - System is unhealthy (database down, etc.)

**Use Cases:**
- Load balancer health checks
- Uptime monitoring
- Basic availability checks

**Monitoring Setup:**
```bash
# Example: Check every 30 seconds
*/30 * * * * curl -f https://api.yourdomain.com/health || alert
```

---

### 2. Detailed Health Check

**Endpoint:** `GET /health/detailed`

**Purpose:** Comprehensive health check with application statistics

**Response Time:** < 500ms (typical)

**Response Example:**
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

**Status Codes:**
- `200 OK` - System is healthy
- `503 Service Unavailable` - System is degraded or unhealthy

**Use Cases:**
- Monitoring dashboards
- Capacity planning
- Business metrics tracking
- Alerting on data anomalies

**Monitoring Setup:**
```bash
# Example: Check every 5 minutes and track metrics
*/5 * * * * curl https://api.yourdomain.com/health/detailed | jq '.statistics'
```

---

### 3. Database Health Check

**Endpoint:** `GET /health/database`

**Purpose:** Detailed database connection and performance monitoring

**Response Time:** < 200ms (typical)

**Response Example:**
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

**Status Codes:**
- `200 OK` - Database is healthy
- `503 Service Unavailable` - Database is unhealthy

**Use Cases:**
- Database-specific monitoring
- Connection pool analysis
- Database performance tracking
- Alerting on connection issues

**Monitoring Setup:**
```bash
# Example: Monitor connection pool utilization
watch -n 10 'curl -s https://api.yourdomain.com/health/database | jq ".pool"'
```

---

### 4. Root Endpoint

**Endpoint:** `GET /`

**Purpose:** Basic connectivity test

**Response Time:** < 10ms (typical)

**Response Example:**
```json
{
  "status": "ok",
  "message": "Lead Management API"
}
```

**Status Codes:**
- `200 OK` - API is reachable

**Use Cases:**
- Basic connectivity test
- API discovery
- Simple uptime check

---

## Response Fields Reference

### Status Field

- `ok` - All systems operational
- `degraded` - System operational but with issues
- `unhealthy` - System not operational

### Database Object

```typescript
{
  healthy: boolean;      // Database connection status
  responseTime: number;  // Query response time in ms
  timestamp: string;     // ISO 8601 timestamp
}
```

### Pool Object

```typescript
{
  total: number;   // Total connections in pool
  idle: number;    // Idle connections available
  waiting: number; // Requests waiting for connection
}
```

**Pool Health Indicators:**
- `waiting > 0` - Pool may be undersized
- `idle = 0` - Pool is fully utilized
- `total = idle` - Pool is underutilized

### Statistics Object

```typescript
{
  leads: {
    total: number;      // Total leads in system
    active: number;     // Active leads
    converted: number;  // Converted leads
    failed: number;     // Failed leads
  };
  shipments: {
    total: number;      // Total shipments
    active: number;     // Active shipments
    delivered: number;  // Delivered shipments
    exceptions: number; // Shipments with exceptions
  };
}
```

---

## Monitoring Best Practices

### 1. Health Check Frequency

- **Load Balancer:** Every 10-30 seconds (`/health`)
- **Monitoring Dashboard:** Every 1-5 minutes (`/health/detailed`)
- **Database Monitoring:** Every 1-2 minutes (`/health/database`)

### 2. Alerting Thresholds

#### Critical Alerts (Immediate Response)
- Health check returns 503
- Database connection fails
- Response time > 5 seconds
- Connection pool waiting > 10

#### Warning Alerts (Investigation Needed)
- Response time > 1 second
- Connection pool idle < 2
- Error rate > 1%
- Database response time > 100ms

### 3. Monitoring Setup Examples

#### Prometheus

```yaml
scrape_configs:
  - job_name: 'api-health'
    metrics_path: '/health'
    scrape_interval: 30s
    static_configs:
      - targets: ['api.yourdomain.com']
```

#### CloudWatch

```bash
# Create CloudWatch alarm for health check
aws cloudwatch put-metric-alarm \
  --alarm-name api-health-check \
  --alarm-description "Alert when API health check fails" \
  --metric-name HealthCheckStatus \
  --namespace AWS/Route53 \
  --statistic Minimum \
  --period 60 \
  --threshold 1 \
  --comparison-operator LessThanThreshold
```

#### Datadog

```yaml
# datadog.yaml
init_config:

instances:
  - url: https://api.yourdomain.com/health
    name: api_health
    timeout: 5
    check_interval: 30
```

### 4. Dashboard Metrics

Key metrics to display:

1. **Availability**
   - Uptime percentage
   - Health check success rate
   - Response time trends

2. **Database**
   - Connection pool utilization
   - Query response times
   - Connection failures

3. **Business Metrics**
   - Total leads/shipments
   - Conversion rates
   - Exception rates

4. **Performance**
   - API response times
   - Database query times
   - Error rates

---

## Troubleshooting

### Health Check Returns 503

**Possible Causes:**
1. Database connection failed
2. Database query timeout
3. Connection pool exhausted

**Investigation Steps:**
```bash
# Check database health specifically
curl https://api.yourdomain.com/health/database

# Check application logs
pm2 logs api --lines 100

# Check database connectivity
psql $DATABASE_URL -c "SELECT 1"
```

### Slow Response Times

**Possible Causes:**
1. Database performance issues
2. Connection pool contention
3. High load

**Investigation Steps:**
```bash
# Check detailed health with timing
time curl https://api.yourdomain.com/health/detailed

# Check connection pool status
curl https://api.yourdomain.com/health/database | jq '.pool'

# Monitor database performance
cd apps/api && npm run db:monitor
```

### Connection Pool Exhausted

**Symptoms:**
- `pool.waiting > 0`
- `pool.idle = 0`
- Slow response times

**Solutions:**
1. Increase `DB_POOL_MAX` in environment
2. Investigate slow queries
3. Check for connection leaks
4. Scale horizontally

---

## Integration Examples

### Shell Script Monitoring

```bash
#!/bin/bash
# health-check.sh

API_URL="https://api.yourdomain.com"

# Check health
response=$(curl -s -w "%{http_code}" -o /tmp/health.json "$API_URL/health")

if [ "$response" != "200" ]; then
  echo "Health check failed with status $response"
  cat /tmp/health.json
  exit 1
fi

# Check if database is healthy
db_healthy=$(jq -r '.database.healthy' /tmp/health.json)

if [ "$db_healthy" != "true" ]; then
  echo "Database is unhealthy"
  exit 1
fi

echo "All systems healthy"
exit 0
```

### Node.js Monitoring

```typescript
import axios from 'axios';

async function checkHealth() {
  try {
    const response = await axios.get('https://api.yourdomain.com/health', {
      timeout: 5000
    });

    if (response.data.status !== 'ok') {
      console.error('System unhealthy:', response.data);
      return false;
    }

    if (!response.data.database.healthy) {
      console.error('Database unhealthy');
      return false;
    }

    console.log('System healthy');
    return true;
  } catch (error) {
    console.error('Health check failed:', error.message);
    return false;
  }
}

// Run every minute
setInterval(checkHealth, 60000);
```

### Python Monitoring

```python
import requests
import time

def check_health():
    try:
        response = requests.get(
            'https://api.yourdomain.com/health',
            timeout=5
        )
        
        if response.status_code != 200:
            print(f"Health check failed: {response.status_code}")
            return False
        
        data = response.json()
        
        if data['status'] != 'ok':
            print(f"System unhealthy: {data}")
            return False
        
        if not data['database']['healthy']:
            print("Database unhealthy")
            return False
        
        print("System healthy")
        return True
        
    except Exception as e:
        print(f"Health check error: {e}")
        return False

# Run every minute
while True:
    check_health()
    time.sleep(60)
```

---

**Last Updated:** 2024-11-07
**Version:** 1.0.0
