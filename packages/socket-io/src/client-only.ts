/** @format */

// Client-only exports - safe for browser/Next.js
export * from './types';
export * from './client';

// Re-export Socket.IO client types for convenience
export type { Socket } from 'socket.io-client';
