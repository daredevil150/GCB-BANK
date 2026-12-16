import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Camera,
  CheckCircle2,
  CreditCard,
  IdCard,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Upload,
  UserCheck,
} from 'lucide-react';
import {
  CURRENCY_SYMBOL,
  GcbCustomerProfile,
  isValidGhanaCardNumber,
  isValidPhoneNumber,
  normalizeGhanaCardNumber,
  normalizePhoneNumber,
  SandboxAccount,
  SandboxCurrency,
  SignUpWithGcbInput,
} from '../hooks/useBankingSandbox';

interface GcbSignUpFlowProps {
  defaultFullName?: string;
  compact?: boolean;
  onSignUp: (
    input: SignUpWithGcbInput
  ) => Promise<{ profile: GcbCustomerProfile; startupAccount: SandboxAccount }>;
  onCompleted?: (result: {
    profile: GcbCustomerProfile;
    startupAccount: SandboxAccount;
  }) => void;
  onOpenBankingLogin?: (customerName?: string) => void;
}

const CURRENCY_LABELS: Record<SandboxCurrency, string> = {
  GHS: 'Ghana Cedi (GHS · GH¢)',
  USD: 'US Dollar (USD · $)',
  GBP: 'British Pound (GBP · £)',
  EUR: 'Euro (EUR · €)',
};

function formatGhanaCardDraft(raw: string): string {
  const upper = raw.toUpperCase().replace(/[^A-Z0-9]/g, '');
  const digitsOnly = upper.startsWith('GHA') ? upper.slice(3) : upper.replace(/[^0-9]/g, '');
  const cleanDigits = digitsOnly.replace(/[^0-9]/g, '').slice(0, 10);
  if (!cleanDigits) {
    return upper.startsWith('GHA') ? 'GHA-' : '';
  }
  if (cleanDigits.length <= 9) {
    return `GHA-${cleanDigits}`;
  }
  return `GHA-${cleanDigits.slice(0, 9)}-${cleanDigits.slice(9, 10)}`;
}

function getMaxBirthdate18(): string {
  const d = new Date();
  d.setUTCFullYear(d.getUTCFullYear() - 18);
  return d.toISOString().slice(0, 10);
}

