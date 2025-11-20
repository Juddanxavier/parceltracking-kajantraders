# Design Document

## Overview

This design document outlines the comprehensive improvements needed for the lead management and shipment tracking system. The improvements focus on enhancing error handling, implementing missing functionality, improving code quality, and ensuring production readiness.

## Architecture

### Current System Architecture

```mermaid
graph TB
    subgraph "Frontend Layer"
        A[Admin Dashboard - Next.js]
        B[Authentication - Better Auth]
    end
    
    subgraph "API Layer"
        C[API Server - Elysia.js]
        D[Socket.IO Server]
        E[Better Auth Plugin]
    end
    
    subgraph "Service Layer"
        F[Lead Management Service]
        G[Shipment Tracking Service]
        H[Communication Manager]
        I[Notification Service]
        J[Lifecycle Service]
    end
    
    subgraph "Data Layer"
        K[PostgreSQL Database]
        L[Drizzle ORM]
    end
    
    subgraph "External Services"
        M[Email Providers]
        N[SMS Providers]
        O[WhatsApp Providers]
        P[Tracking APIs]
    end
    
    A --> C
    A --> D
    C --> F
    C --> G
    C --> H
    C --> I
    F --> L
    G --> L
    H --> M
    H --> N
    H --> O
    G --> P
    L --> K
    J --> L
```

### Improved Architecture

The enhanced architecture will include:

1. **Enhanced Error Handling Layer**: Centralized error handling with correlation IDs
2. **Validation Layer**: Comprehensive input validation using Zod schemas
3. **Monitoring Layer**: Health checks, metrics, and observability
4. **Security Layer**: Enhanced authentication, authorization, and data protection
5. **Testing Infrastructure**: Comprehensive test coverage across all layers

## Components and Interfaces

### 1. Enhanced Error Handling System

#### Error Handler Middleware
```typescript
interface ErrorContext {
  correlationId: string;
  userId?: string;
  tenantId?: string;
  endpoint: string;
  method: string;
  timestamp: Date;
}

interface StructuredError {
  code: string;
  message: string;
  details?: any;
  context: ErrorContext;
  stack?: string;
}

class ErrorHandler {
  static handle(error: Error, context: ErrorContext): StructuredError;
  static logError(error: StructuredError): void;
  static createResponse(error: StructuredError): Response;
}
```

#### Database Error Handling
```typescript
interface DatabaseConfig {
  maxRetries: number;
  retryDelay: number;
  connectionTimeout: number;
  queryTimeout: number;
}

class DatabaseErrorHandler {
  static async executeWithRetry<T>(
    operation: () => Promise<T>,
    config: DatabaseConfig
  ): Promise<T>;
  static isRetryableError(error: Error): boolean;
  static calculateBackoff(attempt: number): number;
}
```

### 2. Comprehensive Validation System

#### Request Validation Schemas
```typescript
// Lead validation schemas
const CreateLeadSchema = z.object({
  destination: z.string().min(1).max(500),
  origin: z.string().min(1).max(500),
  weight: z.string().optional(),
  notes: z.string().max(2000).optional(),
  tenantId: z.string().uuid().optional()
});

const UpdateLeadStatusSchema = z.object({
  status: z.enum(['new', 'contacted', 'converted', 'failed'])
});

// Shipment validation schemas
const CreateShipmentSchema = z.object({
  trackingNumber: z.string().min(1).max(100),
  carrier: z.enum(['fedex', 'ups', 'dhl', 'usps']),
  customerName: z.string().min(1).max(200),
  customerEmail: z.string().email().optional(),
  customerPhone: z.string().optional(),
  customerWhatsApp: z.string().optional(),
  notificationPreferences: z.object({
    email: z.boolean(),
    sms: z.boolean(),
    whatsapp: z.boolean()
  })
});
```

#### Input Sanitization
```typescript
class InputSanitizer {
  static sanitizeString(input: string): string;
  static sanitizeEmail(email: string): string;
  static sanitizePhone(phone: string): string;
  static removeHtmlTags(input: string): string;
  static escapeSpecialCharacters(input: string): string;
}
```

### 3. Enhanced Communication System

#### Notification Templates
```typescript
interface NotificationTemplate {
  id: string;
  type: 'email' | 'sms' | 'whatsapp';
  status: 'delivered' | 'out_for_delivery' | 'exception';
  subject?: string;
  content: string;
  variables: string[];
}

interface NotificationContext {
  customerName: string;
  trackingNumber: string;
  whitelabelUrl: string;
  deliveryAddress: string;
  carrierName: string;
  estimatedDelivery?: Date;
}
```

