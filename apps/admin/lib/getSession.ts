/** @format */

import { headers, cookies } from 'next/headers';

const AUTH_API_URL =
  process.env.NEXT_PUBLIC_AUTH_URL || 'http://localhost:8000';

export interface User {
  id: string;
  email: string;
  name?: string;
  image?: string;
  role: 'admin' | 'moderator' | 'user';
  tenantId?: string;
  isActive: boolean;
  emailVerified: boolean;
  createdAt: Date;
  updatedAt: Date;
}

interface Session {
  id: string;
  userId: string;
  expiresAt: Date;
  token: string;
  ipAddress?: string;
  userAgent?: string;
}

interface SessionData {
  user: User;
  session: Session;
}

interface SessionResponse {
  data: SessionData | null;
  error: string | null;
}

export async function getServerSession(): Promise<SessionResponse> {
  try {
    const headersList = await headers();
    const cookieHeader = headersList.get('cookie') || '';

    if (!cookieHeader) {
      return { data: null, error: null };
    }

    const response = await fetch(`${AUTH_API_URL}/auth/get-session`, {
      method: 'GET',
      headers: {
        Cookie: cookieHeader,
        'Content-Type': 'application/json',
      },
      cache: 'no-store',
    });

    if (!response.ok) {
      const message =
        response.status === 401 ? 'Not authenticated' : 'Session fetch failed';
      return { data: null, error: message };
    }

    const sessionData = await response.json();
    return { data: sessionData, error: null };
  } catch (error) {
    console.error('Error getting server session:', error);
    return { data: null, error: 'Session retrieval failed' };
  }
}

export async function getUser(): Promise<User | null> {
  const session = await getServerSession();
  return session.data?.user || null;
}

export async function requireAuth(): Promise<SessionData> {
  const session = await getServerSession();
  if (!session.data?.user) throw new Error('Authentication required');
  return session.data;
}

export async function requireAdmin(): Promise<SessionData> {
  const session = await getServerSession();
  if (!session.data?.user) throw new Error('Authentication required');
  if (session.data.user.role !== 'admin')
    throw new Error('Admin access required');
  return session.data;
}

export async function isAuthenticated(): Promise<boolean> {
  const session = await getServerSession();
  return !!session.data?.user;
}
