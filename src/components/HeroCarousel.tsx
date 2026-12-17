import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowLeftRight,
  Building2,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Cloud,
  Globe,
  IdCard,
  Menu,
  Plus,
  Search,
  ShieldCheck,
  Smartphone,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import { HERO_SLIDES } from '../data/gcbData';
import {
  CreateAccountInput,
  CURRENCY_SYMBOL,
  GcbCustomerProfile,
  maskGhanaCardNumber,
  SandboxAccount,
  SandboxAccountType,
  SandboxCurrency,
  SignUpWithGcbInput,
} from '../hooks/useBankingSandbox';
import { GcbLogo } from './BrandAssets';
import { GcbSignUpFlow } from './GcbSignUpFlow';
import { ResilientImage } from './ResilientImage';
import ebankingHeroImg from '../assets/images/tile_ebanking_business_1797301843453.jpg';
import moneyTransferImg from '../assets/images/tile_money_transfer_1797301843525.jpg';
import saveAtHomeImg from '../assets/images/tile_save_at_home_1797301844605.jpg';

interface HeroCarouselProps {
  onNavigate: (sectionId: string) => void;
  onOpenSidebar: (initialExpandedId?: string) => void;
  onOpenSearch: () => void;
  onOpenBankingLogin: (customerName?: string) => void;
  isLoggedIn?: boolean;
  accounts: SandboxAccount[];
  customerProfile: GcbCustomerProfile | null;
  isSignedUpWithGcb: boolean;
  onSignUpWithGcb: (
    input: SignUpWithGcbInput
  ) => Promise<{ profile: GcbCustomerProfile; startupAccount: SandboxAccount }>;
  onSignUpCompleted?: (result: {
    profile: GcbCustomerProfile;
    startupAccount: SandboxAccount;
  }) => void;
  onCreateAccount: (input: CreateAccountInput) => Promise<SandboxAccount>;
  onDeleteAccount: (accountId: string) => Promise<void>;
  onSelectAccountForTransaction: (accountId: string) => void;
  isCloudSynced: boolean;
  onSignInToSync: () => Promise<void>;
  authBusy: boolean;
}

const SLIDE_IMAGES: Record<string, { src: string; alt: string }> = {
  'one-digital-home': {
    src: ebankingHeroImg,
    alt: 'Ghanaian entrepreneur using digital banking on smartphone and laptop',
  },
  'mobile-app-launch': {
    src: moneyTransferImg,
    alt: 'Ghanaian customers smiling while checking mobile banking transfers together',
  },
  'remittance-and-trade': {
    src: saveAtHomeImg,
    alt: 'Ghanaian couple reviewing home savings goals on a tablet at golden hour',
  },
};

const ACCOUNT_OPTIONS: Array<{
  id: string;
  label: SandboxAccountType;
  tagline: string;
  requirements: string[];
  highlights: string[];
}> = [
  {
    id: 'savings',
    label: 'Standard Savings',
    tagline: 'Everyday personal savings with competitive interest and 24/7 digital access.',
    requirements: [
      'Valid NIA Ghana Card (GHA-XXXXXXXXX-X)',
      'Live selfie liveness check during GCB online sign-up or in the Mobile App',
      'Active mobile number for OTP alerts and G-Money / MoMo linking',
    ],
    highlights: [
      'Instant web account setup with *422# USSD & G-Money linking',
      'Gh-link, Visa, or Mastercard debit card support',
      'Competitive interest on everyday savings balances',
    ],
  },
  {
    id: 'flexsave',
    label: 'Flexsave',
    tagline: 'Goal-based flexible savings built for target milestones and emergencies.',
    requirements: [
      'Valid NIA Ghana Card (GHA-XXXXXXXXX-X)',
      'Active Ghana mobile phone number for OTP alerts',
      'Live selfie verification online or inside GCB Mobile App',
    ],
    highlights: [
      'Higher tiered savings yields',
      'Automated recurring transfers from your main account',
      'Instant digital access when you need funds',
    ],
  },
  {
    id: 'current',
    label: 'Current Account',
    tagline: 'Full transactional salary and personal current account with cheque & SWIFT access.',
    requirements: [
      'Valid NIA Ghana Card (GHA-XXXXXXXXX-X)',
      'Proof of residential address (utility bill or GhanaPost GPS)',
      'Employment or income reference for salary advances',
    ],
    highlights: [
      'Chequebook & Corporate/Personal Internet Banking',
      'Eligibility for salary loans & GCB Easy Pick',
      'Multi-currency USD, GBP & EUR options',
    ],
  },
  {
    id: 'link2home',
    label: 'Link2Home Diaspora',
    tagline: 'Save and invest back home in Ghana securely from anywhere in the world.',
    requirements: [
      'Valid Ghana Card or Ghanaian Passport',
      'Proof of overseas residential address',
      'Remote onboarding via GCB Mobile App or Diaspora Desk',
    ],
    highlights: [
      'Direct inward remittances into GHS, USD, GBP, or EUR',
      'Mortgage & property investment support in Ghana',
      'Dedicated Diaspora relationship support',
    ],
  },
];

