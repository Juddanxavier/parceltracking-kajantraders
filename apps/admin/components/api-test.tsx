/** @format */

'use client';

import { useState } from 'react';
import { Button } from '@workspace/ui/components/button';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@workspace/ui/components/card';
import { api } from '@workspace/api-client';

export function ApiTest() {
  const [testResult, setTestResult] = useState<string>('');
  const [loading, setLoading] = useState(false);

  const testConnection = async () => {
    setLoading(true);
    setTestResult('Testing...');

    try {
      console.log('Testing API connection...');
      const response = await api.test.get();
      console.log('Test response:', response);

      if (response.data) {
        setTestResult(`✅ Success: ${JSON.stringify(response.data)}`);
      } else {
        setTestResult(
          `❌ Failed: ${response.status} - ${JSON.stringify(response.error)}`
        );
      }
    } catch (error) {
      console.error('Test error:', error);
      setTestResult(
        `❌ Error: ${error instanceof Error ? error.message : 'Unknown error'}`
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card className='w-full max-w-md'>
      <CardHeader>
        <CardTitle>API Connection Test</CardTitle>
      </CardHeader>
      <CardContent className='space-y-4'>
        <Button onClick={testConnection} disabled={loading} className='w-full'>
          {loading ? 'Testing...' : 'Test API Connection'}
        </Button>
        {testResult && (
          <div className='p-3 bg-muted rounded-md'>
            <pre className='text-sm whitespace-pre-wrap'>{testResult}</pre>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
