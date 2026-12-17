import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { deleteDoc, doc, serverTimestamp, setDoc } from 'firebase/firestore';
import {
  AlertCircle,
  BadgeCheck,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  Link2,
  LogIn,
  LogOut,
  MailCheck,
  Megaphone,
  Minus,
  PauseCircle,
  PlayCircle,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  X,
} from 'lucide-react';
import {
  ADMIN_EMAIL,
  auth,
  db,
  handleFirestoreError,
  OperationType,
  sendAdminPasswordReset,
  sendAdminVerificationEmail,
  signInAdminWithEmail,
  signOutUser,
} from '../firebase';
import { MOBILE_APPS } from '../data/gcbData';
import {
  AppLinkOverride,
  isValidDownloadUrl,
  sanitizeDownloadHref,
} from './AppDownloadSection';
import {
  AdminManagedAccount,
  AdminMomoTransaction,
  BannerSeverity,
  CURRENCY_SYMBOL,
  ServiceControlState,
  TransactionStatus,
  VerificationStatus,
} from '../hooks/useBankingSandbox';

interface AdminAccountsModalProps {
  isOpen: boolean;
  isVerifiedAdmin: boolean;
  onClose: () => void;
  onFetchManagedAccounts: () => Promise<AdminManagedAccount[]>;
  onAdjustBalance: (params: {
    account: AdminManagedAccount;
    mode: 'add' | 'reduce';
    amount: number;
    note?: string;
  }) => Promise<number>;
  onUpdateVerification: (params: {
    account: AdminManagedAccount;
    status: VerificationStatus;
  }) => Promise<void>;
  serviceControls: ServiceControlState;
  onUpdateServiceControls: (
    next: Omit<ServiceControlState, 'updatedAtMs'>
  ) => Promise<void>;
  onFetchMomoWithdrawals: () => Promise<AdminMomoTransaction[]>;
  onUpdateMomoStatus: (params: {
    item: AdminMomoTransaction;
    nextStatus: TransactionStatus;
  }) => Promise<void>;
  appOverrides?: Record<string, AppLinkOverride>;
}

type AdminTab = 'accounts' | 'momo' | 'banner' | 'app-links';