#### Enhanced Communication Manager
```typescript
interface NotificationResult {
  success: boolean;
  messageId?: string;
  error?: string;
  provider: string;
  channel: 'email' | 'sms' | 'whatsapp';
  timestamp: Date;
}

class EnhancedCommunicationManager extends CommunicationManager {
  async sendShipmentNotification(
    shipment: Shipment,
    status: ShipmentStatus,
    context: NotificationContext
  ): Promise<NotificationResult[]>;
  
  async retryFailedNotification(
    notificationId: string,
    maxRetries: number
  ): Promise<NotificationResult>;
  
  async getNotificationHistory(
    shipmentId: string
  ): Promise<NotificationResult[]>;
}
```

### 4. Database Schema Enhancements

#### Enhanced Shipments Schema
```sql
-- Add customer notification fields
ALTER TABLE shipments ADD COLUMN customer_name TEXT;
ALTER TABLE shipments ADD COLUMN customer_email TEXT;
ALTER TABLE shipments ADD COLUMN customer_phone TEXT;
ALTER TABLE shipments ADD COLUMN customer_whatsapp TEXT;
ALTER TABLE shipments ADD COLUMN notification_preferences JSONB;

-- Add tracking fields
ALTER TABLE shipments ADD COLUMN last_notification_sent TIMESTAMP;
ALTER TABLE shipments ADD COLUMN notification_count INTEGER DEFAULT 0;

-- Create notification log table
CREATE TABLE notification_log (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid(),
  shipment_id TEXT REFERENCES shipments(id),
  channel TEXT NOT NULL CHECK (channel IN ('email', 'sms', 'whatsapp')),
  status TEXT NOT NULL CHECK (status IN ('delivered', 'out_for_delivery', 'exception')),
  recipient TEXT NOT NULL,
  message_id TEXT,
  provider TEXT NOT NULL,
  success BOOLEAN NOT NULL,
  error_message TEXT,
  sent_at TIMESTAMP NOT NULL DEFAULT NOW(),
  tenant_id TEXT REFERENCES tenant(id),
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

-- Create indexes for performance
CREATE INDEX idx_notification_log_shipment_id ON notification_log(shipment_id);
CREATE INDEX idx_notification_log_sent_at ON notification_log(sent_at);
CREATE INDEX idx_notification_log_tenant_id ON notification_log(tenant_id);
```

#### Enhanced Error Logging Schema
```sql
-- Create error log table
CREATE TABLE error_log (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid(),
  correlation_id TEXT NOT NULL,
  error_code TEXT NOT NULL,
  error_message TEXT NOT NULL,
  error_details JSONB,
  stack_trace TEXT,
  user_id TEXT,
  tenant_id TEXT,
  endpoint TEXT,
  method TEXT,
  request_body JSONB,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

-- Create indexes
CREATE INDEX idx_error_log_correlation_id ON error_log(correlation_id);
CREATE INDEX idx_error_log_created_at ON error_log(created_at);
CREATE INDEX idx_error_log_error_code ON error_log(error_code);
```

### 5. Monitoring and Observability

#### Health Check System
```typescript
interface HealthCheckResult {
  service: string;
  status: 'healthy' | 'unhealthy' | 'degraded';
  timestamp: Date;
  responseTime: number;
  details?: any;
}

class HealthCheckService {
  async checkDatabase(): Promise<HealthCheckResult>;
  async checkExternalServices(): Promise<HealthCheckResult[]>;
  async checkSocketIO(): Promise<HealthCheckResult>;
  async getOverallHealth(): Promise<{
    status: 'healthy' | 'unhealthy' | 'degraded';
    checks: HealthCheckResult[];
  }>;
}
```

#### Metrics Collection
```typescript
interface MetricData {
  name: string;
  value: number;
  tags: Record<string, string>;
  timestamp: Date;
}

class MetricsCollector {
  static recordApiRequest(endpoint: string, method: string, statusCode: number, duration: number): void;
  static recordDatabaseQuery(query: string, duration: number, success: boolean): void;
  static recordNotificationSent(channel: string, provider: string, success: boolean): void;
  static recordLeadLifecycleEvent(event: string, count: number): void;
}
```

### 6. Enhanced Security Layer

#### Authentication Middleware
```typescript
interface AuthContext {
  userId: string;
  tenantId?: string;
  roles: string[];
  permissions: string[];
}

class AuthenticationMiddleware {
  static async validateToken(token: string): Promise<AuthContext>;
  static async checkPermission(context: AuthContext, permission: string): Promise<boolean>;
  static async auditAction(context: AuthContext, action: string, resource: string): Promise<void>;
}
```

