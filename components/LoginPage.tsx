import React, { useState, useEffect } from 'react';
import { TickupLogoIcon } from './Icons';
import axios from 'axios';
import { 
  useSendPhoneVerificationOtpCodeMutation, 
  useVerifyPhoneVerificationOtpCodeMutation,
  signupUserMutation,
  login
} from '../services/api/auth';

interface LoginPageProps {
  onLoginSuccess: () => void;
  error: string;
  isLoading: boolean;
}

type AuthStep = 'email' | 'otp' | 'signup';

const LoginPage: React.FC<LoginPageProps> = ({ onLoginSuccess, error, isLoading }) => {
  const [step, setStep] = useState<AuthStep>('email');
  const [email, setEmail] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [localError, setLocalError] = useState('');
  const [shortTermToken, setShortTermToken] = useState<string | null>(null);

  const sendOtpMutation = useSendPhoneVerificationOtpCodeMutation();
  const verifyOtpMutation = useVerifyPhoneVerificationOtpCodeMutation();
  const [isSigningUp, setIsSigningUp] = useState(false);

  useEffect(() => {
    setLocalError(error);
  }, [error]);

  useEffect(() => {
    const storedEmail = localStorage.getItem('tickup_email');
    if (storedEmail) {
      setEmail(storedEmail);
    }
  }, []);

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError('');
    
    if (!email) {
      setLocalError('لطفا ایمیل خود را وارد کنید');
      return;
    }

    try {
      await sendOtpMutation.mutateAsync({
        data: { phone: email } // API uses 'phone' field but it's actually email
      });
      setStep('otp');
      localStorage.setItem('tickup_email', email);
    } catch (err: any) {
      setLocalError(err?.response?.data?.message || 'خطا در ارسال کد تأیید');
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError('');

    if (!otpCode) {
      setLocalError('لطفا کد تأیید را وارد کنید');
      return;
    }

    try {
      const response = await verifyOtpMutation.mutateAsync({
        data: { phone: email, code: otpCode }
      });
      
      const verifyData = response.data;
      
      if (verifyData?.isLoggedIn && verifyData?.shortTermAccessToken) {
        // User is already logged in, call login endpoint
        setShortTermToken(verifyData.shortTermAccessToken);
        await handleLogin(verifyData.shortTermAccessToken);
      } else if (verifyData?.shortTermAccessToken) {
        // User needs to sign up
        setShortTermToken(verifyData.shortTermAccessToken);
        setStep('signup');
      } else {
        setLocalError('کد تأیید نامعتبر است');
      }
    } catch (err: any) {
      setLocalError(err?.response?.data?.message || 'کد تأیید نامعتبر است');
    }
  };

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError('');

    if (!firstName || !lastName) {
      setLocalError('لطفا نام و نام خانوادگی را وارد کنید');
      return;
    }

    if (!shortTermToken) {
      setLocalError('خطا در احراز هویت');
      return;
    }

    try {
      setIsSigningUp(true);
      await signupUserMutation(
        { firstName, lastName },
        {
          headers: {
            Authorization: `Bearer ${shortTermToken}`
          }
        }
      );
      
      // After successful signup, call login
      await handleLogin(shortTermToken);
    } catch (err: any) {
      setLocalError(err?.response?.data?.message || 'خطا در ثبت نام');
    } finally {
      setIsSigningUp(false);
    }
  };

  const handleLogin = async (token: string) => {
    try {
      const response = await login({
        headers: {
          Authorization: `Bearer ${token}`
        }
      });

      const loginData = response.data;
      if (loginData?.access_token) {
        localStorage.setItem('tickup_access_token', loginData.access_token);
        onLoginSuccess();
      } else {
        setLocalError('خطا در ورود به سیستم');
      }
    } catch (err: any) {
      setLocalError(err?.response?.data?.message || 'خطا در ورود به سیستم');
    }
  };

  const isLoadingStep = 
    sendOtpMutation.isPending || 
    verifyOtpMutation.isPending || 
    isSigningUp || 
    isLoading;

  return (
    <>
      <div className="min-h-screen flex items-center justify-center bg-white dark:bg-slate-900 px-4 text-right" dir="rtl">
        <div className="max-w-sm w-full">
          <div className="text-center mb-8">
            <TickupLogoIcon className="w-16 h-16 mx-auto" />
            <h1 className="text-4xl font-bold text-brand-text dark:text-slate-100 mt-4">
              tickup
            </h1>
            <p className="text-brand-subtext dark:text-slate-400 mt-2">
              {step === 'email' && 'به فضای کاری خود وارد شوید'}
              {step === 'otp' && 'کد تأیید ارسال شده را وارد کنید'}
              {step === 'signup' && 'اطلاعات خود را تکمیل کنید'}
            </p>
          </div>

          {/* Email Step */}
          {step === 'email' && (
            <form onSubmit={handleSendOtp} className="space-y-4">
              <div>
                <label htmlFor="email" className="block text-sm font-medium text-brand-subtext sr-only">
                  ایمیل
                </label>
                <div className="mt-1">
                  <input
                    id="email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="ایمیل"
                    className="appearance-none block w-full px-3 py-2 bg-gray-50 border border-gray-300 rounded-lg placeholder-gray-400 focus:outline-none focus:ring-brand-primary focus:border-brand-primary sm:text-sm dark:bg-slate-800 dark:border-slate-600 dark:text-slate-200 dark:placeholder-slate-400"
                  />
                </div>
              </div>

              {localError && <p className="text-sm text-red-600 text-center">{localError}</p>}

              <div>
                <button
                  type="submit"
                  disabled={isLoadingStep}
                  className="w-full flex justify-center py-2.5 px-4 border border-transparent rounded-lg shadow-sm text-sm font-semibold text-white bg-brand-primary hover:bg-blue-600 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-brand-primary transition-colors disabled:bg-gray-400"
                >
                  {isLoadingStep ? 'در حال ارسال...' : 'ارسال کد تأیید'}
                </button>
              </div>
            </form>
          )}

          {/* OTP Step */}
          {step === 'otp' && (
            <form onSubmit={handleVerifyOtp} className="space-y-4">
              <div>
                <label htmlFor="otp" className="block text-sm font-medium text-brand-subtext sr-only">
                  کد تأیید
                </label>
                <div className="mt-1">
                  <input
                    id="otp"
                    name="otp"
                    type="text"
                    required
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value)}
                    placeholder="کد تأیید"
                    className="appearance-none block w-full px-3 py-2 bg-gray-50 border border-gray-300 rounded-lg placeholder-gray-400 focus:outline-none focus:ring-brand-primary focus:border-brand-primary sm:text-sm dark:bg-slate-800 dark:border-slate-600 dark:text-slate-200 dark:placeholder-slate-400"
                  />
                </div>
              </div>

              {localError && <p className="text-sm text-red-600 text-center">{localError}</p>}

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setStep('email');
                    setOtpCode('');
                    setLocalError('');
                  }}
                  className="flex-1 flex justify-center py-2.5 px-4 border border-gray-300 rounded-lg shadow-sm text-sm font-semibold text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-brand-primary transition-colors dark:bg-slate-800 dark:text-slate-200 dark:border-slate-600 dark:hover:bg-slate-700"
                >
                  بازگشت
                </button>
                <button
                  type="submit"
                  disabled={isLoadingStep}
                  className="flex-1 flex justify-center py-2.5 px-4 border border-transparent rounded-lg shadow-sm text-sm font-semibold text-white bg-brand-primary hover:bg-blue-600 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-brand-primary transition-colors disabled:bg-gray-400"
                >
                  {isLoadingStep ? 'در حال بررسی...' : 'تأیید'}
                </button>
              </div>
            </form>
          )}

          {/* Signup Step */}
          {step === 'signup' && (
            <form onSubmit={handleSignup} className="space-y-4">
              <div>
                <label htmlFor="firstName" className="block text-sm font-medium text-brand-subtext sr-only">
                  نام
                </label>
                <div className="mt-1">
                  <input
                    id="firstName"
                    name="firstName"
                    type="text"
                    required
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    placeholder="نام"
                    className="appearance-none block w-full px-3 py-2 bg-gray-50 border border-gray-300 rounded-lg placeholder-gray-400 focus:outline-none focus:ring-brand-primary focus:border-brand-primary sm:text-sm dark:bg-slate-800 dark:border-slate-600 dark:text-slate-200 dark:placeholder-slate-400"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="lastName" className="block text-sm font-medium text-brand-subtext sr-only">
                  نام خانوادگی
                </label>
                <div className="mt-1">
                  <input
                    id="lastName"
                    name="lastName"
                    type="text"
                    required
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    placeholder="نام خانوادگی"
                    className="appearance-none block w-full px-3 py-2 bg-gray-50 border border-gray-300 rounded-lg placeholder-gray-400 focus:outline-none focus:ring-brand-primary focus:border-brand-primary sm:text-sm dark:bg-slate-800 dark:border-slate-600 dark:text-slate-200 dark:placeholder-slate-400"
                  />
                </div>
              </div>

              {localError && <p className="text-sm text-red-600 text-center">{localError}</p>}

              <div>
                <button
                  type="submit"
                  disabled={isLoadingStep}
                  className="w-full flex justify-center py-2.5 px-4 border border-transparent rounded-lg shadow-sm text-sm font-semibold text-white bg-brand-primary hover:bg-blue-600 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-brand-primary transition-colors disabled:bg-gray-400"
                >
                  {isLoadingStep ? 'در حال ثبت نام...' : 'ثبت نام و ورود'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </>
  );
};

export default LoginPage;