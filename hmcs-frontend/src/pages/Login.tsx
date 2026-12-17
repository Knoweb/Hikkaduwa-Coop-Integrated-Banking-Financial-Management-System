import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import { Lock, User, Loader2, Eye, EyeOff, Smartphone, Mail, Shield, ChevronRight } from 'lucide-react';
import * as AuthService from '../services/auth.service';
import logo from '../assets/logo.jpg';
import { useLanguage } from '../context/LanguageContext';


export default function Login() {
  const { t } = useLanguage();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [loadingMethod, setLoadingMethod] = useState('');
  const [error, setError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [captchaNum1, setCaptchaNum1] = useState(0);
  const [captchaNum2, setCaptchaNum2] = useState(0);
  const [captchaInput, setCaptchaInput] = useState('');
  const [showOtpModal, setShowOtpModal] = useState(false);
  const [otpValue, setOtpValue] = useState('');
  const [tempToken, setTempToken] = useState('');
  const [otpError, setOtpError] = useState('');
  const [mfaType, setMfaType] = useState('');
  const [showSetupMfaModal, setShowSetupMfaModal] = useState(false);
  const [setupQrCode, setSetupQrCode] = useState('');
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [lockoutRemaining, setLockoutRemaining] = useState<number | null>(null);
  const [resendCooldown, setResendCooldown] = useState(0);
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    if (lockoutRemaining === null || lockoutRemaining <= 0) return;
    
    const interval = setInterval(() => {
      setLockoutRemaining(prev => (prev !== null && prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(interval);
  }, [lockoutRemaining]);

  useEffect(() => {
    if (resendCooldown > 0) {
      const timer = setTimeout(() => setResendCooldown(resendCooldown - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [resendCooldown]);

  const generateCaptcha = () => {
    setCaptchaNum1(Math.floor(Math.random() * 10) + 1);
    setCaptchaNum2(Math.floor(Math.random() * 10) + 1);
    setCaptchaInput('');
  };

  useEffect(() => {
    generateCaptcha();
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    if (params.get('expired') === 'true') {
      setError('Your session has expired. Please log in again.');
      window.history.replaceState({}, '', '/login');
    }
  }, [location]);

  const redirectBasedOnRole = (role: string) => {
    if (role === 'ORGANIZATION_ADMIN' || role === 'PLATFORM_ADMIN' || role === 'FED_ADMIN' || role === 'AUDITOR') {
      navigate('/dashboard');
    } else if (role === 'BRANCH_MANAGER') {
      navigate('/branch/dashboard');
    } else if (role === 'BANK_SERVICE_MANAGER') {
      navigate('/bsm/dashboard');
    } else if (role === 'LOAN_COMMITTEE') {
      navigate('/committee/dashboard');
    } else if (role === 'FIELD_OFFICER') {
      navigate('/officer/dashboard');
    } else if (role === 'TELLER') {
      navigate('/teller/dashboard');
    } else if (role === 'VALUER') {
      navigate('/valuer/dashboard');
    } else if (role === 'SENIOR_OFFICER') {
      navigate('/cs/dashboard');
    } else {
      navigate('/branch/dashboard');
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // Only validate CAPTCHA if it's shown (failedAttempts >= 3)
    if (failedAttempts >= 3 && parseInt(captchaInput) !== captchaNum1 + captchaNum2) {
      setError('ආරක්ෂිත තහවුරුව වැරදියි. (Invalid CAPTCHA)');
      generateCaptcha();
      setCaptchaInput('');
      return;
    }

    setLoading(true);

    try {
      const response = await AuthService.login(username, password);
      
      // Clear any previous session state to prevent tab leakage between different users
      sessionStorage.clear();
      
      if (response.requireOtp) {
        setTempToken(response.tempToken);
        setMfaType(response.mfaType);
        if (response.mfaType === 'CHOOSE_METHOD' || response.mfaType === 'PENDING_SETUP' || response.mfaType === 'ENABLED') {
          setShowSetupMfaModal(true);
        } else {
          setShowOtpModal(true);
        }
        setLoading(false);
        return;
      }
      
      redirectBasedOnRole(response.role);
    } catch (err: any) {
      const errorData = err.response?.data;
      setError(
        (typeof errorData === 'string' ? errorData : errorData?.message) || 'පිවිසීම අසාර්ථකයි. කරුණාකර ඔබගේ පරිශීලක නාමය සහ මුරපදය පරීක්ෂා කරන්න.'
      );
      if (errorData?.lockoutRemainingSeconds) {
        setLockoutRemaining(errorData.lockoutRemainingSeconds);
      }
      setFailedAttempts(prev => prev + 1);
      generateCaptcha();
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (loading || otpValue.length < 6) return;
    
    setOtpError('');
    setLoading(true);
    try {
      const response = await AuthService.verifyOtp(tempToken, otpValue);
      setShowOtpModal(false);
      setShowSetupMfaModal(false);
      redirectBasedOnRole(response.role);
    } catch (err: any) {
      const errorData = err.response?.data;
      setOtpError((typeof errorData === 'string' ? errorData : errorData?.message) || 'Invalid Code');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (otpValue.length === 6 && (showOtpModal || showSetupMfaModal)) {
      handleVerifyOtp();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [otpValue]);

  const handleSetupMfa = async (method: string) => {
    setLoading(true);
    setLoadingMethod(method);
    try {
      const response = await AuthService.setupMfa(tempToken, method);
      if (method === 'TOTP') {
        if (response.status === 'SETUP_REQUIRED') {
          setSetupQrCode(response.totpSecret);
        } else {
          setShowSetupMfaModal(false);
          setMfaType('TOTP');
          setShowOtpModal(true);
        }
      } else {
        setShowSetupMfaModal(false);
        setMfaType('EMAIL');
        setShowOtpModal(true);
        setResendCooldown(60);
      }
    } catch (err: any) {
      const errorData = err.response?.data;
      setError((typeof errorData === 'string' ? errorData : errorData?.message) || 'MFA setup failed');
      setShowSetupMfaModal(false);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div 
      className="min-h-screen flex flex-col items-center justify-center p-4 bg-cover bg-center bg-no-repeat relative overflow-hidden"
      style={{ backgroundImage: "url('/images/banking_bg.png?v=4')" }}
    >
      {/* Soft Frosted Overlay matching Co-op ERP */}
      <div className="absolute inset-0 bg-gradient-to-br from-[#780B46]/25 via-slate-900/20 to-[#343194]/30 backdrop-blur-[3px]"></div>
      
      {/* Decorative Co-op Glows */}
      <div className="absolute top-1/3 left-1/3 -translate-x-1/2 -translate-y-1/2 w-[520px] h-[520px] bg-[#930C53]/20 rounded-full filter blur-[110px] pointer-events-none"></div>
      <div className="absolute bottom-1/4 right-1/4 w-[480px] h-[480px] bg-[#343194]/20 rounded-full filter blur-[110px] pointer-events-none"></div>

      <div className="relative z-10 w-full max-w-[430px] my-auto">
        {/* Frosted White Glass Card */}
        <div className="backdrop-blur-2xl transform-gpu bg-white/92 border border-white/80 p-8 sm:p-9 rounded-[2rem] shadow-[0_24px_60px_rgba(30,10,45,0.22)] flex flex-col items-center">
          
          {/* Logo Section */}
          <div className="relative mb-4 group">
            <div className="w-16 h-16 bg-white p-1 rounded-full border border-[#EBDCE5] shadow-md flex items-center justify-center">
              <img src={logo} alt="HMCS Logo" className="w-full h-full object-cover rounded-full" />
            </div>
          </div>
          
          <div className="text-center mb-5 pb-5 border-b border-slate-200/80 w-full">
            <h1 className="text-2xl font-extrabold tracking-tight leading-tight">
              <span className="text-[#880E4F]">{t(`සමුපකාර බැංකු පද්ධතිය`)}</span>
              <span className="block text-lg font-extrabold coop-text-gradient mt-0.5">Cooperative Banking System</span>
            </h1>
            <p className="text-slate-500 text-xs font-medium mt-1.5">{t(`සුරක්ෂිත පිවිසුම / Secure Login`)}</p>
          </div>

          <div className="text-center mb-5 w-full">
            <h2 className="text-xl font-bold text-slate-900">Welcome Back</h2>
            <p className="text-xs text-slate-500 mt-0.5">Sign in to access your account</p>
          </div>

          {lockoutRemaining !== null && lockoutRemaining > 0 && (
            <div className="w-full mb-5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm text-center font-medium">
              ගිණුම තාවකාලිකව අගුළු දමා ඇත.<br/>නැවත උත්සාහ කිරීමට පෙර <span className="font-bold text-lg">{Math.floor(lockoutRemaining / 60)}:{String(lockoutRemaining % 60).padStart(2, '0')}</span> ක් රැඳී සිටින්න.
            </div>
          )}
          {error && (!lockoutRemaining || lockoutRemaining <= 0) && (
            <div className="w-full mb-5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm text-center font-medium">
              {error}
            </div>
          )}

          <form onSubmit={handleLogin} className="w-full space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700 ml-0.5 block">{t(`පරිශීලක නාමය (Username)`)}</label>
              <div className="relative group">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#880E4F] group-focus-within:text-[#343194] transition-colors">
                  <User size={18} />
                </div>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  required
                  className="w-full pl-11 pr-4 py-3 bg-white border border-slate-300 rounded-xl text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#880E4F]/20 focus:border-[#880E4F] transition-all font-medium shadow-sm"
                  placeholder={t(`Enter Username / පරිශීලක නාමය`)}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700 ml-0.5 block">{t(`මුරපදය (Password)`)}</label>
              <div className="relative group">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#880E4F] group-focus-within:text-[#343194] transition-colors">
                  <Lock size={18} />
                </div>
                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className="w-full pl-11 pr-12 py-3 bg-white border border-slate-300 rounded-xl text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#880E4F]/20 focus:border-[#880E4F] transition-all font-medium shadow-sm"
                  placeholder="••••••••"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#880E4F] transition-colors"
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            {failedAttempts >= 3 && (
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700">ආරක්ෂිත තහවුරුව (SECURITY CHECK)</label>
                <div className="flex gap-3">
                  <div className="flex-1 bg-[#FDF2F8] border border-[#EBDCE5] rounded-xl flex items-center justify-center font-bold text-[#880E4F] text-lg tracking-wider">
                    {captchaNum1} + {captchaNum2} =
                  </div>
                  <input
                    type="number"
                    value={captchaInput}
                    onChange={(e) => setCaptchaInput(e.target.value)}
                    required
                    className="flex-1 px-4 py-2.5 bg-white border border-slate-300 rounded-xl text-slate-800 text-center font-bold text-lg focus:outline-none focus:ring-2 focus:ring-[#880E4F]/20 focus:border-[#880E4F]"
                    placeholder="?"
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="relative w-full py-3.5 px-4 mt-2 coop-gradient-primary text-white font-semibold rounded-xl shadow-[0_8px_20px_rgba(136,14,79,0.28)] hover:shadow-[0_10px_24px_rgba(52,49,148,0.35)] focus:outline-none focus:ring-2 focus:ring-[#880E4F]/40 focus:ring-offset-2 transition-all disabled:opacity-70 disabled:cursor-not-allowed overflow-hidden group"
            >
              <div className="flex items-center justify-center gap-2 relative z-10">
                {loading ? (
                  <>
                    <Loader2 size={18} className="animate-spin" />
                    <span>{t(`තහවුරු කරමින්... / Authenticating...`)}</span>
                  </>
                ) : (
                  <span>{t(`පද්ධතියට ඇතුළු වන්න (Sign In)`)}</span>
                )}
              </div>
            </button>
          </form>

          <div className="mt-6 text-center space-y-1">
            <p className="text-slate-500 text-xs font-medium">{t(`සමුපකාර බැංකු පද්ධතිය / HMCS Bank`)}</p>
          </div>
        </div>
      </div>

      <div className="relative z-10 mt-6 text-center">
        <p className="text-white/95 text-xs font-medium drop-shadow-sm">© 2026 All Rights Reserved Knoweb (Pvt) Ltd</p>
      </div>
      
      {/* MFA Setup Modal */}
      {showSetupMfaModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/55 backdrop-blur-sm">
          <div className="bg-white border border-[#EBDCE5] rounded-[2rem] p-8 shadow-2xl w-full max-w-md transform transition-all animate-in fade-in zoom-in-95 duration-200 relative overflow-hidden">
            
            {/* Decorative Top Glow */}
            <div className="absolute -top-24 -left-24 w-48 h-48 bg-[#930C53]/10 rounded-full blur-[50px]"></div>
            <div className="absolute -bottom-24 -right-24 w-48 h-48 bg-[#343194]/10 rounded-full blur-[50px]"></div>

            <div className="relative z-10">
            {!setupQrCode ? (
              <>
                <div className="text-center mb-7">
                  <div className="w-16 h-16 bg-[#FDF2F8] border border-[#EBDCE5] rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-sm relative">
                    <Shield className="text-[#880E4F]" size={32} strokeWidth={1.75} />
                  </div>
                  <h3 className="font-bold text-slate-900 text-xl tracking-tight mb-1.5">
                    {t(`කරුණාකර පහතින් එක් ක්‍රමයක් තෝරන්න`)}
                  </h3>
                  <p className="text-slate-500 text-sm">
                    Please choose a Two-Factor Authentication method
                  </p>
                </div>
                
                <div className="grid grid-cols-1 gap-3.5 mb-2">
                  <button 
                    type="button"
                    onClick={() => handleSetupMfa('TOTP')}
                    disabled={loading}
                    className="flex items-center p-4 rounded-2xl border border-slate-200 bg-slate-50/70 hover:bg-[#FDF2F8]/60 hover:border-[#880E4F]/40 transition-all text-left group disabled:opacity-50 relative overflow-hidden"
                  >
                    <div className="w-12 h-12 bg-white rounded-xl flex items-center justify-center mr-4 border border-[#EBDCE5] shadow-sm transition-colors">
                      <Smartphone size={22} className="text-[#880E4F]" />
                    </div>
                    <div className="flex-1">
                      <h4 className="font-bold text-slate-800 text-sm mb-0.5 group-hover:text-[#880E4F] transition-colors">{t(`Authenticator App`)}</h4>
                      <p className="text-xs text-slate-500 leading-relaxed">
                        {t(`Google Authenticator හෝ Authy මගින් ආරක්ෂිතව පිවිසෙන්න.`)}<br/>
                        <span className="text-[10px] text-slate-400 mt-0.5 inline-block">Login securely using Google Authenticator or Authy.</span>
                      </p>
                    </div>
                    {loading && loadingMethod === 'TOTP' ? (
                      <Loader2 size={20} className="text-[#880E4F] animate-spin" />
                    ) : (
                      <ChevronRight size={20} className="text-slate-400 group-hover:text-[#880E4F] transition-colors transform group-hover:translate-x-1" />
                    )}
                  </button>
                  
                  <button 
                    type="button"
                    onClick={() => handleSetupMfa('EMAIL')}
                    disabled={loading}
                    className="flex items-center p-4 rounded-2xl border border-slate-200 bg-slate-50/70 hover:bg-[#F4F3FF]/80 hover:border-[#343194]/40 transition-all text-left group disabled:opacity-50 relative overflow-hidden"
                  >
                    <div className="w-12 h-12 bg-white rounded-xl flex items-center justify-center mr-4 border border-slate-200 shadow-sm transition-colors">
                      <Mail size={22} className="text-[#343194]" />
                    </div>
                    <div className="flex-1">
                      <h4 className="font-bold text-slate-800 text-sm mb-0.5 group-hover:text-[#343194] transition-colors">{t(`Email Verification`)}</h4>
                      <p className="text-xs text-slate-500 leading-relaxed">
                        {t(`ඔබගේ ලියාපදිංචි ඊමේල් ලිපිනයට කේතයක් ලබාගන්න.`)}<br/>
                        <span className="text-[10px] text-slate-400 mt-0.5 inline-block">Receive a verification code to your registered email address.</span>
                      </p>
                    </div>
                    {loading && loadingMethod === 'EMAIL' ? (
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-[#343194] font-medium">Please wait...</span>
                        <Loader2 size={20} className="text-[#343194] animate-spin" />
                      </div>
                    ) : (
                      <ChevronRight size={20} className="text-slate-400 group-hover:text-[#343194] transition-colors transform group-hover:translate-x-1" />
                    )}
                  </button>
                </div>
              </>
            ) : (
              <div className="text-center">
                <h3 className="font-bold text-slate-900 text-2xl tracking-tight mb-3">Setup Authenticator</h3>
                
                <div className="bg-[#FDF2F8] text-slate-700 text-xs text-left p-4 rounded-2xl border border-[#EBDCE5] mb-5 space-y-2.5">
                  <div>
                    <p className="font-bold text-sm text-[#880E4F]">1. Google Authenticator ඇප් එක විවෘත කරන්න.</p>
                    <p className="text-slate-500 mt-0.5">Open the Google Authenticator app on your phone.</p>
                  </div>
                  <div>
                    <p className="font-bold text-sm text-[#880E4F]">2. යට ඇති '+' ලකුණ ඔබා "Scan a QR code" තෝරන්න.</p>
                    <p className="text-slate-500 mt-0.5">Tap the '+' icon at the bottom and select "Scan a QR code".</p>
                  </div>
                </div>
                
                <div className="bg-white p-4 rounded-2xl inline-block border border-[#EBDCE5] mb-5 shadow-md">
                  <QRCodeSVG 
                    value={`otpauth://totp/HMCS:${username}?secret=${setupQrCode}&issuer=HMCS_Bank`} 
                    size={190} 
                  />
                </div>
                
                <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 mb-6 text-center flex flex-col items-center justify-center">
                   <span className="text-[10px] uppercase tracking-widest text-slate-400 font-bold mb-1">Secret Key</span>
                   <span className="font-mono text-slate-700 text-sm tracking-wider select-all">{setupQrCode}</span>
                </div>
                
                <form onSubmit={handleVerifyOtp} className="space-y-4">
                  {otpError && (
                    <div className="w-full mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm text-center font-semibold">
                      {otpError}
                    </div>
                  )}
                  <div>
                    <input
                      type="text"
                      value={otpValue}
                      onChange={(e) => setOtpValue(e.target.value)}
                      required
                      className="w-full text-center text-3xl tracking-[0.5em] px-4 py-3 bg-white border border-slate-300 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#880E4F]/25 focus:border-[#880E4F] transition-all font-mono shadow-sm mb-2"
                      placeholder="------"
                      maxLength={6}
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={loading || otpValue.length < 6}
                    className="w-full py-3.5 px-4 coop-gradient-primary text-white font-semibold rounded-xl shadow-md hover:shadow-lg transition-all focus:outline-none focus:ring-2 focus:ring-[#880E4F]/40 disabled:opacity-50 disabled:cursor-not-allowed flex justify-center items-center gap-2"
                  >
                    {loading ? <Loader2 size={18} className="animate-spin" /> : <span>Verify & Finish Setup</span>}
                  </button>
                </form>
              </div>
            )}
            </div>
          </div>
        </div>
      )}

      {/* OTP Verification Modal */}
      {showOtpModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/55 backdrop-blur-sm">
          <div className="bg-white border border-[#EBDCE5] rounded-[2rem] p-8 shadow-2xl w-full max-w-sm transform transition-all animate-in fade-in zoom-in-95 duration-200 relative overflow-hidden">
            
            {/* Decorative Top Glow */}
            <div className="absolute -top-24 -left-24 w-48 h-48 bg-[#930C53]/10 rounded-full blur-[50px]"></div>
            <div className="absolute -bottom-24 -right-24 w-48 h-48 bg-[#343194]/10 rounded-full blur-[50px]"></div>

            <div className="relative z-10">
              <div className="text-center mb-6">
                <div className="w-16 h-16 bg-[#FDF2F8] border border-[#EBDCE5] rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-sm">
                  <Lock className="text-[#880E4F]" size={30} strokeWidth={1.75} />
                </div>
                <h3 className="font-bold text-slate-900 text-2xl tracking-tight mb-1.5">Two-Factor Auth</h3>
                <p className="text-slate-500 text-sm">
                  {mfaType === 'EMAIL' ? 'Please enter the verification code sent to your email.' : 'Please enter the 6-digit code from your Authenticator app.'}
                </p>
              </div>
              
              {otpError && (
                <div className="w-full mb-5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm text-center font-semibold">
                  {otpError}
                </div>
              )}
              
              <form onSubmit={handleVerifyOtp} className="space-y-5">
                <div>
                  <label className="text-[11px] font-bold text-slate-500 uppercase tracking-widest mb-2 block ml-1">Verification Code</label>
                  <input
                    type="text"
                    value={otpValue}
                    onChange={(e) => setOtpValue(e.target.value)}
                    required
                    className="w-full text-center text-3xl tracking-[0.5em] px-4 py-3.5 bg-white border border-slate-300 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#880E4F]/25 focus:border-[#880E4F] transition-all font-mono shadow-sm"
                    placeholder="------"
                    maxLength={6}
                  />
                  {mfaType === 'EMAIL' && (
                    <div className="flex justify-center mt-3 mb-1">
                      <button 
                        type="button" 
                        onClick={() => handleSetupMfa('EMAIL')} 
                        disabled={resendCooldown > 0}
                        className={`text-sm font-semibold flex flex-col items-center gap-0.5 transition-colors px-4 py-2 rounded-xl ${resendCooldown > 0 ? 'text-slate-400 cursor-not-allowed' : 'text-[#880E4F] hover:bg-[#FDF2F8]'}`}
                      >
                        <span>{resendCooldown > 0 ? `Resend in ${resendCooldown}s` : 'Send Code Again'}</span>
                        {resendCooldown === 0 && <span className="text-[10px] text-slate-500 font-normal">නැවත කේතය යවන්න</span>}
                      </button>
                    </div>
                  )}
                </div>
                
                <div className="flex gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => { setShowOtpModal(false); setTempToken(''); setOtpValue(''); }}
                    className="w-1/3 py-3.5 px-4 bg-slate-100 hover:bg-slate-200 border border-slate-200 text-slate-700 font-semibold rounded-xl transition-all"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={loading || otpValue.length < 6}
                    className="flex-1 py-3.5 px-4 coop-gradient-primary text-white font-semibold rounded-xl shadow-md hover:shadow-lg transition-all focus:outline-none focus:ring-2 focus:ring-[#880E4F]/40 disabled:opacity-50 disabled:cursor-not-allowed flex justify-center items-center gap-2"
                  >
                    {loading ? <Loader2 size={18} className="animate-spin" /> : <span>Verify Account</span>}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
