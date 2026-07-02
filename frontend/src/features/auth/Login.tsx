import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { auth } from '../../firebase';
import { RecaptchaVerifier, signInWithPhoneNumber } from 'firebase/auth';
import { useAuthStore } from '../../store/authStore';
import api from '../../services/api';
import { Button, Card, CardContent, CardHeader, CardTitle, CardDescription, Input } from '../../components/ui';
import { Phone, Lock, Key, ArrowRight, ShieldCheck } from 'lucide-react';
import toast from 'react-hot-toast';

export default function Login() {
  const navigate = useNavigate();
  const setAuth = useAuthStore((state) => state.setAuth);
  
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [step, setStep] = useState(1); // 1: Enter Phone, 2: Enter OTP
  const [loading, setLoading] = useState(false);
  const [confirmationResult, setConfirmationResult] = useState<any>(null);

  // Initialize invisible Recaptcha Verifier on mount
  useEffect(() => {
    if (!(window as any).recaptchaVerifier) {
      try {
        (window as any).recaptchaVerifier = new RecaptchaVerifier(auth, 'recaptcha-container', {
          size: 'invisible',
          callback: () => {
            console.log('Firebase Recaptcha verified.');
          },
          'expired-callback': () => {
            toast.error('Recaptcha expired. Please request OTP again.');
          }
        });
      } catch (err) {
        console.error('Failed to initialize Firebase Recaptcha:', err);
      }
    }
    
    return () => {
      if ((window as any).recaptchaVerifier) {
        try {
          (window as any).recaptchaVerifier.clear();
          (window as any).recaptchaVerifier = null;
        } catch (e) {}
      }
    };
  }, []);

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!phone || phone.length < 10) {
      toast.error('Please enter a valid 10-digit mobile number');
      return;
    }
    
    setLoading(true);
    try {
      // Format number to international format, e.g. +91 for India
      const formattedPhone = `+91${phone}`;
      
      const appVerifier = (window as any).recaptchaVerifier;
      if (!appVerifier) {
        throw new Error('Recaptcha verifier was not initialized correctly.');
      }

      const confirmation = await signInWithPhoneNumber(auth, formattedPhone, appVerifier);
      setConfirmationResult(confirmation);
      toast.success('Firebase SMS verification code sent!');
      setStep(2);
    } catch (err: any) {
      console.error(err);
      toast.error(err.message || 'Firebase Phone Auth failed. Try using Quick Logins below.');
      
      // Fallback dev simulation trigger if Firebase verification fails or is blocked by SMS quota
      toast('Entering local simulated mode...', { icon: '⚙️' });
      try {
        const res = await api.post('/auth/login-phone', { phone });
        toast.success(res.data.message);
        setStep(2);
      } catch (e: any) {
        toast.error('Simulated fallback also failed.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!otp || otp.length < 6) {
      toast.error('Please enter the 6-digit OTP code');
      return;
    }
    
    setLoading(true);
    try {
      if (confirmationResult) {
        // 1. Confirm code with Firebase Phone Auth
        const credential = await confirmationResult.confirm(otp);
        console.log('Firebase verification success:', credential.user);
      }
      
      // 2. Exchange credentials with backend to retrieve MySQL User profile and JWT
      const res = await api.post('/auth/verify-otp', { phone, otp });
      setAuth(res.data.user, res.data.access_token, res.data.refresh_token);
      toast.success(`Logged in as ${res.data.user.name}`);
      navigate('/');
    } catch (err: any) {
      console.error(err);
      toast.error(err.response?.data?.detail || err.message || 'OTP verification failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  // Helper utility to quick-login with roles in development, bypassing Firebase SMS limits
  const handleQuickLogin = async (phoneNum: string) => {
    setLoading(true);
    try {
      // Call backend directly with standard test OTP code '123456'
      const res = await api.post('/auth/verify-otp', { phone: phoneNum, otp: '123456' });
      setAuth(res.data.user, res.data.access_token, res.data.refresh_token);
      toast.success(`Logged in as Demo ${res.data.user.role.name.toUpperCase()}`);
      navigate('/');
    } catch (err: any) {
      toast.error('Quick login failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen relative flex items-center justify-center bg-[#020617] overflow-hidden px-4">
      {/* Background glow effects */}
      <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-pink-500/10 rounded-full blur-3xl pulse-bg" />
      <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-violet-600/10 rounded-full blur-3xl pulse-bg" />

      {/* Invisible Recaptcha target element */}
      <div id="recaptcha-container"></div>

      <Card className="w-full max-w-md border border-white/10 z-10 shadow-glass">
        <CardHeader className="text-center pt-8">
          <div className="inline-flex items-center justify-center p-3.5 bg-gradient-to-tr from-pink-500/20 to-violet-600/20 text-pink-400 rounded-2xl mb-4 border border-pink-500/20">
            <ShieldCheck size={28} />
          </div>
          <CardTitle className="text-2xl font-bold tracking-tight">Foodi POS</CardTitle>
          <CardDescription>Premium Restaurant Management & Billing</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6 pb-8">
          {step === 1 ? (
            <form onSubmit={handleSendOtp} className="space-y-4">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-400">Mobile Number</label>
                <div className="relative">
                  <Phone size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500" />
                  <Input
                    className="pl-12"
                    placeholder="Enter phone number (e.g. 9876543210)"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))}
                    disabled={loading}
                    maxLength={10}
                  />
                </div>
              </div>
              <Button type="submit" className="w-full" disabled={loading}>
                {loading ? 'Sending SMS...' : 'Send OTP Verification'}
                {!loading && <ArrowRight size={16} className="ml-2" />}
              </Button>
            </form>
          ) : (
            <form onSubmit={handleVerifyOtp} className="space-y-4">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-400">Enter OTP Verification Code</label>
                <div className="relative">
                  <Key size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500" />
                  <Input
                    className="pl-12"
                    placeholder="Enter 6-digit OTP code"
                    value={otp}
                    onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                    disabled={loading}
                    maxLength={6}
                  />
                </div>
              </div>
              <Button type="submit" className="w-full" disabled={loading}>
                {loading ? 'Verifying OTP...' : 'Confirm Login'}
                {!loading && <Lock size={16} className="ml-2" />}
              </Button>
              <button
                type="button"
                className="w-full text-center text-xs text-slate-400 hover:text-slate-100 underline transition-colors"
                onClick={() => setStep(1)}
                disabled={loading}
              >
                Change mobile number
              </button>
            </form>
          )}

          {/* Quick Demo Access Options */}
          <div className="relative border-t border-white/5 pt-6 mt-4">
            <span className="absolute -top-3 left-1/2 -translate-x-1/2 px-3 bg-slate-900 text-slate-500 text-[10px] uppercase font-bold tracking-wider">
              Developer Demo Logins
            </span>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <button
                onClick={() => handleQuickLogin('9876543210')}
                className="p-2 bg-slate-900 hover:bg-slate-800 rounded-xl text-left border border-white/5 transition-all text-slate-300"
              >
                <div className="font-bold text-pink-400">Owner Role</div>
                <div className="text-[10px] text-slate-500">9876543210</div>
              </button>
              <button
                onClick={() => handleQuickLogin('9876543211')}
                className="p-2 bg-slate-900 hover:bg-slate-800 rounded-xl text-left border border-white/5 transition-all text-slate-300"
              >
                <div className="font-bold text-violet-400">Manager Role</div>
                <div className="text-[10px] text-slate-500">9876543211</div>
              </button>
              <button
                onClick={() => handleQuickLogin('9876543212')}
                className="p-2 bg-slate-900 hover:bg-slate-800 rounded-xl text-left border border-white/5 transition-all text-slate-300"
              >
                <div className="font-bold text-emerald-400">Cashier Role</div>
                <div className="text-[10px] text-slate-500">9876543212</div>
              </button>
              <button
                onClick={() => handleQuickLogin('9876543214')}
                className="p-2 bg-slate-900 hover:bg-slate-800 rounded-xl text-left border border-white/5 transition-all text-slate-300"
              >
                <div className="font-bold text-amber-400">Kitchen Role</div>
                <div className="text-[10px] text-slate-500">9876543214</div>
              </button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