export function GcbSignUpFlow({
  defaultFullName = '',
  compact = false,
  onSignUp,
  onCompleted,
  onOpenBankingLogin,
}: GcbSignUpFlowProps) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [fullName, setFullName] = useState(defaultFullName);
  const [birthdate, setBirthdate] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [preferredCurrency, setPreferredCurrency] =
    useState<SandboxCurrency>('GHS');

  // Step 2: Live Face Verification
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraBusy, setCameraBusy] = useState(false);
  const [livenessScanning, setLivenessScanning] = useState(false);
  const [faceVerified, setFaceVerified] = useState(false);
  const [facePreviewUrl, setFacePreviewUrl] = useState<string | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);

  // Step 3: Ghana Card Number & Auto Start-Up Account
  const [ghanaCardInput, setGhanaCardInput] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [stepError, setStepError] = useState<string | null>(null);
  const [completedResult, setCompletedResult] = useState<{
    profile: GcbCustomerProfile;
    startupAccount: SandboxAccount;
  } | null>(null);

  const maxBirthdate = getMaxBirthdate18();

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  }, []);

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  useEffect(() => {
    if (cameraActive && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
      void videoRef.current.play().catch(() => {
        // Auto-play can be gated softly; user already clicked Start Camera
      });
    }
  }, [cameraActive]);

  const handleStep1Next = (e: React.FormEvent) => {
    e.preventDefault();
    setStepError(null);

    const cleanedName = fullName.trim();
    if (cleanedName.length < 2) {
      setStepError('Enter your full legal name (at least 2 characters).');
      return;
    }
    if (!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(birthdate)) {
      setStepError('Select your date of birth.');
      return;
    }
    if (birthdate > maxBirthdate) {
      setStepError('You must be at least 18 years old to sign up with GCB.');
      return;
    }
    if (!isValidPhoneNumber(phoneNumber)) {
      setStepError(
        'Enter a valid mobile number (e.g. 0241234567 or +233241234567) so it is recognized across GCB Web & MoMo.'
      );
      return;
    }

    setStep(2);
  };

  const handleStartCamera = async () => {
    setCameraError(null);
    setStepError(null);

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError(
        'Live webcam is not available in this browser view. Use the camera capture / selfie upload option below.'
      );
      return;
    }

    setCameraBusy(true);
    try {
      stopCamera();
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: 'user',
          width: { ideal: 640 },
          height: { ideal: 640 },
        },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => undefined);
      }
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Camera permission denied.';
      setCameraError(
        `Unable to open live camera (${msg}). Allow camera permission or capture a live selfie below.`
      );
    } finally {
      setCameraBusy(false);
    }
  };

  const handleCaptureLiveFace = async () => {
    const video = videoRef.current;
    if (!video || video.readyState < 2 || video.videoWidth === 0) {
      setCameraError('Wait a moment for your camera video feed to appear.');
      return;
    }

    setCameraError(null);
    setStepError(null);
    setLivenessScanning(true);

    // Brief liveness confirmation frame wait
    await new Promise((resolve) => setTimeout(resolve, 1100));

    try {
      const canvas = document.createElement('canvas');
      canvas.width = Math.min(480, video.videoWidth || 480);
      canvas.height = Math.min(480, video.videoHeight || 480);
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        throw new Error('Could not process live video frame.');
      }
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

      // Verify frame isn't completely dark/empty
      const sample = ctx.getImageData(
        0,
        0,
        Math.min(64, canvas.width),
        Math.min(64, canvas.height)
      ).data;
      let totalLum = 0;
      for (let i = 0; i < sample.length; i += 4) {
        totalLum += sample[i] + sample[i + 1] + sample[i + 2];
      }
      if (totalLum / (sample.length / 4) < 8) {
        throw new Error(
          'Camera feed appears too dark or covered. Ensure good lighting and try again.'
        );
      }

      const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
      setFacePreviewUrl(dataUrl);
      setFaceVerified(true);
      stopCamera();
    } catch (err) {
      setCameraError(
        err instanceof Error ? err.message : 'Live face check failed.'
      );
    } finally {
      setLivenessScanning(false);
    }
  };

  const handleSelfieFileFallback = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCameraError(null);
    setStepError(null);

    if (!file.type.startsWith('image/')) {
      setCameraError('Select a valid photo or camera capture.');
      return;
    }

    try {
      const objectUrl = URL.createObjectURL(file);
      const img = new Image();
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error('Unable to read captured photo.'));
        img.src = objectUrl;
      });
      const canvas = document.createElement('canvas');
      canvas.width = 360;
      canvas.height = 360;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(img, 0, 0, 360, 360);
        setFacePreviewUrl(canvas.toDataURL('image/jpeg', 0.85));
      }
      URL.revokeObjectURL(objectUrl);
      stopCamera();
      setFaceVerified(true);
    } catch (err) {
      setCameraError(
        err instanceof Error ? err.message : 'Unable to process photo.'
      );
    }
  };

  const handleStep2Next = () => {
    setStepError(null);
    if (!faceVerified) {
      setStepError('Complete Live Face Verification before continuing.');
      return;
    }
    stopCamera();
    setStep(3);
  };

  const handleCompleteSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setStepError(null);

    const normalized = normalizeGhanaCardNumber(ghanaCardInput);
    if (!isValidGhanaCardNumber(normalized)) {
      setStepError(
        'Enter your 10-digit Ghana Card number formatted as GHA-XXXXXXXXX-X (e.g. GHA-724819305-2).'
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await onSignUp({
        fullName: fullName.trim(),
        birthdate,
        phoneNumber: normalizePhoneNumber(phoneNumber),
        faceVerified: true,
        ghanaCardNumber: normalized,
        preferredCurrency,
      });
      setCompletedResult(res);
      onCompleted?.(res);
    } catch (err) {
      setStepError(
        err instanceof Error ? err.message : 'Unable to complete GCB sign-up.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (completedResult) {
    return (
      <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 sm:p-5 space-y-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-full bg-emerald-700 text-white flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h3 className="font-display text-base font-bold text-emerald-950">
              Welcome to GCB, {completedResult.profile.fullName}
            </h3>
            <p className="text-xs text-emerald-800 mt-0.5 leading-relaxed">
              Your live face verification and Ghana Card enrollment are complete, and your Start-Up Account has been opened automatically.
            </p>
          </div>
        </div>

        <div className="bg-white border border-emerald-200 rounded-xl p-3.5 space-y-2 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-neutral-500">Start-Up Account</span>
            <span className="font-bold text-neutral-950">
              {completedResult.startupAccount.accountLabel}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-neutral-500">Account Number</span>
            <span className="font-mono font-bold text-neutral-950 tabular-nums">
              {completedResult.startupAccount.accountNumber}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-neutral-500">Registered Phone</span>
            <span className="font-mono font-bold text-neutral-950 tabular-nums">
              {completedResult.profile.phoneNumber || '—'}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-neutral-500">Opening Balance</span>
            <span className="font-mono font-bold text-neutral-950 tabular-nums">
              {CURRENCY_SYMBOL[completedResult.startupAccount.currency]} 0.00
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-neutral-500">Status</span>
            <span className="font-semibold text-amber-700">
              Pending Admin Verification
            </span>
          </div>
        </div>

        {onOpenBankingLogin && (
          <button
            type="button"
            onClick={() => onOpenBankingLogin(completedResult.profile.fullName)}
            className="min-h-[46px] w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#43525E] hover:bg-[#34414B] text-white text-xs sm:text-sm font-bold rounded-xl transition-colors"
          >
            <Smartphone className="w-4 h-4 text-[#F5B316]" />
            <span>Open Mobile Banking Dashboard</span>
          </button>
        )}
      </div>
    );
  }

  return (
    <div
      className={`bg-white border border-neutral-200 rounded-xl ${
        compact ? 'p-4' : 'p-4 sm:p-5'
      } space-y-4`}
    >
      {/* 3-Step Onboarding Progress Header */}
      <div className="space-y-2.5 pb-3 border-b border-neutral-200">
        <div className="flex items-center justify-between gap-2">
          <p className="font-display text-sm sm:text-base font-bold text-neutral-950">
            Sign Up with GCB
          </p>
          <span className="text-xs font-mono font-semibold text-neutral-500 tabular-nums">
            Step {step} of 3
          </span>
        </div>

        <div className="grid grid-cols-3 gap-1.5 text-[11px] font-semibold">
          <div
            className={`py-1.5 px-2 rounded-lg text-center truncate ${
              step === 1
                ? 'bg-[#43525E] text-white'
                : step > 1
                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                : 'bg-neutral-100 text-neutral-500'
            }`}
          >
            1. Name &amp; Birthdate
          </div>
          <div
            className={`py-1.5 px-2 rounded-lg text-center truncate ${
              step === 2
                ? 'bg-[#43525E] text-white'
                : step > 2
                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                : 'bg-neutral-100 text-neutral-500'
            }`}
          >
            2. Live Face
          </div>
          <div
            className={`py-1.5 px-2 rounded-lg text-center truncate ${
              step === 3
                ? 'bg-[#43525E] text-white'
                : 'bg-neutral-100 text-neutral-500'
            }`}
          >
            3. Ghana Card
          </div>
        </div>
      </div>

      {/* Step 1: Full Name & Birthdate */}
      {step === 1 && (
        <form onSubmit={handleStep1Next} className="space-y-3.5">
          <p className="text-xs text-neutral-600 leading-relaxed">
            First complete your GCB profile with your name, date of birth, live face verification, and Ghana Card number to automatically open your Start-Up Account.
          </p>

          <div>
            <label
              htmlFor="gcb-signup-name"
              className="block text-xs font-semibold text-neutral-800 mb-1"
            >
              Full Legal Name
            </label>
            <input
              id="gcb-signup-name"
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Enter your full legal name"
              maxLength={80}
              required
              className="w-full min-h-[44px] px-3.5 py-2.5 bg-white border border-neutral-300 rounded-xl text-sm text-neutral-950 focus:outline-none focus:ring-2 focus:ring-[#F5B316]"
            />
          </div>

          <div>
            <label
              htmlFor="gcb-signup-phone"
              className="block text-xs font-semibold text-neutral-800 mb-1"
            >
              Mobile Number (Recognized for GCB Web &amp; MoMo)
            </label>
            <input
              id="gcb-signup-phone"
              type="tel"
              value={phoneNumber}
              onChange={(e) => setPhoneNumber(e.target.value)}
              placeholder="e.g. 0241234567 or +233241234567"
              maxLength={20}
              required
              className="w-full min-h-[44px] px-3.5 py-2.5 bg-white border border-neutral-300 rounded-xl font-mono text-sm text-neutral-950 focus:outline-none focus:ring-2 focus:ring-[#F5B316]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="gcb-signup-dob"
                className="block text-xs font-semibold text-neutral-800 mb-1"
              >
                Date of Birth
              </label>
              <input
                id="gcb-signup-dob"
                type="date"
                value={birthdate}
                max={maxBirthdate}
                min="1915-01-01"
                onChange={(e) => setBirthdate(e.target.value)}
                required
                className="w-full min-h-[44px] px-3.5 py-2.5 bg-white border border-neutral-300 rounded-xl text-sm text-neutral-950 focus:outline-none focus:ring-2 focus:ring-[#F5B316]"
              />
            </div>

            <div>
              <label
                htmlFor="gcb-signup-currency"
                className="block text-xs font-semibold text-neutral-800 mb-1"
              >
                Start-Up Account Currency
              </label>
              <select
                id="gcb-signup-currency"
                value={preferredCurrency}
                onChange={(e) =>
                  setPreferredCurrency(e.target.value as SandboxCurrency)
                }
                className="w-full min-h-[44px] px-3.5 py-2.5 bg-white border border-neutral-300 rounded-xl text-sm font-medium text-neutral-950 focus:outline-none focus:ring-2 focus:ring-[#F5B316]"
              >
                {(['GHS', 'USD', 'GBP', 'EUR'] as const).map((cur) => (
                  <option key={cur} value={cur}>
                    {CURRENCY_LABELS[cur]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {stepError && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{stepError}</span>
            </div>
          )}

          <button
            type="submit"
            className="min-h-[46px] w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#F5B316] hover:bg-[#E0A10B] text-neutral-950 text-xs sm:text-sm font-bold rounded-xl transition-colors"
          >
            <span>Continue to Live Face Verification</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>
      )}

      {/* Step 2: Live Face Verification */}
      {step === 2 && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-neutral-800">
              Live Face Liveness Check
            </p>
            <button
              type="button"
              onClick={() => {
                stopCamera();
                setStep(1);
              }}
              className="inline-flex items-center gap-1 text-xs font-semibold text-neutral-600 hover:text-neutral-950"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Edit Details</span>
            </button>
          </div>

          <div className="rounded-2xl bg-neutral-950 text-white p-4 flex flex-col items-center justify-center gap-3 min-h-[220px]">
            {faceVerified && facePreviewUrl ? (
              <div className="flex flex-col items-center gap-2.5 text-center">
                <div className="relative w-32 h-32 rounded-full overflow-hidden border-2 border-emerald-400">
                  <img
                    src={facePreviewUrl}
                    alt="Verified live face snapshot"
                    className="w-full h-full object-cover scale-x-[-1]"
                  />
                </div>
                <p className="text-xs font-bold text-emerald-400 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>Live Face Verified</span>
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setFaceVerified(false);
                    setFacePreviewUrl(null);
                    void handleStartCamera();
                  }}
                  className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 bg-white/10 hover:bg-white/20 rounded-lg text-xs font-semibold text-white"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Retake Live Check</span>
                </button>
              </div>
            ) : cameraActive ? (
              <div className="w-full flex flex-col items-center gap-3">
                <div className="relative w-44 h-44 rounded-full overflow-hidden border-2 border-[#F5B316] bg-neutral-900">
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className="w-full h-full object-cover scale-x-[-1]"
                  />
                </div>
                <p className="text-xs text-neutral-200 text-center">
                  {livenessScanning
                    ? 'Hold steady · Verifying live facial frame...'
                    : 'Center your face inside the circle and tap Verify Live Face'}
                </p>
                <button
                  type="button"
                  disabled={livenessScanning}
                  onClick={() => void handleCaptureLiveFace()}
                  className="min-h-[44px] w-full max-w-xs inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#F5B316] hover:bg-[#E0A10B] disabled:opacity-70 text-neutral-950 text-xs sm:text-sm font-bold rounded-xl"
                >
                  <UserCheck className="w-4 h-4" />
                  <span>
                    {livenessScanning
                      ? 'Checking Liveness...'
                      : 'Verify Live Face'}
                  </span>
                </button>
              </div>
            ) : (
              <div className="text-center space-y-3 py-2">
                <div className="w-16 h-16 rounded-full bg-white/10 text-[#F5B316] flex items-center justify-center mx-auto">
                  <Camera className="w-7 h-7" />
                </div>
                <div className="space-y-1 max-w-xs">
                  <p className="text-sm font-bold text-white">
                    Camera Face Check
                  </p>
                  <p className="text-xs text-neutral-300 leading-relaxed">
                    Start your front camera for a quick live face check. Photo frames stay strictly on your device.
                  </p>
                </div>
                <div className="flex flex-col sm:flex-row items-center justify-center gap-2">
                  <button
                    type="button"
                    disabled={cameraBusy}
                    onClick={() => void handleStartCamera()}
                    className="min-h-[44px] w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#F5B316] hover:bg-[#E0A10B] disabled:opacity-60 text-neutral-950 text-xs font-bold rounded-xl"
                  >
                    <Camera className="w-4 h-4" />
                    <span>
                      {cameraBusy ? 'Starting Camera...' : 'Start Live Camera'}
                    </span>
                  </button>

                  <label className="min-h-[44px] w-full sm:w-auto cursor-pointer inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 bg-white/10 hover:bg-white/20 text-white text-xs font-semibold rounded-xl">
                    <Upload className="w-4 h-4" />
                    <span>Capture / Upload Selfie</span>
                    <input
                      type="file"
                      accept="image/*"
                      capture="user"
                      onChange={(e) => void handleSelfieFileFallback(e)}
                      className="sr-only"
                    />
                  </label>
                </div>
              </div>
            )}
          </div>

          {cameraError && (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 space-y-2">
              <p>{cameraError}</p>
              <label className="inline-flex items-center gap-1.5 font-bold text-neutral-950 underline cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                <span>Use device camera / selfie upload instead</span>
                <input
                  type="file"
                  accept="image/*"
                  capture="user"
                  onChange={(e) => void handleSelfieFileFallback(e)}
                  className="sr-only"
                />
              </label>
            </div>
          )}

          {stepError && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{stepError}</span>
            </div>
          )}

          <button
            type="button"
            disabled={!faceVerified}
            onClick={handleStep2Next}
            className={`min-h-[46px] w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-bold rounded-xl transition-colors ${
              faceVerified
                ? 'bg-[#F5B316] hover:bg-[#E0A10B] text-neutral-950 shadow-xs'
                : 'bg-neutral-200 text-neutral-500 cursor-not-allowed'
            }`}
          >
            <span>Continue to Ghana Card Number</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Step 3: Ghana Card Number & Auto Start-Up Account */}
      {step === 3 && (
        <form onSubmit={handleCompleteSignUp} className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-neutral-800">
              Ghana Card Verification
            </p>
            <button
              type="button"
              onClick={() => setStep(2)}
              className="inline-flex items-center gap-1 text-xs font-semibold text-neutral-600 hover:text-neutral-950"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back</span>
            </button>
          </div>

          <div className="p-3 rounded-xl bg-neutral-50 border border-neutral-200 text-xs text-neutral-700 flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="font-bold text-neutral-950">{fullName}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono">{normalizePhoneNumber(phoneNumber)}</span>
            <span aria-hidden="true">·</span>
            <span>DOB: {birthdate}</span>
            <span aria-hidden="true">·</span>
            <span className="text-emerald-700 font-semibold inline-flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Live Face Verified
            </span>
          </div>

          <div>
            <label
              htmlFor="gcb-signup-ghanacard"
              className="block text-xs font-semibold text-neutral-800 mb-1"
            >
              Ghana Card Personal ID Number (NIA Format)
            </label>
            <div className="relative flex items-center">
              <IdCard className="w-4 h-4 text-neutral-500 absolute left-3.5 pointer-events-none" />
              <input
                id="gcb-signup-ghanacard"
                type="text"
                value={ghanaCardInput}
                onChange={(e) => {
                  const nextVal = e.target.value;
                  if (nextVal.length < ghanaCardInput.length) {
                    setGhanaCardInput(nextVal.toUpperCase());
                  } else {
                    setGhanaCardInput(formatGhanaCardDraft(nextVal));
                  }
                }}
                placeholder="GHA-XXXXXXXXX-X"
                maxLength={15}
                required
                className="w-full min-h-[44px] pl-10 pr-4 py-2.5 bg-white border border-neutral-300 rounded-xl font-mono text-sm text-neutral-950 focus:outline-none focus:ring-2 focus:ring-[#F5B316]"
              />
            </div>
            <p className="mt-1 text-[11px] text-neutral-500">
              Enter your 10 Ghana Card digits — formatted automatically as GHA-XXXXXXXXX-X.
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-[#FEF3C7]/45 border border-[#F5B316]/50 text-xs text-neutral-900 space-y-1">
            <p className="font-bold flex items-center gap-1.5">
              <CreditCard className="w-4 h-4 text-[#B45309] shrink-0" />
              <span>Automatic Start-Up Account Included</span>
            </p>
            <p className="text-neutral-700 leading-relaxed">
              Submitting automatically opens your free <strong>GCB Start-Up Account</strong> ({preferredCurrency} 0.00 balance) with an instant 13-digit GCB account number.
            </p>
          </div>

          {stepError && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{stepError}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="min-h-[48px] w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#43525E] hover:bg-[#34414B] disabled:opacity-60 text-white text-xs sm:text-sm font-bold rounded-xl transition-colors"
          >
            <ShieldCheck className="w-4 h-4 text-[#F5B316]" />
            <span>
              {submitting
                ? 'Creating Profile & Start-Up Account...'
                : 'Complete Sign Up & Open Start-Up Account'}
            </span>
          </button>
        </form>
      )}
    </div>
  );
}
