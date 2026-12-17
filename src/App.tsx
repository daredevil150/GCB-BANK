import React, { useCallback, useEffect, useState } from 'react';
import { ArrowRight, Check, X } from 'lucide-react';
import { collection, limit, onSnapshot, query } from 'firebase/firestore';
import { Navbar } from './components/Navbar';
import { SidebarDrawer } from './components/SidebarDrawer';
import { SearchModal } from './components/SearchModal';
import { HeroCarousel } from './components/HeroCarousel';
import { ServicesSection } from './components/ServicesSection';
import { GuidesSection } from './components/GuidesSection';
import { NewsSection } from './components/NewsSection';
import { AppDownloadSection, AppLinkOverride } from './components/AppDownloadSection';
import { RatesAndBranchesSection } from './components/RatesAndBranchesSection';
import { FloatingSupport } from './components/FloatingSupport';
import { Footer } from './components/Footer';
import { MobileBankingLoginModal } from './components/MobileBankingLoginModal';
import { MobileBankingDashboard } from './components/MobileBankingDashboard';
import { AdminAccountsModal } from './components/AdminAccountsModal';
import { TopMenuItem } from './data/gcbData';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  GcbCustomerProfile,
  SandboxAccount,
  useBankingSandbox,
} from './hooks/useBankingSandbox';

interface CustomerSession {
  name: string;
  lastLoginLabel: string;
  loggedIn: boolean;
}

const CUSTOMER_SESSION_KEY = 'gcb_customer_session_v1';

function formatLoginTimestamp(date = new Date()): string {
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const yyyy = date.getFullYear();
  let hours = date.getHours();
  const minutes = String(date.getMinutes()).padStart(2, '0');
  const ampm = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12 || 12;
  return `${dd}-${mm}-${yyyy} ${String(hours).padStart(2, '0')}:${minutes} ${ampm}`;
}

function loadCustomerSession(): CustomerSession {
  try {
    const raw = localStorage.getItem(CUSTOMER_SESSION_KEY);
    if (!raw) {
      return {
        name: '',
        lastLoginLabel: formatLoginTimestamp(),
        loggedIn: false,
      };
    }
    const parsed = JSON.parse(raw) as Partial<CustomerSession>;
    return {
      name:
        typeof parsed.name === 'string' && parsed.name.trim().length >= 2
          ? parsed.name.trim()
          : '',
      lastLoginLabel:
        typeof parsed.lastLoginLabel === 'string' && parsed.lastLoginLabel
          ? parsed.lastLoginLabel
          : formatLoginTimestamp(),
      loggedIn: Boolean(parsed.loggedIn),
    };
  } catch {
    return {
      name: '',
      lastLoginLabel: formatLoginTimestamp(),
      loggedIn: false,
    };
  }
}

