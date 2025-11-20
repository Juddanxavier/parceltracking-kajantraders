# Implementation Plan

- [x] 1. Set up notification package exports and build configuration
  - Create index.ts barrel export file in packages/notifications/src
  - Export all types, plugin, store, and utilities
  - Verify package.json has correct main and types fields
  - Run `turbo build --filter=@workspace/notifications` to generate TypeScript declarations
  - _Requirements: 5.1, 5.2_

- [x] 2. Add API client notification helpers







  - [x] 2.1 Create notification helper functions in api-client package


    - Add notificationHelpers object with sendToUser, sendToTenant, broadcast methods
    - Ensure proper TypeScript typing using Eden Treaty
    - Re-export Notification types from @workspace/notifications
    - _Requirements: 1.1, 1.2, 1.3, 5.2, 5.3_
  
  - [x] 2.2 Add nanoid dependency to api-client package


    - Run `bun add nanoid` in packages/api-client directory
    - Verify dependency is added to package.json
    - _Requirements: 1.1_

- [x] 3. Create backend notification service




  - [x] 3.1 Implement NotificationService class


    - Create apps/api/src/services/notification.ts
    - Implement sendToUser, sendToTenant, broadcast methods
    - Add proper error handling and logging
    - Generate notification IDs using nanoid
    - _Requirements: 4.1, 4.2, 4.3, 4.4_
  
  - [x] 3.2 Integrate notification service with API server


    - Initialize NotificationService in apps/api/src/index.ts
    - Pass Elysia app instance to service
    - Make service available for import in other services
    - _Requirements: 4.1, 4.5_

- [x] 4. Enhance notification plugin with database callback




  - [x] 4.1 Update notification plugin to use database callback


    - Ensure dbSaveCallback is properly passed to store
    - Connect to notifications database schema
    - Save notifications to database when sent
    - _Requirements: 4.5_
  
  - [x] 4.2 Create database save callback function


    - Implement callback in apps/api/src/index.ts
    - Use Drizzle ORM to insert notifications
    - Handle errors gracefully without blocking WebSocket delivery
    - _Requirements: 4.5_

- [x] 5. Refactor React notification hook





  - [x] 5.1 Update useNotifications to use api-client


    - Replace fetch calls with api-client methods
    - Import types from @workspace/api-client
    - Maintain backward compatibility with existing usage
    - _Requirements: 2.1, 3.1, 3.2, 5.2_
  
  - [x] 5.2 Add unread count tracking

    - Track unread notifications in state
    - Implement markAsRead functionality
    - Update unread count when notifications are marked as read
    - _Requirements: 3.3_
  
  - [x] 5.3 Improve WebSocket reconnection logic

    - Implement exponential backoff for reconnection
    - Add connection state management
    - Ensure clean subscription/unsubscription
    - _Requirements: 2.4, 2.5_
  
  - [x] 5.4 Add callback support for custom notification handling

    - Add onNotification callback option
    - Add onError callback option
    - Invoke callbacks when notifications arrive or errors occur
    - _Requirements: 3.1, 3.2_

- [x] 6. Update existing notification components







  - [x] 6.1 Refactor socket-notification-bell component

    - Update to use refactored useNotifications hook
    - Ensure proper TypeScript typing
    - Fix any type errors from api-client integration
    - _Requirements: 2.1, 3.1, 3.2, 3.3_

  
  - [x] 6.2 Update notification provider component

    - Ensure compatibility with new hook API
    - Update any direct API calls to use api-client
    - _Requirements: 2.1, 3.1_

- [x] 7. Create usage examples and documentation










  - [x] 7.1 Create USAGE.md file in notifications package



    - Document how to send notifications from backend services
    - Document how to consume notifications in React components
    - Include examples with custom data payloads
    - Show error handling patterns
    - _Requirements: 6.1, 6.2, 6.3, 6.4, 6.5_
  


  - [ ] 7.2 Add inline code examples
    - Add usage examples in API client helpers
    - Document WebSocket message format
    - _Requirements: 6.1, 6.2, 6.3_

- [x] 8. Update shipment notification service to use new helpers




  - [x] 8.1 Integrate NotificationService in shipment-notifications


    - Import and use NotificationService for in-app notifications
    - Send WebSocket notifications when shipment status changes
    - Send notifications for delivery confirmations
    - _Requirements: 4.1, 4.2, 4.3_
  
  - [x] 8.2 Add notification triggers for key shipment events


    - Trigger notification when shipment is created
    - Trigger notification when status changes
    - Trigger notification when delivered
    - Include shipment data in notification payload
    - _Requirements: 4.1, 4.2, 4.4, 5.4_

- [x] 9. Fix TypeScript errors and build issues





  - [x] 9.1 Resolve api-client type inference issues


    - Fix "cannot be named without a reference" errors
    - Add proper type annotations where needed
    - Ensure Eden Treaty types are properly exported
    - _Requirements: 1.1, 1.2, 5.1, 5.2_
  
  - [x] 9.2 Fix notification plugin unused variable warnings


    - Remove or use dbSaveCallback parameter properly
    - Clean up any other linting warnings
    - _Requirements: 4.5_
  
  - [x] 9.3 Build all packages and verify no errors


    - Run `turbo build --filter=@workspace/notifications` to build notifications package
    - Run `turbo build --filter=@workspace/api-client` to build api-client package
    - Run `turbo build --filter=@workspace/ui` to build ui package
    - Run `turbo build --filter=api` to build api server
    - Verify no TypeScript or build errors in Turborepo output
    - _Requirements: 5.1, 5.2_
