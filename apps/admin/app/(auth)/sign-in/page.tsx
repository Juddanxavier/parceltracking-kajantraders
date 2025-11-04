/** @format */

'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@workspace/ui/components/button';
import { Input } from '@workspace/ui/components/input';
import { Label } from '@workspace/ui/components/label';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@workspace/ui/components/card';
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@workspace/ui/components/tabs';
import { Badge } from '@workspace/ui/components/badge';
import {
  IconMail,
  IconPhone,
  IconKey,
  IconArrowLeft,
} from '@tabler/icons-react';
import { auth } from '@/lib/auth';
import { toast } from 'sonner';

type AuthStep = 'credentials' | 'email-otp' | 'phone-otp';
type AuthMethod = 'email' | 'phone' | 'password';

export default function SignInPage() {
  const [authMethod, setAuthMethod] = useState<AuthMethod>('password');
  const [step, setStep] = useState<AuthStep>('credentials');
  const [loading, setLoading] = useState(false);
  const [countdown, setCountdown] = useState(0);

  // Form data
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [otp, setOtp] = useState('');

  const router = useRouter();

  const handlePasswordSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const result = await auth.signIn.email({
        email,
        password,
      });

      if (result.error) {
        toast.error('Sign in failed', {
          description: result.error.message || 'Invalid credentials',
        });
      } else {
        toast.success('Signed in successfully');
        router.push('/dashboard');
      }
    } catch (error) {
      console.error('Sign in error:', error);
      toast.error('Sign in failed', {
        description: 'An unexpected error occurred',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleSendEmailOTP = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      // Mock API call - replace with actual OTP sending
      await new Promise((resolve) => setTimeout(resolve, 1000));

      toast.success('OTP sent to your email');
      setStep('email-otp');
      startCountdown();
    } catch (error) {
      toast.error('Failed to send OTP');
    } finally {
      setLoading(false);
    }
  };

  const handleSendPhoneOTP = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      // Mock API call - replace with actual OTP sending
      await new Promise((resolve) => setTimeout(resolve, 1000));

      toast.success('OTP sent to your phone');
      setStep('phone-otp');
      startCountdown();
    } catch (error) {
      toast.error('Failed to send OTP');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOTP = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      // Mock API call - replace with actual OTP verification
      await new Promise((resolve) => setTimeout(resolve, 1000));

      if (otp === '123456') {
        // Mock OTP
        toast.success('OTP verified successfully');
        router.push('/dashboard');
      } else {
        toast.error('Invalid OTP', {
          description: 'Please check the code and try again',
        });
      }
    } catch (error) {
      toast.error('OTP verification failed');
    } finally {
      setLoading(false);
    }
  };

  const startCountdown = () => {
    setCountdown(60);
    const timer = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };

  const handleResendOTP = () => {
    if (step === 'email-otp') {
      handleSendEmailOTP({ preventDefault: () => {} } as React.FormEvent);
    } else if (step === 'phone-otp') {
      handleSendPhoneOTP({ preventDefault: () => {} } as React.FormEvent);
    }
  };

  const goBack = () => {
    setStep('credentials');
    setOtp('');
  };

  return (
    <div className='min-h-screen flex items-center justify-center bg-background py-12 px-4 sm:px-6 lg:px-8'>
      <div className='w-full max-w-md space-y-6'>
        {/* Header */}
        <div className='text-center space-y-2'>
          <div className='flex justify-center'>
            <div className='w-12 h-12 bg-primary rounded-lg flex items-center justify-center'>
              <IconKey className='w-6 h-6 text-primary-foreground' />
            </div>
          </div>
          <h1 className='text-3xl font-bold tracking-tight'>Welcome back</h1>
          <p className='text-muted-foreground'>Sign in to your admin account</p>
        </div>

        <Card className='shadow-lg border'>
          <CardHeader className='space-y-1 pb-4'>
            <CardTitle className='text-xl text-center'>Sign In</CardTitle>
            <CardDescription className='text-center'>
              Choose your preferred authentication method
            </CardDescription>
          </CardHeader>
          <CardContent className='space-y-6'>
            {step === 'credentials' ? (
              <Tabs
                value={authMethod}
                onValueChange={(value) => setAuthMethod(value as AuthMethod)}
                className='w-full'>
                <TabsList className='grid w-full grid-cols-3'>
                  <TabsTrigger value='password' className='text-xs'>
                    <IconKey className='w-4 h-4 mr-1' />
                    Password
                  </TabsTrigger>
                  <TabsTrigger value='email' className='text-xs'>
                    <IconMail className='w-4 h-4 mr-1' />
                    Email OTP
                  </TabsTrigger>
                  <TabsTrigger value='phone' className='text-xs'>
                    <IconPhone className='w-4 h-4 mr-1' />
                    Phone OTP
                  </TabsTrigger>
                </TabsList>

                <TabsContent value='password' className='space-y-4 mt-6'>
                  <form onSubmit={handlePasswordSignIn} className='space-y-4'>
                    <div className='space-y-2'>
                      <Label htmlFor='email-password'>Email Address</Label>
                      <Input
                        id='email-password'
                        type='email'
                        placeholder='Enter your email'
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        required
                        className='h-11'
                      />
                    </div>
                    <div className='space-y-2'>
                      <div className='flex items-center justify-between'>
                        <Label htmlFor='password'>Password</Label>
                        <Button
                          variant='link'
                          className='px-0 font-normal text-sm h-auto'
                          onClick={() =>
                            toast.info(
                              'Password reset functionality coming soon'
                            )
                          }>
                          Forgot password?
                        </Button>
                      </div>
                      <Input
                        id='password'
                        type='password'
                        placeholder='Enter your password'
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        required
                        className='h-11'
                      />
                    </div>
                    <Button
                      type='submit'
                      className='w-full h-11'
                      disabled={loading}>
                      {loading ? 'Signing in...' : 'Sign in'}
                    </Button>
                  </form>
                </TabsContent>

                <TabsContent value='email' className='space-y-4 mt-6'>
                  <form onSubmit={handleSendEmailOTP} className='space-y-4'>
                    <div className='space-y-2'>
                      <Label htmlFor='email'>Email Address</Label>
                      <Input
                        id='email'
                        type='email'
                        placeholder='Enter your email'
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        required
                        className='h-11'
                      />
                    </div>
                    <Button
                      type='submit'
                      className='w-full h-11'
                      disabled={loading}>
                      {loading ? 'Sending OTP...' : 'Send OTP'}
                    </Button>
                  </form>
                </TabsContent>

                <TabsContent value='phone' className='space-y-4 mt-6'>
                  <form onSubmit={handleSendPhoneOTP} className='space-y-4'>
                    <div className='space-y-2'>
                      <Label htmlFor='phone'>Phone Number</Label>
                      <Input
                        id='phone'
                        type='tel'
                        placeholder='+1 (555) 000-0000'
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        required
                        className='h-11'
                      />
                    </div>
                    <Button
                      type='submit'
                      className='w-full h-11'
                      disabled={loading}>
                      {loading ? 'Sending OTP...' : 'Send OTP'}
                    </Button>
                  </form>
                </TabsContent>
              </Tabs>
            ) : (
              // OTP Verification Step
              <div className='space-y-6'>
                <div className='flex items-center gap-3'>
                  <Button
                    variant='ghost'
                    size='sm'
                    onClick={goBack}
                    className='p-2'>
                    <IconArrowLeft className='w-4 h-4' />
                  </Button>
                  <div>
                    <h3 className='font-semibold'>Verify OTP</h3>
                    <p className='text-sm text-muted-foreground'>
                      Enter the code sent to{' '}
                      {step === 'email-otp' ? email : phone}
                    </p>
                  </div>
                </div>

                <form onSubmit={handleVerifyOTP} className='space-y-4'>
                  <div className='space-y-2'>
                    <Label htmlFor='otp'>Verification Code</Label>
                    <Input
                      id='otp'
                      type='text'
                      placeholder='Enter 6-digit code'
                      value={otp}
                      onChange={(e) =>
                        setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))
                      }
                      maxLength={6}
                      className='h-11 text-center text-lg tracking-widest'
                      required
                    />
                  </div>

                  <Button
                    type='submit'
                    className='w-full h-11'
                    disabled={loading || otp.length !== 6}>
                    {loading ? 'Verifying...' : 'Verify & Sign In'}
                  </Button>
                </form>

                <div className='text-center'>
                  {countdown > 0 ? (
                    <p className='text-sm text-muted-foreground'>
                      Resend code in {countdown}s
                    </p>
                  ) : (
                    <Button
                      variant='ghost'
                      onClick={handleResendOTP}
                      disabled={loading}
                      className='text-sm'>
                      Resend OTP
                    </Button>
                  )}
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        <div className='text-center'>
          <Badge variant='secondary' className='text-xs'>
            Admin Access Only
          </Badge>
        </div>
      </div>
    </div>
  );
}