export default function App() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarExpandedId, setSidebarExpandedId] = useState<string | undefined>(undefined);
  const [searchOpen, setSearchOpen] = useState(false);
  const [activeTopMenuModal, setActiveTopMenuModal] = useState<TopMenuItem | null>(null);
  const [appOverrides, setAppOverrides] = useState<Record<string, AppLinkOverride>>({});
  const [selectedAccountIdForTx, setSelectedAccountIdForTx] = useState<string>('');
  const [loginModalOpen, setLoginModalOpen] = useState(false);
  const [adminAccountsModalOpen, setAdminAccountsModalOpen] = useState(false);
  const [customerSession, setCustomerSession] = useState<CustomerSession>(() =>
    loadCustomerSession()
  );
  const [activeView, setActiveView] = useState<'public' | 'dashboard'>(() =>
    loadCustomerSession().loggedIn ? 'dashboard' : 'public'
  );

  const sandbox = useBankingSandbox();

  useEffect(() => {
    try {
      localStorage.setItem(CUSTOMER_SESSION_KEY, JSON.stringify(customerSession));
    } catch {
      // Ignore storage errors
    }
  }, [customerSession]);

  useEffect(() => {
    const appLinksPath = 'app_links';
    const q = query(collection(db, appLinksPath), limit(10));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const next: Record<string, AppLinkOverride> = {};
        snap.docs.forEach((d) => {
          const data = d.data() as AppLinkOverride;
          if (data.appId) {
            next[data.appId] = data;
          }
        });
        setAppOverrides(next);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, appLinksPath);
      }
    );
    return unsub;
  }, []);

  const handleOpenSidebar = useCallback((initialExpandedId?: string) => {
    setSidebarExpandedId(initialExpandedId);
    setSidebarOpen(true);
  }, []);

  const handleNavigate = useCallback((sectionId: string) => {
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, []);

  useEffect(() => {
    if (!activeTopMenuModal) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActiveTopMenuModal(null);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [activeTopMenuModal]);

  const handleOpenBankingLogin = useCallback(
    (directCustomerName?: string) => {
      if (directCustomerName && directCustomerName.trim().length >= 2) {
        setCustomerSession({
          name: directCustomerName.trim().slice(0, 60),
          lastLoginLabel: formatLoginTimestamp(),
          loggedIn: true,
        });
        setLoginModalOpen(false);
        setActiveView('dashboard');
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      if (customerSession.loggedIn || sandbox.isCloudSynced) {
        setActiveView('dashboard');
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      setLoginModalOpen(true);
    },
    [customerSession.loggedIn, sandbox.isCloudSynced]
  );

  const handleGoogleLogin = useCallback(async () => {
    let signedInUser = null;
    if (!sandbox.isCloudSynced) {
      signedInUser = await sandbox.signInToSync();
      if (!signedInUser) return;
    }
    const freshName =
      sandbox.customerProfile?.fullName ||
      signedInUser?.displayName ||
      sandbox.userDisplayName ||
      (signedInUser?.email ? signedInUser.email.split('@')[0] : '') ||
      (sandbox.userEmail ? sandbox.userEmail.split('@')[0] : '');

    setCustomerSession((prev) => ({
      name: freshName || prev.name || 'GCB Customer',
      lastLoginLabel: formatLoginTimestamp(),
      loggedIn: true,
    }));
    setLoginModalOpen(false);
    setActiveView('dashboard');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [sandbox]);

  const handleQuickCustomerLogin = useCallback((name: string) => {
    setCustomerSession({
      name,
      lastLoginLabel: formatLoginTimestamp(),
      loggedIn: true,
    });
    setLoginModalOpen(false);
    setActiveView('dashboard');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleLogout = useCallback(async () => {
    if (sandbox.isCloudSynced) {
      await sandbox.signOutAccount();
    }
    setCustomerSession((prev) => ({
      ...prev,
      loggedIn: false,
    }));
    setActiveView('public');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [sandbox]);

  const handleSignUpCompleted = useCallback(
    (result: {
      profile: GcbCustomerProfile;
      startupAccount: SandboxAccount;
    }) => {
      setCustomerSession((prev) => ({
        ...prev,
        name: result.profile.fullName,
      }));
    },
    []
  );

  const gcbMobileOverride = appOverrides['gcb-mobile'];
  const registeredCustomerName =
    sandbox.customerProfile?.fullName ||
    (sandbox.isCloudSynced && sandbox.userDisplayName
      ? sandbox.userDisplayName
      : customerSession.name);
  const effectiveCustomerName = registeredCustomerName || 'GCB Customer';
  const isLoggedIn = Boolean(customerSession.loggedIn || sandbox.isCloudSynced);

  if (activeView === 'dashboard') {
    return (
      <>
        <MobileBankingDashboard
          customerName={effectiveCustomerName}
          customerPhone={sandbox.customerProfile?.phoneNumber}
          lastLoginLabel={customerSession.lastLoginLabel}
          isCloudSynced={sandbox.isCloudSynced}
          isVerifiedAdmin={sandbox.isVerifiedAdmin}
          userEmail={sandbox.userEmail}
          accounts={sandbox.accounts}
          transactions={sandbox.transactions}
          customerProfile={sandbox.customerProfile}
          serviceControls={sandbox.serviceControls}
          isSignedUpWithGcb={sandbox.isSignedUpWithGcb}
          onSignUpWithGcb={sandbox.signUpWithGcb}
          onSignUpCompleted={handleSignUpCompleted}
          onCreateAccount={sandbox.createAccount}
          onExecuteTransaction={sandbox.executeTransaction}
          onLookupGcbAccount={sandbox.lookupGcbAccount}
          onExecuteGcbTransfer={sandbox.executeGcbTransfer}
          onOpenAdminAccounts={() => setAdminAccountsModalOpen(true)}
          onLogout={handleLogout}
          onExitToWebsite={() => {
            setActiveView('public');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
        />
        <AdminAccountsModal
          isOpen={adminAccountsModalOpen}
          isVerifiedAdmin={sandbox.isVerifiedAdmin}
          onClose={() => setAdminAccountsModalOpen(false)}
          onFetchManagedAccounts={sandbox.adminFetchManagedAccounts}
          onAdjustBalance={sandbox.adminAdjustAccountBalance}
          onUpdateVerification={sandbox.adminUpdateVerification}
          serviceControls={sandbox.serviceControls}
          onUpdateServiceControls={sandbox.adminUpdateServiceControls}
          onFetchMomoWithdrawals={sandbox.adminFetchMomoWithdrawals}
          onUpdateMomoStatus={sandbox.adminUpdateMomoTransactionStatus}
          appOverrides={appOverrides}
        />
      </>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-white text-neutral-900">
      <Navbar
        onOpenSidebar={handleOpenSidebar}
        onOpenSearch={() => setSearchOpen(true)}
        onNavigate={handleNavigate}
        onOpenBankingLogin={handleOpenBankingLogin}
        isLoggedIn={isLoggedIn}
      />

      <main className="flex-1">
        <HeroCarousel
          onNavigate={handleNavigate}
          onOpenSidebar={handleOpenSidebar}
          onOpenSearch={() => setSearchOpen(true)}
          onOpenBankingLogin={handleOpenBankingLogin}
          isLoggedIn={isLoggedIn}
          accounts={sandbox.accounts}
          customerProfile={sandbox.customerProfile}
          isSignedUpWithGcb={sandbox.isSignedUpWithGcb}
          onSignUpWithGcb={sandbox.signUpWithGcb}
          onSignUpCompleted={handleSignUpCompleted}
          onCreateAccount={sandbox.createAccount}
          onDeleteAccount={sandbox.deleteAccount}
          onSelectAccountForTransaction={setSelectedAccountIdForTx}
          isCloudSynced={sandbox.isCloudSynced}
          onSignInToSync={async () => {
            await sandbox.signInToSync();
          }}
          authBusy={sandbox.authBusy}
        />

        <ServicesSection onNavigate={handleNavigate} />

        <GuidesSection
          onNavigate={handleNavigate}
          accounts={sandbox.accounts}
          transactions={sandbox.transactions}
          selectedAccountIdForTx={selectedAccountIdForTx}
          onSelectAccountIdForTx={setSelectedAccountIdForTx}
          customerName={effectiveCustomerName}
          customerPhone={sandbox.customerProfile?.phoneNumber}
          momoPaused={sandbox.serviceControls.momoPaused}
          momoPauseReason={sandbox.serviceControls.momoPauseReason}
          onLookupGcbAccount={sandbox.lookupGcbAccount}
          onExecuteGcbTransfer={sandbox.executeGcbTransfer}
          onExecuteTransaction={sandbox.executeTransaction}
          onResetAccounts={sandbox.resetAccounts}
          isCloudSynced={sandbox.isCloudSynced}
          userEmail={sandbox.userEmail}
          onSignInToSync={async () => {
            await sandbox.signInToSync();
          }}
          authBusy={sandbox.authBusy}
          loadingAccounts={sandbox.loading}
        />

        <AppDownloadSection appOverrides={appOverrides} />

        <NewsSection />

        <RatesAndBranchesSection />
      </main>

      <Footer
        onNavigate={handleNavigate}
        onOpenSidebar={handleOpenSidebar}
        googlePlayUrl={gcbMobileOverride?.googlePlayUrl}
        appStoreUrl={gcbMobileOverride?.appStoreUrl}
      />

      <SidebarDrawer
        isOpen={sidebarOpen}
        initialExpandedId={sidebarExpandedId}
        isLoggedIn={isLoggedIn}
        onOpenBankingLogin={() => handleOpenBankingLogin()}
        onClose={() => setSidebarOpen(false)}
        onNavigate={handleNavigate}
        onSelectTopMenuItem={(item) => setActiveTopMenuModal(item)}
      />

      <SearchModal
        isOpen={searchOpen}
        onClose={() => setSearchOpen(false)}
        onNavigate={handleNavigate}
      />

      <MobileBankingLoginModal
        isOpen={loginModalOpen}
        initialName={registeredCustomerName}
        isCloudSynced={sandbox.isCloudSynced}
        userEmail={sandbox.userEmail}
        authBusy={sandbox.authBusy}
        isSignedUpWithGcb={sandbox.isSignedUpWithGcb}
        onSignUpWithGcb={sandbox.signUpWithGcb}
        onSignUpCompleted={(res) => {
          handleSignUpCompleted(res);
          handleQuickCustomerLogin(res.profile.fullName);
        }}
        onClose={() => setLoginModalOpen(false)}
        onGoogleLogin={handleGoogleLogin}
        onQuickCustomerLogin={handleQuickCustomerLogin}
      />

      <FloatingSupport
        onNavigate={handleNavigate}
        onOpenAdminAccounts={() => setAdminAccountsModalOpen(true)}
      />

      <AdminAccountsModal
        isOpen={adminAccountsModalOpen}
        isVerifiedAdmin={sandbox.isVerifiedAdmin}
        onClose={() => setAdminAccountsModalOpen(false)}
        onFetchManagedAccounts={sandbox.adminFetchManagedAccounts}
        onAdjustBalance={sandbox.adminAdjustAccountBalance}
        onUpdateVerification={sandbox.adminUpdateVerification}
        serviceControls={sandbox.serviceControls}
        onUpdateServiceControls={sandbox.adminUpdateServiceControls}
        onFetchMomoWithdrawals={sandbox.adminFetchMomoWithdrawals}
        onUpdateMomoStatus={sandbox.adminUpdateMomoTransactionStatus}
        appOverrides={appOverrides}
      />

      {/* Top Menu Information Modal */}
      {activeTopMenuModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={activeTopMenuModal.label}
        >
          <div
            className="fixed inset-0 bg-black/55 backdrop-blur-xs"
            onClick={() => setActiveTopMenuModal(null)}
            aria-hidden="true"
          />
          <div className="relative z-10 w-full max-w-lg bg-white rounded-xl border border-neutral-200 shadow-2xl overflow-hidden">
            <div className="px-6 py-4 bg-[#F5B316] flex items-center justify-between gap-4">
              <div>
                <p className="text-xs font-semibold text-neutral-900/80">
                  GCB Bank PLC · Top Menu
                </p>
                <h3 className="font-display text-lg font-bold text-neutral-950">
                  {activeTopMenuModal.label}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveTopMenuModal(null)}
                className="w-9 h-9 rounded-lg bg-black/10 hover:bg-black/20 flex items-center justify-center text-neutral-950"
                aria-label="Close details"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6">
              <p className="text-sm text-neutral-700 leading-relaxed">
                {activeTopMenuModal.summary}
              </p>

              <ul className="mt-4 space-y-2.5">
                {activeTopMenuModal.details.map((detail) => (
                  <li
                    key={detail}
                    className="flex items-start gap-2.5 text-sm text-neutral-800"
                  >
                    <Check className="w-4 h-4 text-[#D97706] shrink-0 mt-0.5" />
                    <span>{detail}</span>
                  </li>
                ))}
              </ul>

              <div className="mt-6 pt-4 border-t border-neutral-200 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setActiveTopMenuModal(null)}
                  className="px-4 py-2 text-xs sm:text-sm font-semibold text-neutral-700 hover:bg-neutral-100 rounded-lg"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const target = activeTopMenuModal.targetSection;
                    setActiveTopMenuModal(null);
                    handleNavigate(target);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-semibold bg-neutral-950 hover:bg-neutral-800 text-white rounded-lg"
                >
                  <span>View Related Section</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
