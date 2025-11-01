
/** @format */

import Link from 'next/link';
import { Button } from '@workspace/ui/components/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@workspace/ui/components/card';
import { AlertCircle } from 'lucide-react';

export default function UnauthorizedPage() {
  return (
    <div className="flex h-screen w-screen items-center justify-center p-4">
      <Card className="max-w-md w-full shadow-lg">
        <CardHeader className="flex flex-col items-center gap-2">
          <AlertCircle className="h-12 w-12 text-red-500" />
          <CardTitle className="text-center text-2xl font-semibold">
            Access Denied
          </CardTitle>
        </CardHeader>
        <CardContent className="text-center space-y-4">
          <CardDescription>
            You do not have permission to view this page. Please contact your administrator if you believe this is an error.
          </CardDescription>
          <Link href="/sign-in">
            <Button variant="default" className="w-full">
              Go to Sign In
            </Button>
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}
