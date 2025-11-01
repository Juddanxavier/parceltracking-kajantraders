/** @format */

'use client';

import { useState, useEffect } from 'react';
import { Button } from '@workspace/ui/components/button';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@workspace/ui/components/card';
import { Badge } from '@workspace/ui/components/badge';
import { testApiConnection } from '../lib/api-connection-test';
import { api } from '@workspace/api-client';

export function ApiConnectionDiagnostic() {
  const [testResults, setTestResults] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [apiData, setApiData] = useState<any>(null);

  const runDiagnostic = async () => {
    setIsLoading(true);
    try {
      console.log('🔍 Running API connection diagnostic...');

      // Test basic connections
      const connectionResults = await testApiConnection();

      // Test API client
      let apiClientResult = null;
      try {
        const response = await api.test.get();
        apiClientResult = {
          success: !!response.data,
          data: response.data,
          status: response.status || 200,
        };
      } catch (error) {
        apiClientResult = {
          success: false,
          error: error instanceof Error ? error.message : 'Unknown error',
        };
      }

      // Test leads endpoint
      let leadsResult = null;
      try {
        const response = await api.leads.get();
        leadsResult = {
          success: !!response.data?.success,
          count: response.data?.data?.length || 0,
          status: response.status || 200,
        };
      } catch (error) {
        leadsResult = {
          success: false,
          error: error instanceof Error ? error.message : 'Unknown error',
        };
      }

      const results = {
        ...connectionResults,
        apiClient: apiClientResult,
        leads: leadsResult,
        timestamp: new Date().toISOString(),
      };

      setTestResults(results);
      console.log('📊 Diagnostic results:', results);
    } catch (error) {
      console.error('❌ Diagnostic failed:', error);
      setTestResults({
        error: error instanceof Error ? error.message : 'Unknown error',
        timestamp: new Date().toISOString(),
      });
    } finally {
      setIsLoading(false);
    }
  };

  const testLeadsApi = async () => {
    try {
      const response = await api.leads.get();
      setApiData(response);
    } catch (error) {
      setApiData({
        error: error instanceof Error ? error.message : 'Unknown error',
      });
    }
  };

  useEffect(() => {
    // Run diagnostic on component mount
    runDiagnostic();
  }, []);

  return (
    <Card className='w-full max-w-4xl'>
      <CardHeader>
        <CardTitle className='flex items-center justify-between'>
          API Connection Diagnostic
          <Button onClick={runDiagnostic} disabled={isLoading} size='sm'>
            {isLoading ? 'Testing...' : 'Run Test'}
          </Button>
        </CardTitle>
      </CardHeader>
      <CardContent className='space-y-4'>
        {testResults && (
          <div className='space-y-4'>
            {/* Connection Status */}
            <div className='grid grid-cols-1 md:grid-cols-2 gap-4'>
              <div className='space-y-2'>
                <h4 className='font-medium'>Direct API (localhost:8000)</h4>
                <Badge
                  variant={testResults.directApi ? 'default' : 'destructive'}>
                  {testResults.directApi ? '✅ Connected' : '❌ Failed'}
                </Badge>
              </div>

              <div className='space-y-2'>
                <h4 className='font-medium'>Proxy API (/api)</h4>
                <Badge
                  variant={testResults.proxyApi ? 'default' : 'destructive'}>
                  {testResults.proxyApi ? '✅ Connected' : '❌ Failed'}
                </Badge>
              </div>
            </div>

            {/* API Client Status */}
            {testResults.apiClient && (
              <div className='space-y-2'>
                <h4 className='font-medium'>API Client Test</h4>
                <Badge
                  variant={
                    testResults.apiClient.success ? 'default' : 'destructive'
                  }>
                  {testResults.apiClient.success ? '✅ Working' : '❌ Failed'}
                </Badge>
                {testResults.apiClient.error && (
                  <p className='text-sm text-red-600'>
                    Error: {testResults.apiClient.error}
                  </p>
                )}
                {testResults.apiClient.data && (
                  <pre className='text-xs bg-gray-100 p-2 rounded'>
                    {JSON.stringify(testResults.apiClient.data, null, 2)}
                  </pre>
                )}
              </div>
            )}

            {/* Leads API Status */}
            {testResults.leads && (
              <div className='space-y-2'>
                <h4 className='font-medium'>Leads API Test</h4>
                <Badge
                  variant={
                    testResults.leads.success ? 'default' : 'destructive'
                  }>
                  {testResults.leads.success
                    ? `✅ ${testResults.leads.count} leads`
                    : '❌ Failed'}
                </Badge>
                {testResults.leads.error && (
                  <p className='text-sm text-red-600'>
                    Error: {testResults.leads.error}
                  </p>
                )}
              </div>
            )}

            {/* Error Details */}
            {testResults.error && (
              <div className='space-y-2'>
                <h4 className='font-medium text-red-600'>Error Details</h4>
                <p className='text-sm text-red-600'>{testResults.error}</p>
              </div>
            )}

            {/* Recommendations */}
            <div className='space-y-2'>
              <h4 className='font-medium'>Recommendations</h4>
              <ul className='text-sm space-y-1'>
                {!testResults.directApi && (
                  <li className='text-red-600'>
                    • Start the API server: cd apps/api && npm run dev
                  </li>
                )}
                {!testResults.proxyApi && testResults.directApi && (
                  <li className='text-yellow-600'>
                    • Check Next.js proxy configuration in next.config.mjs
                  </li>
                )}
                {testResults.apiClient && !testResults.apiClient.success && (
                  <li className='text-red-600'>
                    • API client configuration issue - check base URL
                  </li>
                )}
                {testResults.leads && !testResults.leads.success && (
                  <li className='text-red-600'>
                    • Leads API issue - check database connection and seeding
                  </li>
                )}
              </ul>
            </div>

            <div className='flex space-x-2'>
              <Button onClick={testLeadsApi} size='sm' variant='outline'>
                Test Leads API
              </Button>
            </div>

            {apiData && (
              <div className='space-y-2'>
                <h4 className='font-medium'>Leads API Response</h4>
                <pre className='text-xs bg-gray-100 p-2 rounded max-h-40 overflow-auto'>
                  {JSON.stringify(apiData, null, 2)}
                </pre>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