#### Data Encryption
```typescript
class DataEncryption {
  static encryptSensitiveData(data: string): string;
  static decryptSensitiveData(encryptedData: string): string;
  static hashPassword(password: string): string;
  static verifyPassword(password: string, hash: string): boolean;
}
```

## Data Models

### Enhanced Lead Model
```typescript
interface Lead {
  id: string;
  userId: string;
  destination: string;
  origin: string;
  weight?: string;
  status: 'new' | 'contacted' | 'converted' | 'failed';
  lifecycle: 'active' | 'completed' | 'archived';
  notes?: string;
  tenantId?: string;
  assignedTo?: string;
  isConverted: boolean;
  isArchived: boolean;
  isDeleted: boolean;
  convertedAt?: Date;
  failedAt?: Date;
  completedAt?: Date;
  archivedAt?: Date;
  deletedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
  // Audit fields
  createdBy: string;
  updatedBy: string;
  version: number;
}
```

### Enhanced Shipment Model
```typescript
interface Shipment {
  id: string;
  trackingNumber: string;
  carrier: 'fedex' | 'ups' | 'dhl' | 'usps';
  status: string;
  whitelabelCode: string;
  tenantId?: string;
  // Customer information
  customerName: string;
  customerEmail?: string;
  customerPhone?: string;
  customerWhatsApp?: string;
  notificationPreferences: {
    email: boolean;
    sms: boolean;
    whatsapp: boolean;
  };
  // Tracking information
  lastNotificationSent?: Date;
  notificationCount: number;
  // Audit fields
  createdAt: Date;
  updatedAt: Date;
  createdBy: string;
  updatedBy: string;
}
```

## Error Handling

### Centralized Error Management
```typescript
enum ErrorCodes {
  VALIDATION_ERROR = 'VALIDATION_ERROR',
  DATABASE_ERROR = 'DATABASE_ERROR',
  AUTHENTICATION_ERROR = 'AUTHENTICATION_ERROR',
  AUTHORIZATION_ERROR = 'AUTHORIZATION_ERROR',
  EXTERNAL_SERVICE_ERROR = 'EXTERNAL_SERVICE_ERROR',
  NOTIFICATION_ERROR = 'NOTIFICATION_ERROR',
  RATE_LIMIT_ERROR = 'RATE_LIMIT_ERROR'
}

class ApplicationError extends Error {
  constructor(
    public code: ErrorCodes,
    message: string,
    public details?: any,
    public statusCode: number = 500
  ) {
    super(message);
    this.name = 'ApplicationError';
  }
}
```

### Error Recovery Strategies
1. **Database Errors**: Implement connection pooling, retry logic, and circuit breakers
2. **External Service Errors**: Implement fallback mechanisms and graceful degradation
3. **Validation Errors**: Provide detailed field-level error messages
4. **Authentication Errors**: Implement proper session management and token refresh
5. **Rate Limiting**: Implement exponential backoff and queue management

## Testing Strategy

### Unit Testing
- **Service Layer**: Test all business logic with mocked dependencies
- **Utility Functions**: Test all helper functions and validators
- **Database Layer**: Test repository patterns with in-memory database
- **Communication Providers**: Test with mocked external APIs

### Integration Testing
- **API Endpoints**: Test complete request/response cycles
- **Database Operations**: Test with real database connections
- **External Services**: Test with sandbox/test environments
- **Authentication Flow**: Test complete auth workflows

### End-to-End Testing
- **Lead Management**: Test complete lead lifecycle
- **Shipment Tracking**: Test tracking and notification workflows
- **User Authentication**: Test login, logout, and session management
- **Multi-tenant Operations**: Test tenant isolation and data access

### Performance Testing
- **Load Testing**: Test API endpoints under high load
- **Database Performance**: Test query performance and optimization
- **Memory Usage**: Monitor memory leaks and garbage collection
- **Concurrent Operations**: Test race conditions and deadlocks

## Deployment Considerations

### Environment Configuration
- Separate configurations for development, staging, and production
- Secure credential management using environment variables
- Database migration strategies and rollback procedures
- Health check endpoints for load balancers

### Monitoring and Alerting
- Application performance monitoring (APM)
- Database performance monitoring
- Error rate and response time alerts
- Resource utilization monitoring

### Security Measures
- SSL/TLS encryption for all communications
- API rate limiting and DDoS protection
- Input validation and output encoding
- Regular security audits and vulnerability assessments

This design provides a comprehensive foundation for improving the codebase while maintaining backward compatibility and ensuring production readiness.