function formatBalance(currency: AdminManagedAccount['currency'], amount: number) {
  const sym = currency === 'GHS' ? 'GHS' : CURRENCY_SYMBOL[currency];
  return `${sym} ${amount.toLocaleString('en-GH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function AdminAccountsModal({
  isOpen,
  isVerifiedAdmin,
  onClose,
  onFetchManagedAccounts,
  onAdjustBalance,
  onUpdateVerification,
  serviceControls,
  onUpdateServiceControls,
  onFetchMomoWithdrawals,
  onUpdateMomoStatus,
  appOverrides = {},
}: AdminAccountsModalProps) {
  const [user, setUser] = useState<User | null>(auth.currentUser);
  const [adminEmailInput, setAdminEmailInput] = useState('');
  const [adminPasswordInput, setAdminPasswordInput] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authInfoMsg, setAuthInfoMsg] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<AdminTab>('accounts');
  const [managedAccounts, setManagedAccounts] = useState<AdminManagedAccount[]>([]);
  const [loadingAccounts, setLoadingAccounts] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | VerificationStatus>('all');
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const [amountDrafts, setAmountDrafts] = useState<Record<string, string>>({});
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});

  // MoMo queue & service controls drafts
  const [momoQueue, setMomoQueue] = useState<AdminMomoTransaction[]>([]);
  const [loadingMomo, setLoadingMomo] = useState(false);
  const [momoFilter, setMomoFilter] = useState<'all' | TransactionStatus>('all');
  const [momoPausedDraft, setMomoPausedDraft] = useState(serviceControls.momoPaused);
  const [momoPauseReasonDraft, setMomoPauseReasonDraft] = useState(
    serviceControls.momoPauseReason
  );

  // Dashboard statement banner drafts
  const [bannerEnabledDraft, setBannerEnabledDraft] = useState(
    serviceControls.bannerEnabled
  );
  const [bannerTitleDraft, setBannerTitleDraft] = useState(
    serviceControls.bannerTitle
  );
  const [bannerMessageDraft, setBannerMessageDraft] = useState(
    serviceControls.bannerMessage
  );
  const [bannerSeverityDraft, setBannerSeverityDraft] = useState<BannerSeverity>(
    serviceControls.bannerSeverity
  );
  const [savingControls, setSavingControls] = useState(false);

  // App Download Links drafts
  const [selectedLinkAppId, setSelectedLinkAppId] = useState<'gcb-mobile' | 'g-money'>(
    'gcb-mobile'
  );
  const [appPlayDraft, setAppPlayDraft] = useState('');
  const [appIosDraft, setAppIosDraft] = useState('');
  const [appNoteDraft, setAppNoteDraft] = useState('');
  const [savingAppLinks, setSavingAppLinks] = useState(false);

  const selectedBaseApp =
    MOBILE_APPS.find((app) => app.id === selectedLinkAppId) ?? MOBILE_APPS[0];
  const selectedAppOverride = appOverrides[selectedLinkAppId];

  useEffect(() => {
    setAppPlayDraft(
      sanitizeDownloadHref(
        selectedAppOverride?.googlePlayUrl,
        selectedBaseApp.googlePlayUrl
      )
    );
    setAppIosDraft(
      sanitizeDownloadHref(
        selectedAppOverride?.appStoreUrl,
        selectedBaseApp.appStoreUrl
      )
    );
    setAppNoteDraft(selectedAppOverride?.versionNote || selectedBaseApp.versionNote);
  }, [
    selectedLinkAppId,
    selectedAppOverride?.googlePlayUrl,
    selectedAppOverride?.appStoreUrl,
    selectedAppOverride?.versionNote,
    selectedBaseApp.googlePlayUrl,
    selectedBaseApp.appStoreUrl,
    selectedBaseApp.versionNote,
  ]);

  useEffect(() => {
    setMomoPausedDraft(serviceControls.momoPaused);
    setMomoPauseReasonDraft(serviceControls.momoPauseReason);
    setBannerEnabledDraft(serviceControls.bannerEnabled);
    setBannerTitleDraft(serviceControls.bannerTitle);
    setBannerMessageDraft(serviceControls.bannerMessage);
    setBannerSeverityDraft(serviceControls.bannerSeverity);
  }, [serviceControls]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
    });
    return unsub;
  }, []);

  const loadAccounts = useCallback(async () => {
    setLoadingAccounts(true);
    try {
      const list = await onFetchManagedAccounts();
      setManagedAccounts(list);
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to load accounts.',
      });
    } finally {
      setLoadingAccounts(false);
    }
  }, [onFetchManagedAccounts]);

  const loadMomoQueue = useCallback(async () => {
    setLoadingMomo(true);
    try {
      const list = await onFetchMomoWithdrawals();
      setMomoQueue(list);
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to load MoMo withdrawals.',
      });
    } finally {
      setLoadingMomo(false);
    }
  }, [onFetchMomoWithdrawals]);

  useEffect(() => {
    if (isOpen && isVerifiedAdmin) {
      void loadAccounts();
      void loadMomoQueue();
    }
  }, [isOpen, isVerifiedAdmin, loadAccounts, loadMomoQueue]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  const filteredAccounts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return managedAccounts.filter((acc) => {
      if (statusFilter !== 'all' && acc.verificationStatus !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        acc.accountNumber.toLowerCase().includes(q) ||
        acc.ownerName.toLowerCase().includes(q) ||
        (acc.phoneNumber || '').toLowerCase().includes(q) ||
        acc.accountLabel.toLowerCase().includes(q) ||
        acc.accountType.toLowerCase().includes(q) ||
        acc.storageScope.toLowerCase().includes(q)
      );
    });
  }, [managedAccounts, searchQuery, statusFilter]);

  const filteredMomoQueue = useMemo(() => {
    if (momoFilter === 'all') return momoQueue;
    return momoQueue.filter(
      (item) => (item.transaction.status ?? 'completed') === momoFilter
    );
  }, [momoQueue, momoFilter]);

  const pendingMomoCount = useMemo(
    () =>
      momoQueue.filter((item) => (item.transaction.status ?? 'completed') === 'pending')
        .length,
    [momoQueue]
  );

  const counts = useMemo(() => {
    let verified = 0;
    let pending = 0;
    let rejected = 0;
    for (const acc of managedAccounts) {
      if (acc.verificationStatus === 'verified') verified += 1;
      else if (acc.verificationStatus === 'rejected') rejected += 1;
      else pending += 1;
    }
    return {
      total: managedAccounts.length,
      verified,
      pending,
      rejected,
    };
  }, [managedAccounts]);

  if (!isOpen) return null;

  const isAdminEmailMatch = Boolean(user && user.email === ADMIN_EMAIL);

  const handleAdminEmailSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthInfoMsg(null);
    if (!adminEmailInput.trim() || !adminPasswordInput) {
      setAuthError('Enter both administrator email and password.');
      return;
    }
    setAuthBusy(true);
    try {
      await signInAdminWithEmail(adminEmailInput, adminPasswordInput);
      setAdminPasswordInput('');
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Admin sign-in failed. Check credentials.'
      );
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSendVerification = async () => {
    setAuthError(null);
    setAuthInfoMsg(null);
    setAuthBusy(true);
    try {
      await sendAdminVerificationEmail();
      setAuthInfoMsg('Verification email sent. Check your inbox and refresh status.');
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Could not send verification email.'
      );
    } finally {
      setAuthBusy(false);
    }
  };

  const handleRefreshVerification = async () => {
    if (!auth.currentUser) return;
    setAuthError(null);
    setAuthInfoMsg(null);
    setAuthBusy(true);
    try {
      await auth.currentUser.reload();
      await auth.currentUser.getIdToken(true);
      setUser({ ...auth.currentUser });
      if (auth.currentUser.emailVerified) {
        setAuthInfoMsg('Email verified! Loading admin account controls...');
      } else {
        setAuthInfoMsg('Email is still unverified.');
      }
    } catch {
      setAuthError('Could not refresh verification status.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handlePasswordReset = async () => {
    setAuthError(null);
    setAuthInfoMsg(null);
    const targetEmail = adminEmailInput.trim();
    if (!targetEmail) {
      setAuthError('Enter your administrator email first to send a reset link.');
      return;
    }
    setAuthBusy(true);
    try {
      await sendAdminPasswordReset(targetEmail);
      setAuthInfoMsg(`Password reset email sent to ${targetEmail}.`);
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Could not send password reset email.'
      );
    } finally {
      setAuthBusy(false);
    }
  };

  const handleAdminSignOut = async () => {
    setAuthError(null);
    setAuthInfoMsg(null);
    setAuthBusy(true);
    try {
      await signOutUser();
    } finally {
      setAuthBusy(false);
    }
  };

  const handleBalanceChange = async (
    account: AdminManagedAccount,
    mode: 'add' | 'reduce'
  ) => {
    const key = `${account.storageScope}:${account.accountId}`;
    const rawAmount = amountDrafts[key] ?? '100';
    const parsedAmount = Number(rawAmount);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setFeedback({
        type: 'error',
        text: `Enter a valid ${account.currency} amount greater than 0 for ${account.accountNumber}.`,
      });
      return;
    }

    setBusyKey(`${key}:${mode}`);
    setFeedback(null);
    try {
      const nextBalance = await onAdjustBalance({
        account,
        mode,
        amount: parsedAmount,
        note: noteDrafts[key],
      });
      setManagedAccounts((prev) =>
        prev.map((item) =>
          item.storageScope === account.storageScope &&
          item.accountId === account.accountId
            ? { ...item, balance: nextBalance }
            : item
        )
      );
      setFeedback({
        type: 'success',
        text: `${mode === 'add' ? 'Added' : 'Reduced'} ${formatBalance(account.currency, parsedAmount)} on ${account.accountNumber}. New balance: ${formatBalance(account.currency, nextBalance)}.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Balance adjustment failed.',
      });
    } finally {
      setBusyKey(null);
    }
  };

  const handleVerificationChange = async (
    account: AdminManagedAccount,
    status: VerificationStatus
  ) => {
    const key = `${account.storageScope}:${account.accountId}`;
    setBusyKey(`${key}:verify`);
    setFeedback(null);
    try {
      await onUpdateVerification({ account, status });
      setManagedAccounts((prev) =>
        prev.map((item) =>
          item.storageScope === account.storageScope &&
          item.accountId === account.accountId
            ? { ...item, verificationStatus: status }
            : item
        )
      );
      setFeedback({
        type: 'success',
        text: `Account ${account.accountNumber} marked as ${status}.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Verification update failed.',
      });
    } finally {
      setBusyKey(null);
    }
  };

  const handleSaveMomoControls = async (nextPaused?: boolean) => {
    const effectivePaused =
      typeof nextPaused === 'boolean' ? nextPaused : momoPausedDraft;
    setMomoPausedDraft(effectivePaused);
    setSavingControls(true);
    setFeedback(null);
    try {
      await onUpdateServiceControls({
        momoPaused: effectivePaused,
        momoPauseReason:
          momoPauseReasonDraft.trim() ||
          (effectivePaused
            ? 'MoMo withdrawals are temporarily paused and queued pending clearance.'
            : ''),
        bannerEnabled: bannerEnabledDraft,
        bannerTitle: bannerTitleDraft,
        bannerMessage: bannerMessageDraft,
        bannerSeverity: bannerSeverityDraft,
      });
      setFeedback({
        type: 'success',
        text: effectivePaused
          ? 'MoMo withdrawals paused. New MoMo payouts will enter Pending status until cleared.'
          : 'MoMo withdrawals resumed for immediate processing.',
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Could not update MoMo settings.',
      });
    } finally {
      setSavingControls(false);
    }
  };

  const handleSaveBanner = async (overrideEnabled?: boolean) => {
    const effectiveEnabled =
      typeof overrideEnabled === 'boolean' ? overrideEnabled : bannerEnabledDraft;
    if (effectiveEnabled && !bannerMessageDraft.trim()) {
      setFeedback({
        type: 'error',
        text: 'Enter a statement banner message before publishing it to the Banking Dashboard.',
      });
      return;
    }
    setBannerEnabledDraft(effectiveEnabled);
    setSavingControls(true);
    setFeedback(null);
    try {
      await onUpdateServiceControls({
        momoPaused: momoPausedDraft,
        momoPauseReason: momoPauseReasonDraft,
        bannerEnabled: effectiveEnabled,
        bannerTitle: bannerTitleDraft.trim() || 'Service Maintenance Notice',
        bannerMessage: bannerMessageDraft.trim(),
        bannerSeverity: bannerSeverityDraft,
      });
      setFeedback({
        type: 'success',
        text: effectiveEnabled
          ? 'Statement banner published. Customers will see it immediately when opening the Banking Dashboard.'
          : 'Dashboard statement banner hidden.',
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Could not update statement banner.',
      });
    } finally {
      setSavingControls(false);
    }
  };

  const handleLoadMaintenancePreset = () => {
    setBannerEnabledDraft(true);
    setBannerSeverityDraft('warning');
    setBannerTitleDraft('Mobile Money Maintenance Notice');
    setBannerMessageDraft(
      'MoMo service is down due to maintenance and will be recovered 12-4 AM. Thank you for your patience.'
    );
  };

  const handleMomoItemStatus = async (
    item: AdminMomoTransaction,
    nextStatus: TransactionStatus
  ) => {
    const key = `momo:${item.storageScope}:${item.transaction.id}`;
    setBusyKey(key);
    setFeedback(null);
    try {
      await onUpdateMomoStatus({ item, nextStatus });
      setMomoQueue((prev) =>
        prev.map((row) =>
          row.storageScope === item.storageScope &&
          row.transaction.id === item.transaction.id
            ? {
                ...row,
                transaction: {
                  ...row.transaction,
                  status: nextStatus,
                },
              }
            : row
        )
      );
      if (nextStatus === 'cancelled') {
        await loadAccounts();
      }
      setFeedback({
        type: 'success',
        text:
          nextStatus === 'pending'
            ? `MoMo withdrawal ${item.transaction.reference} placed on Pending.`
            : nextStatus === 'completed'
            ? `MoMo withdrawal ${item.transaction.reference} approved and released.`
            : `MoMo withdrawal ${item.transaction.reference} cancelled and refunded.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'Could not update MoMo withdrawal status.',
      });
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Admin Account Management"
    >
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-xs"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="relative z-10 w-full max-w-4xl max-h-[92vh] bg-white rounded-2xl border border-neutral-200 shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-4 sm:px-6 py-4 bg-gradient-to-b from-[#43525E] to-[#3B4954] text-white flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-10 h-10 rounded-xl bg-[#F5B316] text-neutral-950 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <h2 className="font-display text-base sm:text-lg font-bold truncate">
                Admin Operations &amp; Account Management
              </h2>
              <p className="text-xs text-neutral-200 truncate">
                Balances, KYC verification, MoMo withdrawal hold queue &amp; dashboard banners
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-11 h-11 rounded-full hover:bg-white/10 flex items-center justify-center text-white shrink-0"
            aria-label="Close Admin Account Management"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 bg-[#F8FAFC] space-y-5">
          {!user ? (
            <form
              onSubmit={handleAdminEmailSignIn}
              className="max-w-md mx-auto bg-white border border-neutral-200 rounded-2xl p-5 sm:p-6 space-y-4 shadow-xs"
            >
              <div className="text-center space-y-1">
                <div className="w-12 h-12 rounded-full bg-[#FEF3C7] text-[#B45309] flex items-center justify-center mx-auto">
                  <ShieldCheck className="w-6 h-6" />
                </div>
                <h3 className="font-display text-base font-bold text-neutral-950">
                  Admin Sign In Required
                </h3>
                <p className="text-xs text-neutral-600">
                  Sign in with your authorized Firebase Admin email and password to manage customer balances, MoMo withdrawals, and dashboard banners.
                </p>
              </div>

              <div>
                <label
                  htmlFor="modal-admin-email"
                  className="block text-xs font-semibold text-neutral-800 mb-1"
                >
                  Admin Email
                </label>
                <input
                  id="modal-admin-email"
                  type="email"
                  autoComplete="email"
                  value={adminEmailInput}
                  onChange={(e) => setAdminEmailInput(e.target.value)}
                  placeholder="admin@example.com"
                  className="w-full min-h-[44px] px-3.5 py-2.5 bg-white border border-neutral-300 rounded-xl text-sm text-neutral-950 focus:outline-none focus:ring-2 focus:ring-[#F5B316]"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label
                    htmlFor="modal-admin-password"
                    className="block text-xs font-semibold text-neutral-800"
                  >
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={handlePasswordReset}
                    className="text-xs font-medium text-[#1976D2] hover:underline"
                  >
                    Reset password
                  </button>
                </div>
                <input
                  id="modal-admin-password"
                  type="password"
                  autoComplete="current-password"
                  value={adminPasswordInput}
                  onChange={(e) => setAdminPasswordInput(e.target.value)}
                  placeholder="Enter admin password"
                  className="w-full min-h-[44px] px-3.5 py-2.5 bg-white border border-neutral-300 rounded-xl text-sm text-neutral-950 focus:outline-none focus:ring-2 focus:ring-[#F5B316]"
                />
              </div>

              {authError && (
                <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-xl p-3">
                  {authError}
                </p>
              )}
              {authInfoMsg && (
                <p className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl p-3">
                  {authInfoMsg}
                </p>
              )}

              <button
                type="submit"
                disabled={authBusy}
                className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 px-4 py-3 bg-[#43525E] hover:bg-[#34414B] disabled:opacity-60 text-white text-sm font-bold rounded-xl"
              >
                <LogIn className="w-4 h-4 text-[#F5B316]" />
                <span>{authBusy ? 'Signing in...' : 'Sign In as Admin'}</span>
              </button>
            </form>
          ) : isAdminEmailMatch && !user.emailVerified ? (
            <div className="max-w-md mx-auto bg-white border border-neutral-200 rounded-2xl p-6 text-center space-y-4">
              <div className="w-12 h-12 rounded-full bg-amber-100 text-amber-800 flex items-center justify-center mx-auto">
                <MailCheck className="w-6 h-6" />
              </div>
              <h3 className="font-display text-base font-bold text-neutral-950">
                Verify Admin Email
              </h3>
              <p className="text-xs text-neutral-600 leading-relaxed">
                Signed in as <strong className="text-neutral-900">{user.email}</strong>. Verify your email address to unlock Admin account updates.
              </p>
              {authError && (
                <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-xl p-3">
                  {authError}
                </p>
              )}
              {authInfoMsg && (
                <p className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl p-3">
                  {authInfoMsg}
                </p>
              )}
              <div className="space-y-2">
                <button
                  type="button"
                  disabled={authBusy}
                  onClick={handleSendVerification}
                  className="w-full min-h-[44px] bg-[#F5B316] hover:bg-[#E0A10B] text-neutral-950 text-xs font-bold rounded-xl"
                >
                  Send Verification Email
                </button>
                <button
                  type="button"
                  disabled={authBusy}
                  onClick={handleRefreshVerification}
                  className="w-full min-h-[44px] bg-white border border-neutral-300 hover:bg-neutral-50 text-neutral-900 text-xs font-semibold rounded-xl inline-flex items-center justify-center gap-2"
                >
                  <RefreshCw className="w-4 h-4" />
                  <span>Refresh Verification Status</span>
                </button>
                <button
                  type="button"
                  disabled={authBusy}
                  onClick={handleAdminSignOut}
                  className="text-xs text-neutral-600 hover:text-neutral-950 underline pt-1"
                >
                  Sign Out
                </button>
              </div>
            </div>
          ) : !isVerifiedAdmin ? (
            <div className="max-w-md mx-auto bg-white border border-neutral-200 rounded-2xl p-6 text-center space-y-4">
              <h3 className="font-display text-base font-bold text-neutral-950">
                Standard Customer Session
              </h3>
              <p className="text-xs text-neutral-600 leading-relaxed">
                Currently signed in as <strong className="text-neutral-900">{user.email}</strong>. Sign out and sign in with your verified administrator account to adjust balances, manage MoMo withdrawals, or publish banners.
              </p>
              <button
                type="button"
                disabled={authBusy}
                onClick={handleAdminSignOut}
                className="min-h-[44px] px-5 py-2.5 bg-[#43525E] hover:bg-[#34414B] text-white text-xs font-semibold rounded-xl inline-flex items-center gap-2"
              >
                <LogOut className="w-4 h-4" />
                <span>Sign Out &amp; Switch to Admin</span>
              </button>
            </div>
          ) : (
            <>
              {/* Admin Identity + Summary Bar */}
              <div className="bg-white border border-neutral-200 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-4">
                  <div>
                    <p className="text-xs font-bold text-emerald-700 flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>Verified Admin: {user.email}</span>
                    </p>
                    <p className="text-xs text-neutral-600 mt-0.5 tabular-nums">
                      Accounts: {counts.total} · Verified: {counts.verified} · MoMo:{' '}
                      <span
                        className={`font-semibold ${
                          serviceControls.momoPaused ? 'text-amber-700' : 'text-emerald-700'
                        }`}
                      >
                        {serviceControls.momoPaused ? 'Paused (Pending Queue)' : 'Active'}
                      </span>{' '}
                      · Pending MoMo: {pendingMomoCount}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {filteredAccounts.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        const esc = (v: string | number | undefined) => {
                          const s = String(v ?? '');
                          return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
                        };
                        const header = [
                          'Owner Name',
                          'Account Number',
                          'Account Type',
                          'Label',
                          'Currency',
                          'Balance',
                          'Verification Status',
                          'Phone Number',
                          'Ghana Card',
                          'Scope',
                        ];
                        const lines = [
                          header.join(','),
                          ...filteredAccounts.map((a) =>
                            [
                              a.ownerName,
                              a.accountNumber,
                              a.accountType,
                              a.accountLabel,
                              a.currency,
                              a.balance.toFixed(2),
                              a.verificationStatus,
                              a.phoneNumber || '',
                              a.ghanaCardMasked || '',
                              a.storageScope,
                            ]
                              .map(esc)
                              .join(',')
                          ),
                        ];
                        const blob = new Blob([lines.join('\n')], {
                          type: 'text/csv;charset=utf-8;',
                        });
                        const url = URL.createObjectURL(blob);
                        const link = document.createElement('a');
                        link.href = url;
                        link.download = `gcb-admin-accounts-${new Date().toISOString().slice(0, 10)}.csv`;
                        document.body.appendChild(link);
                        link.click();
                        document.body.removeChild(link);
                        URL.revokeObjectURL(url);
                      }}
                      className="min-h-[44px] px-3.5 py-2 bg-neutral-100 hover:bg-neutral-200 text-neutral-900 text-xs font-semibold rounded-xl inline-flex items-center gap-1.5"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Export CSV</span>
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={loadingAccounts || loadingMomo}
                    onClick={() => {
                      void loadAccounts();
                      void loadMomoQueue();
                    }}
                    className="min-h-[44px] px-3.5 py-2 bg-[#43525E] hover:bg-[#34414B] text-white text-xs font-semibold rounded-xl inline-flex items-center gap-1.5 disabled:opacity-60"
                  >
                    <RefreshCw
                      className={`w-3.5 h-3.5 ${
                        loadingAccounts || loadingMomo ? 'animate-spin' : ''
                      }`}
                    />
                    <span>
                      {loadingAccounts || loadingMomo ? 'Refreshing...' : 'Refresh All'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={handleAdminSignOut}
                    className="min-h-[44px] px-3.5 py-2 bg-white hover:bg-neutral-100 border border-neutral-300 text-neutral-800 text-xs font-semibold rounded-xl inline-flex items-center gap-1.5"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Sign Out</span>
                  </button>
                </div>
              </div>

              {/* Admin Operation Tabs */}
              <div
                role="tablist"
                aria-label="Admin sections"
                className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-1.5 bg-neutral-200/80 p-1.5 rounded-2xl"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'accounts'}
                  onClick={() => setActiveTab('accounts')}
                  className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-colors ${
                    activeTab === 'accounts'
                      ? 'bg-white text-neutral-950 shadow-xs'
                      : 'text-neutral-700 hover:text-neutral-950'
                  }`}
                >
                  <ShieldCheck className="w-4 h-4 text-[#B45309]" />
                  <span>Accounts &amp; KYC ({counts.total})</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'momo'}
                  onClick={() => setActiveTab('momo')}
                  className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-colors ${
                    activeTab === 'momo'
                      ? 'bg-white text-neutral-950 shadow-xs'
                      : 'text-neutral-700 hover:text-neutral-950'
                  }`}
                >
                  <Smartphone className="w-4 h-4 text-[#B45309]" />
                  <span>
                    MoMo Queue ({pendingMomoCount})
                  </span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'banner'}
                  onClick={() => setActiveTab('banner')}
                  className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-colors ${
                    activeTab === 'banner'
                      ? 'bg-white text-neutral-950 shadow-xs'
                      : 'text-neutral-700 hover:text-neutral-950'
                  }`}
                >
                  <Megaphone className="w-4 h-4 text-[#B45309]" />
                  <span>
                    Banner {serviceControls.bannerEnabled ? '(Live)' : ''}
                  </span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'app-links'}
                  onClick={() => setActiveTab('app-links')}
                  className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-colors ${
                    activeTab === 'app-links'
                      ? 'bg-white text-neutral-950 shadow-xs'
                      : 'text-neutral-700 hover:text-neutral-950'
                  }`}
                >
                  <Link2 className="w-4 h-4 text-[#B45309]" />
                  <span>App Links</span>
                </button>
              </div>

              {feedback && (
                <div
                  className={`p-3.5 rounded-xl border text-xs flex items-start gap-2 ${
                    feedback.type === 'success'
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                      : 'bg-red-50 border-red-200 text-red-800'
                  }`}
                >
                  {feedback.type === 'success' ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-700" />
                  ) : (
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-700" />
                  )}
                  <span>{feedback.text}</span>
                </div>
              )}

              {/* TAB 1: ACCOUNTS & KYC */}
              {activeTab === 'accounts' && (
                <>
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                    <div className="md:col-span-7 relative">
                      <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="search"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search by account number, phone number, owner name..."
                        className="w-full min-h-[44px] pl-10 pr-4 py-2.5 bg-white border border-neutral-200 rounded-xl text-xs sm:text-sm text-neutral-950 focus:outline-none focus:ring-2 focus:ring-[#F5B316]"
                      />
                    </div>
                    <div className="md:col-span-5 grid grid-cols-4 gap-1 bg-neutral-200/70 p-1 rounded-xl">
                      {(['all', 'pending', 'verified', 'rejected'] as const).map(
                        (st) => (
                          <button
                            key={st}
                            type="button"
                            onClick={() => setStatusFilter(st)}
                            className={`min-h-[38px] px-2 rounded-lg text-[11px] font-semibold capitalize transition-colors ${
                              statusFilter === st
                                ? 'bg-white text-neutral-950 shadow-xs'
                                : 'text-neutral-700 hover:text-neutral-950'
                            }`}
                          >
                            {st}
                          </button>
                        )
                      )}
                    </div>
                  </div>

                  {loadingAccounts && managedAccounts.length === 0 ? (
                    <div className="bg-white border border-neutral-200 rounded-2xl p-8 text-center text-xs text-neutral-500">
                      Loading customer accounts...
                    </div>
                  ) : filteredAccounts.length === 0 ? (
                    <div className="bg-white border border-neutral-200 rounded-2xl p-8 text-center space-y-2">
                      <p className="text-sm font-semibold text-neutral-900">
                        No matching GCB accounts found
                      </p>
                      <p className="text-xs text-neutral-500">
                        Open a free online account from the Hero or Mobile Banking Dashboard and click Refresh All.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {filteredAccounts.map((acc) => {
                        const key = `${acc.storageScope}:${acc.accountId}`;
                        const amountVal = amountDrafts[key] ?? '100.00';
                        const noteVal = noteDrafts[key] ?? '';
                        const isRowBusy = Boolean(busyKey?.startsWith(`${key}:`));

                        return (
                          <div
                            key={key}
                            className="bg-white border border-neutral-200 rounded-2xl p-4 sm:p-5 space-y-4 shadow-xs"
                          >
                            <div className="flex flex-wrap items-start justify-between gap-3">
                              <div className="min-w-0 space-y-0.5">
                                <div className="flex flex-wrap items-center gap-2">
                                  <h3 className="font-display text-sm sm:text-base font-bold text-neutral-950 truncate">
                                    {acc.ownerName}
                                  </h3>
                                  <span className="text-[11px] font-medium text-neutral-500">
                                    · {acc.storageScope === 'cloud' ? 'Cloud Account' : 'Web Browser Account'}
                                  </span>
                                </div>
                                <p className="text-xs text-neutral-700">
                                  {acc.accountLabel} ({acc.accountType}) ·{' '}
                                  <span className="font-mono font-semibold text-neutral-950">
                                    {acc.accountNumber}
                                  </span>
                                </p>
                                {(acc.phoneNumber ||
                                  acc.ghanaCardMasked ||
                                  acc.birthdate ||
                                  acc.faceVerified) && (
                                  <p className="text-[11px] text-neutral-600 pt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                                    {acc.faceVerified && (
                                      <span className="font-semibold text-emerald-700">
                                        Live Face: Verified
                                      </span>
                                    )}
                                    {acc.phoneNumber && (
                                      <span className="font-mono font-semibold text-neutral-900">
                                        · Phone: {acc.phoneNumber}
                                      </span>
                                    )}
                                    {acc.ghanaCardMasked && (
                                      <span className="font-mono">
                                        · Card: {acc.ghanaCardMasked}
                                      </span>
                                    )}
                                    {acc.birthdate && (
                                      <span className="font-mono">
                                        · DOB: {acc.birthdate}
                                      </span>
                                    )}
                                  </p>
                                )}
                              </div>

                              <div className="text-left sm:text-right">
                                <p className="text-[11px] text-neutral-500">
                                  Current Balance
                                </p>
                                <p className="font-mono text-base sm:text-lg font-bold text-neutral-950 tabular-nums">
                                  {formatBalance(acc.currency, acc.balance)}
                                </p>
                              </div>
                            </div>

                            {/* Verification Controls */}
                            <div className="pt-3 border-t border-neutral-100 flex flex-wrap items-center justify-between gap-2.5">
                              <div className="flex items-center gap-1.5 text-xs font-semibold">
                                {acc.verificationStatus === 'verified' ? (
                                  <>
                                    <BadgeCheck className="w-4 h-4 text-emerald-700" />
                                    <span className="text-emerald-700">
                                      Verification Status: Verified
                                    </span>
                                  </>
                                ) : acc.verificationStatus === 'rejected' ? (
                                  <>
                                    <ShieldAlert className="w-4 h-4 text-red-700" />
                                    <span className="text-red-700">
                                      Verification Status: Restricted
                                    </span>
                                  </>
                                ) : (
                                  <>
                                    <Clock className="w-4 h-4 text-amber-700" />
                                    <span className="text-amber-700">
                                      Verification Status: Pending Verification
                                    </span>
                                  </>
                                )}
                              </div>

                              <div className="flex flex-wrap items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={
                                    isRowBusy || acc.verificationStatus === 'verified'
                                  }
                                  onClick={() =>
                                    void handleVerificationChange(acc, 'verified')
                                  }
                                  className={`min-h-[44px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                                    acc.verificationStatus === 'verified'
                                      ? 'bg-emerald-700 text-white'
                                      : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200'
                                  }`}
                                >
                                  Verify Account
                                </button>
                                <button
                                  type="button"
                                  disabled={
                                    isRowBusy || acc.verificationStatus === 'pending'
                                  }
                                  onClick={() =>
                                    void handleVerificationChange(acc, 'pending')
                                  }
                                  className={`min-h-[44px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                                    acc.verificationStatus === 'pending'
                                      ? 'bg-amber-600 text-white'
                                      : 'bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200'
                                  }`}
                                >
                                  Set Pending
                                </button>
                                <button
                                  type="button"
                                  disabled={
                                    isRowBusy || acc.verificationStatus === 'rejected'
                                  }
                                  onClick={() =>
                                    void handleVerificationChange(acc, 'rejected')
                                  }
                                  className={`min-h-[44px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                                    acc.verificationStatus === 'rejected'
                                      ? 'bg-red-700 text-white'
                                      : 'bg-red-50 hover:bg-red-100 text-red-800 border border-red-200'
                                  }`}
                                >
                                  Restrict / Reject
                                </button>
                              </div>
                            </div>

                            {/* Quick Amount Fill Chips */}
                            <div className="pt-2 border-t border-neutral-100 flex flex-wrap items-center gap-1.5">
                              <span className="text-[11px] font-semibold text-neutral-500 mr-1">
                                Quick Amount:
                              </span>
                              {[100, 500, 1000, 5000].map((preset) => (
                                <button
                                  key={preset}
                                  type="button"
                                  onClick={() =>
                                    setAmountDrafts((prev) => ({
                                      ...prev,
                                      [key]: preset.toFixed(2),
                                    }))
                                  }
                                  className={`min-h-[34px] px-2.5 py-1 rounded-lg text-[11px] font-mono font-semibold border transition-colors ${
                                    Number(amountVal) === preset
                                      ? 'bg-[#43525E] text-white border-[#43525E]'
                                      : 'bg-neutral-50 hover:bg-neutral-100 text-neutral-800 border-neutral-200'
                                  }`}
                                >
                                  {preset.toLocaleString()}
                                </button>
                              ))}
                            </div>

                            {/* Add & Reduce Money Controls */}
                            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
                              <div className="sm:col-span-3">
                                <label className="block text-[11px] font-semibold text-neutral-600 mb-1">
                                  Amount ({acc.currency})
                                </label>
                                <input
                                  type="number"
                                  step="0.01"
                                  min="0.01"
                                  max="1000000"
                                  value={amountVal}
                                  onChange={(e) =>
                                    setAmountDrafts((prev) => ({
                                      ...prev,
                                      [key]: e.target.value,
                                    }))
                                  }
                                  className="w-full min-h-[44px] px-3 py-2 bg-neutral-50 border border-neutral-200 rounded-xl text-xs font-mono text-neutral-950 focus:outline-none focus:ring-2 focus:ring-[#F5B316]"
                                />
                              </div>
                              <div className="sm:col-span-4">
                                <label className="block text-[11px] font-semibold text-neutral-600 mb-1">
                                  Adjustment Note
                                </label>
                                <input
                                  type="text"
                                  value={noteVal}
                                  onChange={(e) =>
                                    setNoteDrafts((prev) => ({
                                      ...prev,
                                      [key]: e.target.value,
                                    }))
                                  }
                                  maxLength={140}
                                  placeholder="Optional credit/debit reason"
                                  className="w-full min-h-[44px] px-3 py-2 bg-neutral-50 border border-neutral-200 rounded-xl text-xs text-neutral-950 focus:outline-none focus:ring-2 focus:ring-[#F5B316]"
                                />
                              </div>
                              <div className="sm:col-span-5 grid grid-cols-2 gap-2">
                                <button
                                  type="button"
                                  disabled={isRowBusy}
                                  onClick={() => void handleBalanceChange(acc, 'add')}
                                  className="min-h-[44px] px-3 py-2 bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white text-xs font-bold rounded-xl inline-flex items-center justify-center gap-1.5"
                                >
                                  <Plus className="w-4 h-4 shrink-0" />
                                  <span>Add Money</span>
                                </button>
                                <button
                                  type="button"
                                  disabled={isRowBusy}
                                  onClick={() => void handleBalanceChange(acc, 'reduce')}
                                  className="min-h-[44px] px-3 py-2 bg-neutral-900 hover:bg-neutral-800 disabled:opacity-60 text-white text-xs font-bold rounded-xl inline-flex items-center justify-center gap-1.5"
                                >
                                  <Minus className="w-4 h-4 shrink-0" />
                                  <span>Reduce Money</span>
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </>
              )}

              {/* TAB 2: MOMO WITHDRAWAL PAUSE & PENDING QUEUE */}
              {activeTab === 'momo' && (
                <div className="space-y-4">
                  <div className="bg-white border border-neutral-200 rounded-2xl p-4 sm:p-5 space-y-4 shadow-xs">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1 max-w-xl">
                        <h3 className="font-display text-sm sm:text-base font-bold text-neutral-950">
                          Mobile Money (MoMo) Withdrawal Switch
                        </h3>
                        <p className="text-xs text-neutral-600 leading-relaxed">
                          When paused, customer MoMo withdrawals still reserve funds cleanly and enter{' '}
                          <strong className="text-amber-800">Pending</strong> status until you release or refund them below.
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={savingControls}
                          onClick={() => void handleSaveMomoControls(true)}
                          className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${
                            momoPausedDraft
                              ? 'bg-amber-600 text-white'
                              : 'bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300'
                          }`}
                        >
                          <PauseCircle className="w-4 h-4 shrink-0" />
                          <span>Pause MoMo</span>
                        </button>
                        <button
                          type="button"
                          disabled={savingControls}
                          onClick={() => void handleSaveMomoControls(false)}
                          className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${
                            !momoPausedDraft
                              ? 'bg-emerald-700 text-white'
                              : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-300'
                          }`}
                        >
                          <PlayCircle className="w-4 h-4 shrink-0" />
                          <span>Resume Live</span>
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end pt-2 border-t border-neutral-100">
                      <div className="sm:col-span-9">
                        <label
                          htmlFor="admin-momo-pause-reason"
                          className="block text-[11px] font-semibold text-neutral-600 mb-1"
                        >
                          Customer Notice During MoMo Pause
                        </label>
                        <input
                          id="admin-momo-pause-reason"
                          type="text"
                          value={momoPauseReasonDraft}
                          onChange={(e) => setMomoPauseReasonDraft(e.target.value)}
                          maxLength={200}
                          placeholder="e.g. Scheduled MoMo switch maintenance 12-4 AM; withdrawals queued on pending."
                          className="w-full min-h-[44px] px-3.5 py-2 bg-neutral-50 border border-neutral-200 rounded-xl text-xs text-neutral-950 focus:outline-none focus:ring-2 focus:ring-[#F5B316]"
                        />
                      </div>
                      <div className="sm:col-span-3">
                        <button
                          type="button"
                          disabled={savingControls}
                          onClick={() => void handleSaveMomoControls()}
                          className="w-full min-h-[44px] px-3 py-2 bg-[#43525E] hover:bg-[#34414B] text-white text-xs font-bold rounded-xl disabled:opacity-60"
                        >
                          {savingControls ? 'Saving...' : 'Save Reason'}
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Queue Filters */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="font-display text-sm font-bold text-neutral-950">
                      MoMo Withdrawal Transactions ({filteredMomoQueue.length})
                    </h4>
                    <div className="grid grid-cols-4 gap-1 bg-neutral-200/70 p-1 rounded-xl">
                      {(['all', 'pending', 'completed', 'cancelled'] as const).map(
                        (st) => (
                          <button
                            key={st}
                            type="button"
                            onClick={() => setMomoFilter(st)}
                            className={`min-h-[36px] px-2.5 rounded-lg text-[11px] font-semibold capitalize transition-colors ${
                              momoFilter === st
                                ? 'bg-white text-neutral-950 shadow-xs'
                                : 'text-neutral-700 hover:text-neutral-950'
                            }`}
                          >
                            {st}
                          </button>
                        )
                      )}
                    </div>
                  </div>

                  {loadingMomo && momoQueue.length === 0 ? (
                    <div className="bg-white border border-neutral-200 rounded-2xl p-8 text-center text-xs text-neutral-500">
                      Loading Mobile Money withdrawals...
                    </div>
                  ) : filteredMomoQueue.length === 0 ? (
                    <div className="bg-white border border-neutral-200 rounded-2xl p-8 text-center text-xs text-neutral-500">
                      No Mobile Money withdrawals match this filter yet.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {filteredMomoQueue.map((item) => {
                        const txn = item.transaction;
                        const txnStatus = txn.status ?? 'completed';
                        const rowKey = `momo:${item.storageScope}:${txn.id}`;
                        const isBusy = busyKey === rowKey;
                        const fee = txn.fee ?? 0;

                        return (
                          <div
                            key={rowKey}
                            className="bg-white border border-neutral-200 rounded-2xl p-4 space-y-3 shadow-xs"
                          >
                            <div className="flex flex-wrap items-start justify-between gap-3">
                              <div className="min-w-0 space-y-0.5">
                                <div className="flex flex-wrap items-center gap-2">
                                  <p className="text-sm font-bold text-neutral-950 truncate">
                                    {txn.counterparty}
                                  </p>
                                  <span
                                    className={`text-[11px] font-bold capitalize ${
                                      txnStatus === 'pending'
                                        ? 'text-amber-700'
                                        : txnStatus === 'cancelled'
                                        ? 'text-red-700'
                                        : 'text-emerald-700'
                                    }`}
                                  >
                                    · {txnStatus}
                                  </span>
                                </div>
                                <p className="text-xs text-neutral-600">
                                  Sender: <strong className="text-neutral-900">{item.ownerName}</strong>{' '}
                                  ({txn.senderAccountNumber || txn.accountLabel})
                                </p>
                                <p className="text-[11px] text-neutral-500 font-mono">
                                  {txn.recipientBank || 'Mobile Money'} ·{' '}
                                  {txn.recipientAccount || 'Wallet'} · Ref: {txn.reference}
                                </p>
                              </div>

                              <div className="text-left sm:text-right">
                                <p className="font-mono text-base font-extrabold text-neutral-950 tabular-nums">
                                  {formatBalance(txn.currency, txn.amount)}
                                </p>
                                {fee > 0 && (
                                  <p className="text-[11px] text-neutral-500 font-mono tabular-nums">
                                    + Fee {formatBalance(txn.currency, fee)}
                                  </p>
                                )}
                              </div>
                            </div>

                            {txnStatus !== 'cancelled' && (
                              <div className="pt-3 border-t border-neutral-100 flex flex-wrap items-center justify-end gap-2">
                                {txnStatus !== 'pending' && (
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() =>
                                      void handleMomoItemStatus(item, 'pending')
                                    }
                                    className="min-h-[44px] px-3.5 py-2 bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 text-xs font-bold rounded-xl"
                                  >
                                    Put on Pending
                                  </button>
                                )}
                                {txnStatus === 'pending' && (
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() =>
                                      void handleMomoItemStatus(item, 'completed')
                                    }
                                    className="min-h-[44px] px-3.5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold rounded-xl"
                                  >
                                    Approve &amp; Release
                                  </button>
                                )}
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() =>
                                    void handleMomoItemStatus(item, 'cancelled')
                                  }
                                  className="min-h-[44px] px-3.5 py-2 bg-red-50 hover:bg-red-100 border border-red-200 text-red-800 text-xs font-bold rounded-xl"
                                >
                                  Cancel &amp; Refund
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* TAB 3: DASHBOARD STATEMENT BANNER */}
              {activeTab === 'banner' && (
                <div className="bg-white border border-neutral-200 rounded-2xl p-4 sm:p-6 space-y-4 shadow-xs">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1 max-w-xl">
                      <h3 className="font-display text-sm sm:text-base font-bold text-neutral-950">
                        Banking Dashboard Statement Banner
                      </h3>
                      <p className="text-xs text-neutral-600 leading-relaxed">
                        Publish an official statement banner that appears immediately upon opening the Banking Dashboard (for example, scheduled MoMo maintenance recovery windows).
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={handleLoadMaintenancePreset}
                      className="min-h-[40px] px-3.5 py-2 bg-[#FEF3C7] hover:bg-[#FDE68A] border border-[#F5B316] text-neutral-950 text-xs font-bold rounded-xl"
                    >
                      Load 12–4 AM Maintenance Preset
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label
                        htmlFor="admin-banner-title"
                        className="block text-xs font-semibold text-neutral-800 mb-1"
                      >
                        Statement Headline
                      </label>
                      <input
                        id="admin-banner-title"
                        type="text"
                        value={bannerTitleDraft}
                        onChange={(e) => setBannerTitleDraft(e.target.value)}
                        maxLength={80}
                        placeholder="Mobile Money Maintenance Notice"
                        className="w-full min-h-[44px] px-3.5 py-2.5 bg-white border border-neutral-300 rounded-xl text-sm text-neutral-950 focus:outline-none focus:ring-2 focus:ring-[#F5B316]"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="admin-banner-severity"
                        className="block text-xs font-semibold text-neutral-800 mb-1"
                      >
                        Notice Tone
                      </label>
                      <select
                        id="admin-banner-severity"
                        value={bannerSeverityDraft}
                        onChange={(e) =>
                          setBannerSeverityDraft(e.target.value as BannerSeverity)
                        }
                        className="w-full min-h-[44px] px-3 py-2.5 bg-white border border-neutral-300 rounded-xl text-sm font-medium text-neutral-950 focus:outline-none focus:ring-2 focus:ring-[#F5B316]"
                      >
                        <option value="warning">Maintenance / Amber Warning</option>
                        <option value="critical">Outage / Red Alert</option>
                        <option value="info">Service Advisory / Neutral</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="admin-banner-msg"
                      className="block text-xs font-semibold text-neutral-800 mb-1"
                    >
                      Statement Message (Displayed on Banking Dashboard Open)
                    </label>
                    <textarea
                      id="admin-banner-msg"
                      rows={3}
                      value={bannerMessageDraft}
                      onChange={(e) => setBannerMessageDraft(e.target.value)}
                      maxLength={280}
                      placeholder="MoMo service is down due to maintenance and will be recovered 12-4 AM. Thank you for your patience."
                      className="w-full px-3.5 py-2.5 bg-white border border-neutral-300 rounded-xl text-sm text-neutral-950 focus:outline-none focus:ring-2 focus:ring-[#F5B316]"
                    />
                  </div>

                  {/* Live Preview */}
                  {bannerMessageDraft.trim() && (
                    <div className="space-y-1.5">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                        Live Dashboard Preview
                      </p>
                      <div
                        className={`p-3.5 rounded-xl border text-xs flex items-start gap-2.5 ${
                          bannerSeverityDraft === 'critical'
                            ? 'bg-red-50 border-red-200 text-red-900'
                            : bannerSeverityDraft === 'info'
                            ? 'bg-sky-50 border-sky-200 text-sky-950'
                            : 'bg-amber-50 border-amber-200 text-amber-950'
                        }`}
                      >
                        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                        <div>
                          <p className="font-bold">
                            {bannerTitleDraft.trim() || 'Service Maintenance Notice'}
                          </p>
                          <p className="mt-0.5 leading-relaxed">
                            {bannerMessageDraft}
                          </p>
                        </div>
                      </div>
                    </div>
                  )}

                  <div className="pt-2 border-t border-neutral-100 flex flex-wrap items-center justify-between gap-2.5">
                    <label className="inline-flex items-center gap-2 text-xs font-semibold text-neutral-800 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={bannerEnabledDraft}
                        onChange={(e) => setBannerEnabledDraft(e.target.checked)}
                        className="w-4 h-4 accent-[#43525E]"
                      />
                      <span>Banner active upon opening Banking Dashboard</span>
                    </label>

                    <div className="flex flex-wrap items-center gap-2">
                      {serviceControls.bannerEnabled && (
                        <button
                          type="button"
                          disabled={savingControls}
                          onClick={() => void handleSaveBanner(false)}
                          className="min-h-[44px] px-4 py-2 bg-white hover:bg-neutral-100 border border-neutral-300 text-neutral-800 text-xs font-semibold rounded-xl"
                        >
                          Hide Banner
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={savingControls}
                        onClick={() => void handleSaveBanner(true)}
                        className="min-h-[44px] px-4 py-2 bg-[#43525E] hover:bg-[#34414B] text-white text-xs font-bold rounded-xl disabled:opacity-60"
                      >
                        {savingControls ? 'Publishing...' : 'Publish Statement Banner'}
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* ==================== TAB 4: APP DOWNLOAD LINKS ==================== */}
              {activeTab === 'app-links' && (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!user || !isVerifiedAdmin) return;
                    setFeedback(null);
                    const cleanPlay = appPlayDraft.trim();
                    const cleanIos = appIosDraft.trim();
                    const cleanNote = appNoteDraft.trim();

                    if (!isValidDownloadUrl(cleanPlay)) {
                      setFeedback({
                        type: 'error',
                        text: 'Android download link must be a valid http:// or https:// URL (8–2048 characters).',
                      });
                      return;
                    }
                    if (!isValidDownloadUrl(cleanIos)) {
                      setFeedback({
                        type: 'error',
                        text: 'iOS download link must be a valid http:// or https:// URL (8–2048 characters).',
                      });
                      return;
                    }
                    if (cleanNote.length < 3 || cleanNote.length > 120) {
                      setFeedback({
                        type: 'error',
                        text: 'Release / compatibility note must be 3–120 characters.',
                      });
                      return;
                    }

                    setSavingAppLinks(true);
                    const path = `app_links/${selectedLinkAppId}`;
                    try {
                      await setDoc(doc(db, 'app_links', selectedLinkAppId), {
                        appId: selectedLinkAppId,
                        googlePlayUrl: cleanPlay,
                        appStoreUrl: cleanIos,
                        versionNote: cleanNote,
                        updatedBy: user.uid,
                        updatedAt: serverTimestamp(),
                      });
                      setFeedback({
                        type: 'success',
                        text: `Updated download links for ${selectedBaseApp.name}.`,
                      });
                    } catch (err) {
                      handleFirestoreError(err, OperationType.WRITE, path);
                    } finally {
                      setSavingAppLinks(false);
                    }
                  }}
                  className="bg-white border border-neutral-200 rounded-2xl p-4 sm:p-5 space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="font-display text-sm sm:text-base font-bold text-neutral-950">
                        App Download Links Manager
                      </h3>
                      <p className="text-xs text-neutral-600 mt-0.5">
                        Use any valid <span className="font-mono">http://</span> or{' '}
                        <span className="font-mono">https://</span> URL (store page, direct download, TestFlight, or custom website) for Android &amp; iOS buttons across the site.
                      </p>
                    </div>

                    <div className="inline-flex items-center gap-1 p-1 bg-neutral-100 rounded-xl border border-neutral-200">
                      <button
                        type="button"
                        onClick={() => setSelectedLinkAppId('gcb-mobile')}
                        className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                          selectedLinkAppId === 'gcb-mobile'
                            ? 'bg-[#43525E] text-white'
                            : 'text-neutral-700 hover:text-neutral-950'
                        }`}
                      >
                        GCB Mobile App
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelectedLinkAppId('g-money')}
                        className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                          selectedLinkAppId === 'g-money'
                            ? 'bg-[#43525E] text-white'
                            : 'text-neutral-700 hover:text-neutral-950'
                        }`}
                      >
                        G-Money Wallet
                      </button>
                    </div>
                  </div>

                  <div className="space-y-3">
                    <div>
                      <label
                        htmlFor="modal-admin-play-url"
                        className="block text-xs font-semibold text-neutral-800 mb-1"
                      >
                        Android Download Link (Google Play or Any Link)
                      </label>
                      <div className="flex items-center gap-2">
                        <input
                          id="modal-admin-play-url"
                          type="url"
                          value={appPlayDraft}
                          onChange={(e) => setAppPlayDraft(e.target.value)}
                          placeholder="https://example.com/gcb-mobile-android"
                          maxLength={2048}
                          className="flex-1 min-h-[44px] px-3 py-2 bg-white border border-neutral-300 rounded-xl text-xs font-mono text-neutral-900 focus:outline-none focus:ring-2 focus:ring-[#F5B316]"
                        />
                        {isValidDownloadUrl(appPlayDraft) && (
                          <a
                            href={appPlayDraft.trim()}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="min-h-[44px] px-3 py-2 bg-neutral-100 hover:bg-neutral-200 text-neutral-800 rounded-xl inline-flex items-center gap-1 text-xs font-semibold shrink-0"
                            title="Test Android link"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            <span>Test</span>
                          </a>
                        )}
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="modal-admin-ios-url"
                        className="block text-xs font-semibold text-neutral-800 mb-1"
                      >
                        iOS Download Link (App Store or Any Link)
                      </label>
                      <div className="flex items-center gap-2">
                        <input
                          id="modal-admin-ios-url"
                          type="url"
                          value={appIosDraft}
                          onChange={(e) => setAppIosDraft(e.target.value)}
                          placeholder="https://example.com/gcb-mobile-ios"
                          maxLength={2048}
                          className="flex-1 min-h-[44px] px-3 py-2 bg-white border border-neutral-300 rounded-xl text-xs font-mono text-neutral-900 focus:outline-none focus:ring-2 focus:ring-[#F5B316]"
                        />
                        {isValidDownloadUrl(appIosDraft) && (
                          <a
                            href={appIosDraft.trim()}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="min-h-[44px] px-3 py-2 bg-neutral-100 hover:bg-neutral-200 text-neutral-800 rounded-xl inline-flex items-center gap-1 text-xs font-semibold shrink-0"
                            title="Test iOS link"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            <span>Test</span>
                          </a>
                        )}
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="modal-admin-version-note"
                        className="block text-xs font-semibold text-neutral-800 mb-1"
                      >
                        Release / Compatibility Note
                      </label>
                      <input
                        id="modal-admin-version-note"
                        type="text"
                        value={appNoteDraft}
                        onChange={(e) => setAppNoteDraft(e.target.value)}
                        maxLength={120}
                        className="w-full min-h-[44px] px-3 py-2 bg-white border border-neutral-300 rounded-xl text-xs text-neutral-900 focus:outline-none focus:ring-2 focus:ring-[#F5B316]"
                      />
                    </div>
                  </div>

                  <div className="pt-2 border-t border-neutral-100 flex flex-wrap items-center justify-between gap-2.5">
                    {selectedAppOverride ? (
                      <button
                        type="button"
                        disabled={savingAppLinks}
                        onClick={async () => {
                          if (!isVerifiedAdmin) return;
                          setSavingAppLinks(true);
                          setFeedback(null);
                          const path = `app_links/${selectedLinkAppId}`;
                          try {
                            await deleteDoc(doc(db, 'app_links', selectedLinkAppId));
                            setFeedback({
                              type: 'success',
                              text: `Restored default download links for ${selectedBaseApp.name}.`,
                            });
                          } catch (err) {
                            handleFirestoreError(err, OperationType.DELETE, path);
                          } finally {
                            setSavingAppLinks(false);
                          }
                        }}
                        className="min-h-[44px] px-3.5 py-2 bg-white hover:bg-neutral-100 border border-neutral-300 text-neutral-800 text-xs font-semibold rounded-xl inline-flex items-center gap-1.5"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Reset to Default Links</span>
                      </button>
                    ) : (
                      <span className="text-xs text-neutral-500">
                        Using built-in default links for {selectedBaseApp.name}.
                      </span>
                    )}

                    <button
                      type="submit"
                      disabled={savingAppLinks}
                      className="min-h-[44px] px-4 py-2 bg-[#F5B316] hover:bg-[#E0A10B] text-neutral-950 text-xs font-bold rounded-xl disabled:opacity-60"
                    >
                      {savingAppLinks ? 'Saving Links...' : 'Save Download Links'}
                    </button>
                  </div>
                </form>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
