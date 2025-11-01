/** @format */

// API Connection Test Utility

export async function testApiConnection() {
  const results = {
    directApi: false,
    proxyApi: false,
    error: null as string | null,
  };

  try {
    // Test 1: Direct API connection (localhost:8000)
    console.log('🧪 Testing direct API connection...');
    try {
      const directResponse = await fetch('http://localhost:8000/test', {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      if (directResponse.ok) {
        const data = await directResponse.json();
        console.log('✅ Direct API connection successful:', data);
        results.directApi = true;
      } else {
        console.log('❌ Direct API connection failed:', directResponse.status);
      }
    } catch (error) {
      console.log('❌ Direct API connection error:', error);
    }

    // Test 2: Proxy API connection (/api)
    console.log('🧪 Testing proxy API connection...');
    try {
      const proxyResponse = await fetch('/api/test', {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      if (proxyResponse.ok) {
        const data = await proxyResponse.json();
        console.log('✅ Proxy API connection successful:', data);
        results.proxyApi = true;
      } else {
        console.log('❌ Proxy API connection failed:', proxyResponse.status);
      }
    } catch (error) {
      console.log('❌ Proxy API connection error:', error);
      results.error = error instanceof Error ? error.message : 'Unknown error';
    }

    return results;
  } catch (error) {
    results.error = error instanceof Error ? error.message : 'Unknown error';
    return results;
  }
}

export function getApiBaseUrl() {
  if (typeof window !== 'undefined') {
    // In browser, check if we should use proxy or direct connection
    const isDevelopment = window.location.hostname === 'localhost';

    if (isDevelopment) {
      // In development, use the Next.js proxy
      return `${window.location.origin}/api`;
    } else {
      // In production, use the API_BASE_URL environment variable or default
      return (
        process.env.NEXT_PUBLIC_API_BASE_URL || `${window.location.origin}/api`
      );
    }
  }

  // Server-side, use direct API URL
  return process.env.API_BASE_URL || 'http://localhost:8000';
}

export async function validateApiBaseUrl(baseUrl: string): Promise<boolean> {
  try {
    const response = await fetch(`${baseUrl}/test`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
      },
    });

    return response.ok;
  } catch (error) {
    console.error('API validation failed:', error);
    return false;
  }
}