const CURRENCIES: SandboxCurrency[] = ['GHS', 'USD', 'GBP', 'EUR'];

export function HeroCarousel({
  onNavigate,
  onOpenSidebar,
  onOpenSearch,
  onOpenBankingLogin,
  isLoggedIn = false,
  accounts,
  customerProfile,
  isSignedUpWithGcb,
  onSignUpWithGcb,
  onSignUpCompleted,
  onCreateAccount,
  onDeleteAccount,
  onSelectAccountForTransaction,
  isCloudSynced,
  onSignInToSync,
  authBusy,
}: HeroCarouselProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [accountPanelOpen, setAccountPanelOpen] = useState(true);
  const [selectedAccountId, setSelectedAccountId] = useState(ACCOUNT_OPTIONS[0].id);

  // Free Web Account Creation form state (no opening balance required)
  const [accountLabel, setAccountLabel] = useState('');
  const [currency, setCurrency] = useState<SandboxCurrency>('GHS');
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [createdResult, setCreatedResult] = useState<SandboxAccount | null>(null);

  const slide = HERO_SLIDES[activeIndex];
  const slideMedia = SLIDE_IMAGES[slide.id] ?? SLIDE_IMAGES['one-digital-home'];
  const selectedOption =
    ACCOUNT_OPTIONS.find((opt) => opt.id === selectedAccountId) ?? ACCOUNT_OPTIONS[0];

  const prevSlide = () => {
    setActiveIndex((prev) => (prev === 0 ? HERO_SLIDES.length - 1 : prev - 1));
  };

  const nextSlide = () => {
    setActiveIndex((prev) => (prev === HERO_SLIDES.length - 1 ? 0 : prev + 1));
  };

  const isDarkSlide = slide.accentTheme === 'charcoal';

  const handleCreateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError(null);
    setCreatedResult(null);

    const trimmed = accountLabel.trim();
    if (trimmed.length < 2 || trimmed.length > 60) {
      setCreateError('Enter an account nickname between 2 and 60 characters.');
      return;
    }

    setCreating(true);
    try {
      const created = await onCreateAccount({
        accountLabel: trimmed,
        accountType: selectedOption.label,
        currency,
        openingBalance: 0,
        ownerName: customerProfile?.fullName,
      });
      setCreatedResult(created);
      setAccountLabel('');
    } catch (err) {
      setCreateError(
        err instanceof Error ? err.message : 'Unable to create account.'
      );
    } finally {
      setCreating(false);
    }
  };

  return (
    <section id="hero" className="relative bg-white border-b border-neutral-200">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 pt-5 pb-6">
        {/* Main Hero Banner */}
        <div
          className={`relative overflow-hidden rounded-xl border ${
            isDarkSlide
              ? 'bg-[#1D1F22] text-white border-neutral-800'
              : 'bg-[#F5B316] text-neutral-950 border-[#E5A50A]'
          }`}
        >
          {/* Carousel Grid */}
          <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 items-stretch min-h-[360px] sm:min-h-[410px]">
            {/* Left Full-Bleed People Photography Panel with Scrim */}
            <div className="lg:col-span-5 relative min-h-[240px] lg:min-h-full overflow-hidden">
              <ResilientImage
                src={slideMedia.src}
                alt={slideMedia.alt}
                fallbackTitle={slide.eyebrow}
                fallbackSubtitle={slide.addressBadge}
                className="w-full h-full object-cover object-center"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-black/45"
              />

              <div className="absolute inset-0 p-5 sm:p-8 flex flex-col justify-between text-white">
                <div className="flex items-center justify-between gap-4">
                  <GcbLogo variant="dark" showSubtitle />
                  <span className="text-xs font-mono text-neutral-200 bg-black/45 px-2.5 py-1 rounded">
                    Est. 1953 · Ghana
                  </span>
                </div>

                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-neutral-100 font-medium">
                    <span className="inline-flex items-center gap-1.5">
                      <ShieldCheck className="w-3.5 h-3.5 text-[#F5B316]" />
                      Biometric Security
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1.5">
                      <Globe className="w-3.5 h-3.5 text-[#F5B316]" />
                      185+ Branches
                    </span>
                  </div>
                  <p className="text-xs text-neutral-300">
                    Serving personal, SME &amp; corporate clients across all 16 regions
                  </p>
                </div>
              </div>
            </div>

            {/* Right Primary Message Area */}
            <div className="lg:col-span-7 p-5 sm:p-10 lg:pl-12 flex flex-col justify-center">
              <p
                className={`text-xs font-semibold tracking-wide uppercase ${
                  isDarkSlide ? 'text-[#F5B316]' : 'text-neutral-900/80'
                }`}
              >
                {slide.eyebrow}
              </p>

              <h1
                className={`mt-3 font-display font-extrabold tracking-tight leading-[1.1] text-balance ${
                  isDarkSlide ? 'text-white' : 'text-neutral-950'
                } text-[clamp(1.85rem,3.6vw,3.1rem)]`}
              >
                {slide.headline}
              </h1>

              <p
                className={`mt-4 text-sm sm:text-base max-w-xl leading-relaxed ${
                  isDarkSlide ? 'text-neutral-300' : 'text-neutral-900/85'
                }`}
              >
                {slide.subheadline}
              </p>

              {slide.addressBadge && (
                <div className="mt-5 flex flex-wrap items-center gap-3">
                  <span
                    className={`inline-flex items-center px-4 py-2 rounded-md font-display text-sm sm:text-base font-bold tracking-tight ${
                      isDarkSlide
                        ? 'bg-[#F5B316] text-neutral-950'
                        : 'bg-[#25272A] text-white'
                    }`}
                  >
                    {slide.addressBadge}
                  </span>
                  <span
                    className={`text-xs sm:text-sm font-medium ${
                      isDarkSlide ? 'text-neutral-400' : 'text-neutral-900/80'
                    }`}
                  >
                    {slide.footnote}
                  </span>
                </div>
              )}

              {/* Primary CTA + Open Account Action + Carousel Controls */}
              <div className="mt-6 sm:mt-7 flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-4">
                <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5 sm:gap-3 w-full sm:w-auto">
                  <button
                    type="button"
                    onClick={() => onOpenBankingLogin()}
                    className={`w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 ${
                      isDarkSlide
                        ? 'bg-[#F5B316] text-neutral-950 hover:bg-[#E0A10B] focus-visible:ring-white'
                        : 'bg-neutral-950 text-white hover:bg-neutral-800 focus-visible:ring-neutral-950'
                    }`}
                  >
                    <Smartphone className="w-4 h-4" aria-hidden="true" />
                    <span>{isLoggedIn ? 'Open Banking Dashboard' : 'Mobile Banking Login'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setAccountPanelOpen(true);
                      onNavigate('hero-account-creation');
                    }}
                    className={`w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold border transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 ${
                      isDarkSlide
                        ? 'border-white/30 text-white hover:bg-white/10 focus-visible:ring-[#F5B316]'
                        : 'border-neutral-950/30 bg-white/70 text-neutral-950 hover:bg-white focus-visible:ring-neutral-950'
                    }`}
                  >
                    <UserPlus className="w-4 h-4" aria-hidden="true" />
                    <span>Open Free Account</span>
                  </button>
                </div>

                {/* Left / Right Arrows */}
                <div className="flex items-center justify-between sm:justify-start gap-2 w-full sm:w-auto">
                  <button
                    type="button"
                    onClick={prevSlide}
                    aria-label="Previous slide"
                    className={`w-11 h-11 rounded-full border flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 ${
                      isDarkSlide
                        ? 'border-white/30 bg-black/30 text-white hover:bg-white/15 focus-visible:ring-[#F5B316]'
                        : 'border-neutral-950/25 bg-black/15 text-neutral-950 hover:bg-black/25 focus-visible:ring-neutral-950'
                    }`}
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <div className="flex items-center gap-0.5 px-1" aria-label="Slide indicators">
                    {HERO_SLIDES.map((s, idx) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => setActiveIndex(idx)}
                        aria-label={`Go to slide ${idx + 1}: ${s.headline}`}
                        className="min-h-[36px] min-w-[28px] px-1 flex items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-950"
                      >
                        <span
                          className={`block h-2.5 rounded-full transition-all ${
                            idx === activeIndex
                              ? isDarkSlide
                                ? 'w-7 bg-[#F5B316]'
                                : 'w-7 bg-neutral-950'
                              : isDarkSlide
                              ? 'w-2.5 bg-white/35 hover:bg-white/60'
                              : 'w-2.5 bg-neutral-950/30 hover:bg-neutral-950/50'
                          }`}
                        />
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={nextSlide}
                    aria-label="Next slide"
                    className={`w-11 h-11 rounded-full border flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 ${
                      isDarkSlide
                        ? 'border-white/30 bg-black/30 text-white hover:bg-white/15 focus-visible:ring-[#F5B316]'
                        : 'border-neutral-950/25 bg-black/15 text-neutral-950 hover:bg-black/25 focus-visible:ring-neutral-950'
                    }`}
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Interactive Standard Web Account Creation Card Directly on Hero Page */}
        {accountPanelOpen && (
          <div
            id="hero-account-creation"
            className="scroll-mt-16 sm:scroll-mt-20 mt-4 rounded-xl border border-neutral-200 bg-white p-4 sm:p-6"
          >
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3.5 pb-4 border-b border-neutral-200">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start sm:items-center gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-lg bg-[#F5B316] text-neutral-950 flex items-center justify-center shrink-0">
                    <IdCard className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="font-display text-base sm:text-lg font-bold text-neutral-950">
                      Open a Free Online Account
                    </h2>
                    <p className="text-xs text-neutral-600 leading-relaxed">
                      Zero opening deposit required (starts at 0.00). Complete GCB Sign-Up first to open your Start-Up Account automatically and access the Mobile Banking Dashboard.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setAccountPanelOpen(false)}
                  aria-label="Hide account creation panel"
                  className="lg:hidden w-11 h-11 rounded-lg hover:bg-neutral-200 text-neutral-600 flex items-center justify-center shrink-0"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="flex items-center gap-2 w-full lg:w-auto">
                <div
                  role="tablist"
                  aria-label="Account types"
                  className="grid grid-cols-2 sm:inline-flex items-center gap-1.5 sm:gap-1 p-1 bg-neutral-200/80 rounded-lg w-full lg:w-auto"
                >
                  {ACCOUNT_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      role="tab"
                      aria-selected={selectedAccountId === opt.id}
                      onClick={() => setSelectedAccountId(opt.id)}
                      className={`min-h-[40px] sm:min-h-0 px-2.5 sm:px-3 py-2 sm:py-1.5 text-xs font-semibold rounded-md transition-colors truncate ${
                        selectedAccountId === opt.id
                          ? 'bg-white text-neutral-950 shadow-xs'
                          : 'text-neutral-700 hover:text-neutral-950'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => setAccountPanelOpen(false)}
                  aria-label="Hide account creation panel"
                  className="hidden lg:flex w-10 h-10 rounded-md hover:bg-neutral-200 text-neutral-500 items-center justify-center shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              {/* Left Column: Required GCB Sign-Up First, then Additional Account Creation */}
              {!isSignedUpWithGcb ? (
                <div className="lg:col-span-5 space-y-3">
                  <div className="flex items-center justify-between gap-2 px-1">
                    <span className="text-xs font-semibold text-neutral-700">
                      Required before opening an account
                    </span>
                    {isCloudSynced ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700">
                        <Cloud className="w-3.5 h-3.5" />
                        <span>Cloud Synced</span>
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={authBusy}
                        onClick={onSignInToSync}
                        className="text-[11px] font-semibold text-[#B45309] hover:underline whitespace-nowrap"
                      >
                        Sign in to sync
                      </button>
                    )}
                  </div>
                  <GcbSignUpFlow
                    onSignUp={onSignUpWithGcb}
                    onCompleted={onSignUpCompleted}
                    onOpenBankingLogin={onOpenBankingLogin}
                  />
                </div>
              ) : (
                <form
                  onSubmit={handleCreateAccount}
                  className="lg:col-span-5 bg-white border border-neutral-200 rounded-lg p-4 sm:p-5 space-y-3.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-display text-sm sm:text-base font-bold text-neutral-950">
                      Open Additional {selectedOption.label}
                    </p>
                    {isCloudSynced ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700">
                        <Cloud className="w-3.5 h-3.5" />
                        <span>Cloud Synced</span>
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={authBusy}
                        onClick={onSignInToSync}
                        className="text-[11px] font-semibold text-[#B45309] hover:underline whitespace-nowrap"
                      >
                        Sign in to sync
                      </button>
                    )}
                  </div>

                  {customerProfile && (
                    <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-950 flex flex-wrap items-center justify-between gap-1.5">
                      <span className="font-bold flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                        <span>Signed up: {customerProfile.fullName}</span>
                      </span>
                      <span className="font-mono text-[11px] text-emerald-800 flex flex-wrap items-center gap-x-2">
                        {customerProfile.phoneNumber && (
                          <span>{customerProfile.phoneNumber}</span>
                        )}
                        <span>
                          {maskGhanaCardNumber(customerProfile.ghanaCardNumber)}
                        </span>
                      </span>
                    </div>
                  )}

                  <p className="text-xs text-neutral-600 leading-relaxed">
                    Open another free {selectedOption.label} online with zero opening balance required.
                  </p>

                  <div>
                    <label
                      htmlFor="hero-account-label"
                      className="block text-xs font-semibold text-neutral-700 mb-1"
                    >
                      Account Name
                    </label>
                    <input
                      id="hero-account-label"
                      type="text"
                      value={accountLabel}
                      onChange={(e) => setAccountLabel(e.target.value)}
                      placeholder={`e.g. My ${selectedOption.label}`}
                      maxLength={60}
                      className="w-full min-h-[44px] px-3 py-2.5 bg-white border border-neutral-300 rounded-lg text-sm text-neutral-900 focus:outline-none focus:ring-2 focus:ring-[#F5B316]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="hero-account-currency"
                      className="block text-xs font-semibold text-neutral-700 mb-1"
                    >
                      Account Currency · Zero Opening Fee
                    </label>
                    <select
                      id="hero-account-currency"
                      value={currency}
                      onChange={(e) => setCurrency(e.target.value as SandboxCurrency)}
                      className="w-full min-h-[44px] px-3 py-2.5 bg-white border border-neutral-300 rounded-lg text-sm font-medium text-neutral-900 focus:outline-none focus:ring-2 focus:ring-[#F5B316]"
                    >
                      {CURRENCIES.map((cur) => (
                        <option key={cur} value={cur}>
                          {cur} ({CURRENCY_SYMBOL[cur]}) — Zero Opening Deposit
                        </option>
                      ))}
                    </select>
                  </div>

                  {createError && (
                    <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-md p-2.5 flex items-start gap-1.5">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                      <span>{createError}</span>
                    </p>
                  )}

                  {createdResult && (
                    <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 space-y-2">
                      <p className="font-semibold flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                        <span>
                          Free Account Created: {createdResult.accountLabel} ({createdResult.accountNumber})
                        </span>
                      </p>
                      <button
                        type="button"
                        onClick={() => onOpenBankingLogin(customerProfile?.fullName)}
                        className="min-h-[36px] inline-flex items-center gap-1.5 font-semibold text-neutral-950 underline underline-offset-2"
                      >
                        <Smartphone className="w-3.5 h-3.5" />
                        <span>Open Mobile Banking Dashboard</span>
                      </button>
                    </div>
                  )}

                  <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2 pt-1">
                    <button
                      type="submit"
                      disabled={creating}
                      className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2.5 bg-[#F5B316] hover:bg-[#E0A10B] disabled:opacity-60 text-neutral-950 text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap"
                    >
                      <Plus className="w-4 h-4" />
                      <span>{creating ? 'Creating...' : 'Create Free Account'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenBankingLogin(customerProfile?.fullName)}
                      className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 bg-neutral-950 hover:bg-neutral-800 text-white text-xs font-semibold rounded-lg transition-colors whitespace-nowrap"
                    >
                      <Smartphone className="w-3.5 h-3.5 text-[#F5B316]" />
                      <span>{isLoggedIn ? 'Banking Dashboard' : 'Banking Login'}</span>
                    </button>
                  </div>
                </form>
              )}

              {/* Right Column: Tier Details + Active Web Accounts List */}
              <div className="lg:col-span-7 space-y-5 lg:pl-2">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pb-5 border-b border-neutral-200">
                  <div>
                    <p className="text-xs font-semibold text-neutral-500 uppercase tracking-wider">
                      Official Channel Requirements
                    </p>
                    <p className="mt-1 text-xs text-neutral-600">{selectedOption.tagline}</p>
                    <ul className="mt-2.5 space-y-2">
                      {selectedOption.requirements.map((req) => (
                        <li key={req} className="flex items-start gap-2 text-xs text-neutral-800">
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#D97706] shrink-0 mt-0.5" />
                          <span>{req}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="flex flex-col justify-between md:border-l md:border-neutral-200 md:pl-5">
                    <div>
                      <p className="text-xs font-semibold text-neutral-500 uppercase tracking-wider">
                        Included Benefits
                      </p>
                      <ul className="mt-2.5 space-y-2">
                        {selectedOption.highlights.map((hl) => (
                          <li key={hl} className="flex items-start gap-2 text-xs text-neutral-800">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0 mt-0.5" />
                            <span>{hl}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="mt-4 pt-3 border-t border-neutral-100 flex flex-wrap gap-3">
                      <button
                        type="button"
                        onClick={() => onNavigate('app-download')}
                        className="min-h-[36px] inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-900 hover:underline"
                      >
                        <Smartphone className="w-3.5 h-3.5 text-[#D97706]" />
                        <span>Official GCB App</span>
                      </button>
                      <span aria-hidden="true" className="text-neutral-300 self-center">
                        ·
                      </span>
                      <button
                        type="button"
                        onClick={() => onNavigate('branches')}
                        className="min-h-[36px] inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-900 hover:underline"
                      >
                        <Building2 className="w-3.5 h-3.5 text-[#D97706]" />
                        <span>Find Branch</span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* Active Web Accounts Summary */}
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <p className="text-xs font-semibold text-neutral-700">
                      Your Web Accounts ({accounts.length})
                    </p>
                    <button
                      type="button"
                      onClick={() => onNavigate('web-transactions')}
                      className="text-xs font-semibold text-neutral-950 hover:underline whitespace-nowrap"
                    >
                      Open Transfer Workbench
                    </button>
                  </div>

                  {accounts.length === 0 ? (
                    <p className="text-xs text-neutral-500 py-2">
                      No web accounts created yet. Sign up with GCB on the left (name, birthdate, live face check, and Ghana Card number) to automatically open your Start-Up Account.
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {accounts.slice(0, 4).map((acc) => (
                        <div
                          key={acc.id}
                          className="p-3 rounded-lg bg-neutral-50 border border-neutral-200 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-neutral-950 truncate">
                              {acc.accountLabel}
                            </p>
                            <p className="text-[11px] font-mono text-neutral-500 truncate">
                              {acc.accountNumber} · {acc.accountType}
                            </p>
                            <p className="mt-1 font-mono text-sm font-bold text-neutral-950 tabular-nums">
                              {CURRENCY_SYMBOL[acc.currency]}{' '}
                              {acc.balance.toLocaleString('en-GH', {
                                minimumFractionDigits: 2,
                                maximumFractionDigits: 2,
                              })}
                            </p>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                onSelectAccountForTransaction(acc.id);
                                onNavigate('web-transactions');
                              }}
                              className="min-h-[40px] sm:min-h-0 px-3 py-2 sm:py-1.5 bg-[#F5B316] hover:bg-[#E0A10B] text-neutral-950 text-xs sm:text-[11px] font-semibold rounded-md whitespace-nowrap"
                            >
                              Transact
                            </button>
                            <button
                              type="button"
                              onClick={() => void onDeleteAccount(acc.id)}
                              aria-label={`Remove ${acc.accountLabel}`}
                              className="w-10 h-10 sm:w-8 sm:h-8 flex items-center justify-center text-neutral-400 hover:text-red-700 hover:bg-red-50 rounded-md transition-colors"
                            >
                              <Trash2 className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Full-Width Quick Utility Strip Below Hero */}
        <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          <button
            type="button"
            onClick={() => onOpenSidebar()}
            className="min-h-[44px] flex items-center justify-center gap-2 px-2.5 sm:px-3 py-2.5 bg-neutral-100 hover:bg-neutral-200/80 border border-neutral-200 rounded-lg text-xs sm:text-sm font-semibold text-neutral-900 transition-colors"
          >
            <Menu className="w-4 h-4 text-neutral-700 shrink-0" />
            <span className="truncate">Full Menu</span>
          </button>

          <button
            type="button"
            onClick={onOpenSearch}
            className="min-h-[44px] flex items-center justify-center gap-2 px-2.5 sm:px-3 py-2.5 bg-neutral-100 hover:bg-neutral-200/80 border border-neutral-200 rounded-lg text-xs sm:text-sm font-semibold text-neutral-900 transition-colors"
          >
            <Search className="w-4 h-4 text-neutral-700 shrink-0" />
            <span className="truncate">Search GCB</span>
          </button>

          <button
            type="button"
            onClick={() => setAccountPanelOpen((prev) => !prev)}
            className="min-h-[44px] flex items-center justify-center gap-1.5 px-2.5 sm:px-3 py-2.5 bg-[#F5B316]/25 hover:bg-[#F5B316]/40 border border-[#F5B316]/60 rounded-lg text-xs sm:text-sm font-semibold text-neutral-950 transition-colors"
          >
            <UserPlus className="w-4 h-4 text-neutral-900 shrink-0" />
            <span className="truncate">Open Account</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('web-transactions')}
            className="min-h-[44px] flex items-center justify-center gap-1.5 px-2.5 sm:px-3 py-2.5 bg-neutral-100 hover:bg-neutral-200/80 border border-neutral-200 rounded-lg text-xs sm:text-sm font-semibold text-neutral-900 transition-colors"
          >
            <ArrowLeftRight className="w-4 h-4 text-neutral-700 shrink-0" />
            <span className="sm:hidden truncate">Transactions</span>
            <span className="hidden sm:inline truncate">Web Transactions</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('fx-rates')}
            className="min-h-[44px] flex items-center justify-center px-2.5 sm:px-3 py-2.5 bg-neutral-100 hover:bg-neutral-200/80 border border-neutral-200 rounded-lg text-xs sm:text-sm font-semibold text-neutral-900 transition-colors"
          >
            <span className="sm:hidden truncate">FX Rates</span>
            <span className="hidden sm:inline truncate">FX &amp; Reference Rates</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('branches')}
            className="min-h-[44px] flex items-center justify-center px-2.5 sm:px-3 py-2.5 bg-neutral-100 hover:bg-neutral-200/80 border border-neutral-200 rounded-lg text-xs sm:text-sm font-semibold text-neutral-900 transition-colors"
          >
            <span className="truncate">Branch &amp; ATMs</span>
          </button>
        </div>
      </div>
    </section>
  );
}
