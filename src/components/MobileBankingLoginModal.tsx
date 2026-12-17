import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Cloud,
  ShieldCheck,
  Smartphone,
  UserCheck,
  X,
} from 'lucide-react';
import {
  GcbCustomerProfile,
  SandboxAccount,
  SignUpWithGcbInput,
} from '../hooks/useBankingSandbox';
import { GcbLogo } from './BrandAssets';
import { GcbSignUpFlow } from './GcbSignUpFlow';

interface MobileBankingLoginModalProps {
  isOpen: boolean;
  initialName?: string;
  isCloudSynced: boolean;
  userEmail: string | null;
  authBusy: boolean;
  isSignedUpWithGcb: boolean;
  onSignUpWithGcb: (
    input: SignUpWithGcbInput
  ) => Promise<{ profile: GcbCustomerProfile; startupAccount: SandboxAccount }>;
  onSignUpCompleted: (result: {
    profile: GcbCustomerProfile;
    startupAccount: SandboxAccount;
  }) => void;
  onClose: () => void;
  onGoogleLogin: () => Promise<void>;
  onQuickCustomerLogin: (customerName: string) => void;
}

export function MobileBankingLoginModal({
  isOpen,
  initialName = '',
  isCloudSynced,
  userEmail,
  authBusy,
  isSignedUpWithGcb,
  onSignUpWithGcb,
  onSignUpCompleted,
  onClose,
  onGoogleLogin,
  onQuickCustomerLogin,
}: MobileBankingLoginModalProps) {
  const [customerName, setCustomerName] = useState(initialName);
  const [mode, setMode] = useState<'login' | 'signup'>(
    isSignedUpWithGcb ? 'login' : 'signup'
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [logoFailed, setLogoFailed] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg(null);
    setMode(isSignedUpWithGcb ? 'login' : 'signup');
    setCustomerName((prev) => prev || initialName || '');
    // Only reset initial tab/state when the modal opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const logoSrc = `${import.meta.env.BASE_URL}assets/aistudio/gcb-logo_33a00640.jpg`;

  const handleQuickSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = customerName.trim().slice(0, 60);
    if (cleaned.length < 2) {
      setErrorMsg('Please enter your display name (at least 2 characters).');
      return;
    }
    setErrorMsg(null);
    onQuickCustomerLogin(cleaned);
  };

  const handleGoogleClick = async () => {
    setErrorMsg(null);
    try {
      await onGoogleLogin();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Google sign-in was cancelled or could not be completed.'
      );
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="GCB Mobile Banking Login"
    >
      <div
        className="fixed inset-0 bg-neutral-950/65 backdrop-blur-xs"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="relative z-10 w-full max-w-md max-h-[92vh] bg-white rounded-2xl border border-neutral-200 shadow-2xl overflow-hidden flex flex-col">
        {/* Header matching Mobile App charcoal slate */}
        <div className="bg-[#43525E] text-white px-5 py-4 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-xl bg-white p-1 flex items-center justify-center shrink-0 overflow-hidden">
              {logoFailed ? (
                <GcbLogo variant="light" />
              ) : (
                <img
                  src={logoSrc}
                  alt="GCB Bank PLC logo"
                  onError={() => setLogoFailed(true)}
                  className="w-full h-full object-contain"
                />
              )}
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#F5B316]">
                GCB Mobile Banking
              </p>
              <h2 className="font-display text-lg font-bold text-white truncate">
                {mode === 'signup' ? 'Open Your GCB Account' : 'Sign In to Banking App'}
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-10 h-10 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center text-white shrink-0 transition-colors"
            aria-label="Close login modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mode Toggle */}
        <div className="px-5 pt-4 shrink-0">
          <div className="grid grid-cols-2 gap-1 p-1 bg-neutral-100 rounded-xl">
            <button
              type="button"
              onClick={() => setMode('signup')}
              className={`min-h-[44px] rounded-lg text-xs font-bold transition-colors ${
                mode === 'signup'
                  ? 'bg-white text-neutral-950 shadow-xs'
                  : 'text-neutral-600 hover:text-neutral-950'
              }`}
            >
              New Customer Sign Up
            </button>
            <button
              type="button"
              onClick={() => setMode('login')}
              className={`min-h-[44px] rounded-lg text-xs font-bold transition-colors ${
                mode === 'login'
                  ? 'bg-white text-neutral-950 shadow-xs'
                  : 'text-neutral-600 hover:text-neutral-950'
              }`}
            >
              Sign In
            </button>
          </div>
        </div>

        <div className="p-5 sm:p-6 space-y-5 overflow-y-auto">
          {mode === 'signup' ? (
            <div className="space-y-4">
              <GcbSignUpFlow
                compact
                defaultFullName=""
                onSignUp={onSignUpWithGcb}
                onCompleted={(res) => {
                  setCustomerName(res.profile.fullName);
                  onSignUpCompleted(res);
                }}
                onOpenBankingLogin={(name) =>
                  onQuickCustomerLogin(name?.trim() || customerName.trim())
                }
              />
            </div>
          ) : (
            <>
              {isSignedUpWithGcb && initialName && (
                <div className="p-4 rounded-xl bg-[#FEF3C7]/45 border border-[#F5B316] space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-neutral-950">
                      Registered Profile Ready
                    </span>
                    <span className="text-xs font-semibold text-emerald-700">
                      {initialName}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onQuickCustomerLogin(initialName)}
                    className="min-h-[44px] w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-[#43525E] hover:bg-[#34414B] text-white text-sm font-bold rounded-xl transition-colors"
                  >
                    <Smartphone className="w-4 h-4 text-[#F5B316]" />
                    <span>Continue as {initialName}</span>
                  </button>
                </div>
              )}

              <p className="text-xs sm:text-sm text-neutral-600 leading-relaxed">
                Sign in to open your GCB Mobile Banking dashboard with your accounts, GCB-to-GCB transfers, Mobile Money, cards, and transaction history.
              </p>

              {/* Option 1: Google Cloud Sync */}
              <div className="p-4 rounded-xl bg-neutral-50 border border-neutral-200 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-neutral-900">
                    <Cloud className="w-4 h-4 text-[#D97706]" />
                    <span>Google Cloud Sync</span>
                  </span>
                  {isCloudSynced && userEmail && (
                    <span className="text-[11px] font-medium text-emerald-700 truncate max-w-[160px]">
                      {userEmail}
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  disabled={authBusy}
                  onClick={() => void handleGoogleClick()}
                  className="min-h-[44px] w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-[#F5B316] hover:bg-[#E0A10B] text-neutral-950 text-sm font-semibold rounded-xl transition-colors disabled:opacity-60"
                >
                  <Smartphone className="w-4 h-4" />
                  <span>
                    {isCloudSynced
                      ? 'Continue to Banking App'
                      : authBusy
                      ? 'Signing in...'
                      : 'Sign In with Google'}
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>

              <div className="relative flex items-center justify-center">
                <div className="w-full border-t border-neutral-200" />
                <span className="bg-white px-3 text-[11px] font-semibold uppercase tracking-wider text-neutral-400">
                  or enter your name
                </span>
              </div>

              {/* Option 2: Direct Customer Session */}
              <form onSubmit={handleQuickSubmit} className="space-y-3.5">
                <div>
                  <label
                    htmlFor="mobile-login-name"
                    className="block text-xs font-semibold text-neutral-700 mb-1"
                  >
                    Account Holder Name
                  </label>
                  <input
                    id="mobile-login-name"
                    type="text"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Enter your full name"
                    maxLength={60}
                    className="w-full min-h-[44px] px-3.5 py-2.5 bg-white border border-neutral-300 rounded-xl text-sm text-neutral-950 focus:outline-none focus:ring-2 focus:ring-[#F5B316]"
                  />
                </div>

                {errorMsg && (
                  <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                <button
                  type="submit"
                  className="min-h-[44px] w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-[#43525E] hover:bg-[#34414B] text-white text-sm font-semibold rounded-xl transition-colors"
                >
                  <UserCheck className="w-4 h-4 text-[#F5B316]" />
                  <span>Open Mobile Banking Dashboard</span>
                </button>
              </form>
            </>
          )}

          <div className="pt-3 border-t border-neutral-100 flex items-start gap-2 text-[11px] text-neutral-500">
            <ShieldCheck className="w-4 h-4 text-[#D97706] shrink-0 mt-0.5" />
            <span>
              Free GCB online accounts require zero opening deposit. New customers can register in seconds under New Customer Sign Up.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

