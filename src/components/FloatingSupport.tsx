import React, { useEffect, useState } from 'react';
import {
  MessageCircle,
  X,
  Send,
  Smartphone,
  ShieldCheck,
  LogIn,
  LogOut,
  FileUp,
  CheckCircle2,
  MailCheck,
  RefreshCw,
} from 'lucide-react';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore';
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

interface FloatingSupportProps {
  onNavigate: (sectionId: string) => void;
  onOpenAdminAccounts?: () => void;
}

interface ChatMessage {
  id: string;
  sender: 'bot' | 'user';
  text: string;
}

interface AdminInquiryRow {
  id: string;
  userId: string;
  customerName: string;
  subject: string;
  branchCity: string;
  message: string;
  status: 'open' | 'in_review' | 'resolved';
}

const INITIAL_MESSAGES: ChatMessage[] = [
  {
    id: 'welcome',
    sender: 'bot',
    text: 'Akwaaba to GCB Bank PLC Customer Care. Ask about the GCB Mobile App download, *422# USSD, Ghana Card linkage, or switch to Admin Login.',
  },
];

const QUICK_PROMPTS = [
  { label: 'App download link', key: 'app' },
  { label: 'October 2026 fees', key: 'fees' },
  { label: 'Link Ghana Card', key: 'ghanacard' },
  { label: 'Branch hours', key: 'hours' },
];

export function FloatingSupport({
  onNavigate,
  onOpenAdminAccounts,
}: FloatingSupportProps) {
  const [chatOpen, setChatOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'chat' | 'admin'>('chat');
  const [cookieOpen, setCookieOpen] = useState(false);
  const [cookieSaved, setCookieSaved] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>(INITIAL_MESSAGES);
  const [input, setInput] = useState('');

  // Firebase Email/Password Admin Auth state
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [adminEmailInput, setAdminEmailInput] = useState('');
  const [adminPasswordInput, setAdminPasswordInput] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authInfoMsg, setAuthInfoMsg] = useState<string | null>(null);
  const [adminInquiries, setAdminInquiries] = useState<AdminInquiryRow[]>([]);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const isAdminEmailMatch = Boolean(user && user.email === ADMIN_EMAIL);
  const isVerifiedAdmin = Boolean(isAdminEmailMatch && user?.emailVerified);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (!chatOpen && !cookieOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (cookieOpen) setCookieOpen(false);
        else if (chatOpen) setChatOpen(false);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [chatOpen, cookieOpen]);

  useEffect(() => {
    if (!authReady || !isVerifiedAdmin || !chatOpen || activeTab !== 'admin') {
      return;
    }

    const inquiriesPath = 'inquiries';
    const q = query(collection(db, inquiriesPath), limit(20));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const rows: AdminInquiryRow[] = snap.docs
          .map((d) => {
            const data = d.data() as Omit<AdminInquiryRow, 'id'> & {
              createdAt?: { toMillis?: () => number };
            };
            return {
              id: d.id,
              userId: data.userId,
              customerName: data.customerName,
              subject: data.subject,
              branchCity: data.branchCity,
              message: data.message,
              status: data.status,
              _ts: data.createdAt?.toMillis?.() ?? 0,
            };
          })
          .sort((a, b) => b._ts - a._ts)
          .map(({ _ts: _unused, ...rest }) => rest);
        setAdminInquiries(rows);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, inquiriesPath);
      }
    );

    return unsub;
  }, [authReady, isVerifiedAdmin, chatOpen, activeTab]);

  const replyForTopic = (text: string): string => {
    const lower = text.toLowerCase();
    if (lower.includes('admin') || lower.includes('login') || lower.includes('staff')) {
      setActiveTab('admin');
      return 'Switched to the Admin Login tab. Sign in with your Firebase admin email and password.';
    }
    if (lower.includes('app') || lower.includes('download') || lower.includes('g-money')) {
      return 'You can download the official GCB Mobile App on Google Play or Apple App Store from our App Download section above, or dial *422# on any network.';
    }
    if (lower.includes('fee') || lower.includes('charge') || lower.includes('ghipss')) {
      return 'Under the October 2026 revision, Cheque Clearing Express is GH¢80, standard ATM withdrawal is GH¢13, and other-bank card withdrawals at GCB ATMs attract GH¢40 plus a GH¢0.30 GhIPSS charge.';
    }
    if (lower.includes('ghana card') || lower.includes('card')) {
      return 'To link your Ghana Card, open the GCB Mobile App → Self-Service → Update Ghana Card, or visit any of our 185+ branches with your original NIA card.';
    }
    if (lower.includes('hour') || lower.includes('branch') || lower.includes('open')) {
      return 'Standard GCB branches open Monday to Friday, 8:30 am – 4:00 pm, with selected Airport City & mall locations open Saturdays. Toll-Free help: 0800 422 422.';
    }
    return 'Thank you for contacting GCB Customer Care. Call Toll-Free 0800 422 422 or dial *422# for 24/7 digital support.';
  };

  const handleSend = (textToSend?: string) => {
    const trimmed = (textToSend ?? input).trim();
    if (!trimmed) return;
    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      sender: 'user',
      text: trimmed,
    };
    const botMsg: ChatMessage = {
      id: `b-${Date.now() + 1}`,
      sender: 'bot',
      text: replyForTopic(trimmed),
    };
    setMessages((prev) => [...prev, userMsg, botMsg]);
    if (!textToSend) setInput('');
  };

  const handleAdminEmailSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthInfoMsg(null);

    const email = adminEmailInput.trim();
    if (!email || !adminPasswordInput) {
      setAuthError('Please enter both your admin email and password.');
      return;
    }

    setAuthBusy(true);
    try {
      await signInAdminWithEmail(email, adminPasswordInput);
      setAdminPasswordInput('');
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      if (msg.includes('auth/operation-not-allowed')) {
        setAuthError(
          'Email/Password sign-in is not enabled yet in Firebase Console. Enable Authentication → Sign-in method → Email/Password first.'
        );
      } else if (
        msg.includes('auth/invalid-credential') ||
        msg.includes('auth/wrong-password') ||
        msg.includes('auth/user-not-found')
      ) {
        setAuthError('Invalid admin email or password.');
      } else {
        setAuthError(msg);
      }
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
      setAuthInfoMsg(
        'Verification email sent. Click the link in your inbox, then press Refresh Status.'
      );
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : 'Could not send verification email.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleRefreshVerification = async () => {
    if (!auth.currentUser) return;
    setAuthBusy(true);
    setAuthError(null);
    try {
      await auth.currentUser.reload();
      await auth.currentUser.getIdToken(true);
      setUser(auth.currentUser ? ({ ...auth.currentUser } as User) : null);
      if (auth.currentUser?.emailVerified) {
        setAuthInfoMsg('Email verified. Admin access unlocked.');
      } else {
        setAuthInfoMsg('Email is still unverified. Check your inbox and try again.');
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handlePasswordReset = async () => {
    setAuthError(null);
    setAuthInfoMsg(null);
    const targetEmail = adminEmailInput.trim();
    if (!targetEmail) {
      setAuthError('Enter your admin email address first to receive a password reset link.');
      return;
    }
    setAuthBusy(true);
    try {
      await sendAdminPasswordReset(targetEmail);
      setAuthInfoMsg(`Password reset email sent to ${targetEmail}.`);
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : 'Unable to send reset email.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleAdminSignOut = async () => {
    setAuthBusy(true);
    setAuthError(null);
    setAuthInfoMsg(null);
    try {
      await signOutUser();
      setAdminInquiries([]);
    } finally {
      setAuthBusy(false);
    }
  };

  const handleUpdateInquiryStatus = async (
    inquiryId: string,
    nextStatus: AdminInquiryRow['status']
  ) => {
    if (!isVerifiedAdmin) return;
    setUpdatingId(inquiryId);
    const path = `inquiries/${inquiryId}`;
    try {
      await updateDoc(doc(db, 'inquiries', inquiryId), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <>
      {/* Cookie policy button */}
      {!cookieSaved && (
        <div className="fixed bottom-3 left-3 z-30">
          <button
            type="button"
            onClick={() => setCookieOpen(true)}
            className="min-h-[44px] px-3.5 py-2.5 bg-[#1A1A1A] hover:bg-black text-white text-xs font-medium rounded-md shadow-lg border border-neutral-700 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5B316]"
          >
            Cookie policy
          </button>
        </div>
      )}

      {/* Live Chat bubble */}
      <div className="fixed bottom-3 right-3 z-30">
        {!chatOpen && (
          <button
            type="button"
            onClick={() => setChatOpen(true)}
            aria-label="Open GCB Live Chat"
            className="min-h-[44px] flex items-center gap-2 px-4 py-2.5 bg-[#F5B316] hover:bg-[#E0A10B] text-neutral-950 font-display text-xs sm:text-sm font-bold rounded-full shadow-lg border border-amber-500 transition-transform hover:scale-[1.02] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900"
          >
            <MessageCircle className="w-4 h-4 fill-neutral-950/15" />
            <span>Live Chat</span>
          </button>
        )}
      </div>

      {/* Live Chat Panel with Customer Care & Email/Password Admin Login */}
      {chatOpen && (
        <div
          className="fixed inset-x-3 bottom-3 sm:inset-x-auto sm:bottom-4 sm:right-4 z-50 w-auto sm:w-[360px] max-h-[82dvh] bg-white rounded-xl border border-neutral-200 shadow-2xl overflow-hidden flex flex-col"
          role="dialog"
          aria-label="GCB Live Chat & Admin Portal"
        >
          <div className="bg-[#F5B316] px-4 py-3 flex items-center justify-between gap-2 shrink-0">
            <div>
              <p className="font-display text-sm font-bold text-neutral-950">
                GCB Live Chat
              </p>
              <p className="text-[11px] text-neutral-900/80">
                Customer Experience · 0800 422 422
              </p>
            </div>
            <button
              type="button"
              onClick={() => setChatOpen(false)}
              className="w-11 h-11 sm:w-9 sm:h-9 rounded-md bg-black/10 hover:bg-black/20 flex items-center justify-center text-neutral-950 shrink-0"
              aria-label="Close Live Chat"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Segmented Mode Switcher: Customer Care vs Admin Login */}
          <div className="px-3 py-2 bg-neutral-100 border-b border-neutral-200 flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab('chat')}
              className={`min-h-[40px] sm:min-h-0 flex-1 py-2 sm:py-1.5 px-2.5 text-xs font-semibold rounded-md transition-colors ${
                activeTab === 'chat'
                  ? 'bg-white text-neutral-950 shadow-xs'
                  : 'text-neutral-600 hover:text-neutral-950'
              }`}
            >
              Customer Care
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('admin')}
              className={`min-h-[40px] sm:min-h-0 flex-1 py-2 sm:py-1.5 px-2.5 text-xs font-semibold rounded-md transition-colors ${
                activeTab === 'admin'
                  ? 'bg-white text-neutral-950 shadow-xs'
                  : 'text-neutral-600 hover:text-neutral-950'
              }`}
            >
              {isVerifiedAdmin ? 'Admin Console' : 'Admin Login'}
            </button>
          </div>

          {activeTab === 'chat' ? (
            <>
              <div className="p-3.5 h-60 sm:h-64 overflow-y-auto space-y-3 bg-neutral-50 flex-1 min-h-0">
                {messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-[85%] px-3 py-2 rounded-lg text-xs leading-relaxed ${
                        msg.sender === 'user'
                          ? 'bg-neutral-900 text-white'
                          : 'bg-white border border-neutral-200 text-neutral-800'
                      }`}
                    >
                      {msg.text}
                    </div>
                  </div>
                ))}
              </div>

              <div className="px-3 py-2 bg-white border-t border-neutral-200 flex flex-wrap gap-1.5 shrink-0">
                {QUICK_PROMPTS.map((qp) => (
                  <button
                    key={qp.key}
                    type="button"
                    onClick={() => handleSend(qp.label)}
                    className="min-h-[34px] px-2.5 py-1.5 bg-neutral-100 hover:bg-neutral-200 text-neutral-800 text-[11px] font-medium rounded transition-colors"
                  >
                    {qp.label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    onNavigate('app-download');
                    setChatOpen(false);
                  }}
                  className="min-h-[34px] inline-flex items-center gap-1 px-2.5 py-1.5 bg-[#F5B316]/25 hover:bg-[#F5B316]/40 text-neutral-950 text-[11px] font-semibold rounded transition-colors"
                >
                  <Smartphone className="w-3 h-3" />
                  <span>Go to App Links</span>
                </button>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSend();
                }}
                className="p-2.5 border-t border-neutral-200 bg-white flex items-center gap-2 shrink-0"
              >
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Ask about GCB or type 'admin login'..."
                  className="flex-1 min-h-[44px] sm:min-h-0 px-3 py-2 text-xs bg-neutral-50 border border-neutral-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#F5B316]"
                />
                <button
                  type="submit"
                  aria-label="Send message"
                  className="w-11 h-11 sm:w-9 sm:h-9 bg-neutral-950 hover:bg-neutral-800 text-white rounded-lg flex items-center justify-center shrink-0"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </>
          ) : (
            <div className="p-4 bg-neutral-50 min-h-[310px] max-h-[400px] overflow-y-auto flex flex-col justify-between gap-4">
              {!user ? (
                <form onSubmit={handleAdminEmailSignIn} className="space-y-3 py-1">
                  <div className="text-center">
                    <div className="w-10 h-10 rounded-full bg-[#F5B316]/25 text-neutral-950 flex items-center justify-center mx-auto">
                      <ShieldCheck className="w-5 h-5 text-[#D97706]" />
                    </div>
                    <p className="mt-2 font-display text-sm font-bold text-neutral-950">
                      Admin Email &amp; Password Login
                    </p>
                    <p className="mt-0.5 text-[11px] text-neutral-600">
                      Sign in with your verified Firebase administrator credentials.
                    </p>
                  </div>

                  <div>
                    <label
                      htmlFor="chat-admin-email"
                      className="block text-[11px] font-semibold text-neutral-700 mb-1"
                    >
                      Admin Email
                    </label>
                    <input
                      id="chat-admin-email"
                      type="email"
                      autoComplete="email"
                      value={adminEmailInput}
                      onChange={(e) => setAdminEmailInput(e.target.value)}
                      placeholder="admin@example.com"
                      className="w-full px-3 py-2 bg-white border border-neutral-300 rounded-lg text-xs text-neutral-900 focus:outline-none focus:ring-2 focus:ring-[#F5B316]"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label
                        htmlFor="chat-admin-password"
                        className="block text-[11px] font-semibold text-neutral-700"
                      >
                        Password
                      </label>
                      <button
                        type="button"
                        onClick={handlePasswordReset}
                        className="text-[11px] font-medium text-neutral-600 hover:text-neutral-950 underline"
                      >
                        Reset password
                      </button>
                    </div>
                    <input
                      id="chat-admin-password"
                      type="password"
                      autoComplete="current-password"
                      value={adminPasswordInput}
                      onChange={(e) => setAdminPasswordInput(e.target.value)}
                      placeholder="Enter password"
                      className="w-full px-3 py-2 bg-white border border-neutral-300 rounded-lg text-xs text-neutral-900 focus:outline-none focus:ring-2 focus:ring-[#F5B316]"
                    />
                  </div>

                  {authError && (
                    <p className="text-[11px] text-red-700 bg-red-50 border border-red-200 rounded-md p-2 leading-relaxed">
                      {authError}
                    </p>
                  )}

                  {authInfoMsg && (
                    <p className="text-[11px] text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-md p-2 leading-relaxed">
                      {authInfoMsg}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={authBusy}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-neutral-950 hover:bg-neutral-800 disabled:opacity-60 text-white text-xs font-semibold rounded-lg transition-colors"
                  >
                    <LogIn className="w-4 h-4 text-[#F5B316]" />
                    <span>{authBusy ? 'Signing in...' : 'Sign In as Admin'}</span>
                  </button>
                </form>
              ) : isAdminEmailMatch && !user.emailVerified ? (
                <div className="my-auto space-y-3 py-3 text-center">
                  <div className="w-10 h-10 rounded-full bg-amber-100 text-amber-800 flex items-center justify-center mx-auto">
                    <MailCheck className="w-5 h-5" />
                  </div>
                  <p className="font-display text-sm font-bold text-neutral-950">
                    Email Verification Required
                  </p>
                  <p className="text-xs text-neutral-600 leading-relaxed">
                    Signed in as <strong className="text-neutral-900">{user.email}</strong>, but your email is not marked verified yet. Firestore rules require a verified email for admin writes.
                  </p>
                  {authError && (
                    <p className="text-[11px] text-red-700 bg-red-50 border border-red-200 rounded-md p-2">
                      {authError}
                    </p>
                  )}
                  {authInfoMsg && (
                    <p className="text-[11px] text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-md p-2">
                      {authInfoMsg}
                    </p>
                  )}
                  <div className="flex flex-col gap-2">
                    <button
                      type="button"
                      disabled={authBusy}
                      onClick={handleSendVerification}
                      className="w-full px-3 py-2 bg-[#F5B316] hover:bg-[#E0A10B] text-neutral-950 text-xs font-semibold rounded-lg"
                    >
                      Send Verification Email
                    </button>
                    <button
                      type="button"
                      disabled={authBusy}
                      onClick={handleRefreshVerification}
                      className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-white hover:bg-neutral-100 border border-neutral-300 text-neutral-900 text-xs font-semibold rounded-lg"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Refresh Verification Status</span>
                    </button>
                    <button
                      type="button"
                      disabled={authBusy}
                      onClick={handleAdminSignOut}
                      className="text-xs text-neutral-600 hover:text-neutral-950 underline mt-1"
                    >
                      Sign Out
                    </button>
                  </div>
                </div>
              ) : !isVerifiedAdmin ? (
                <div className="my-auto space-y-3 py-4 text-center">
                  <p className="font-display text-sm font-bold text-neutral-950">
                    Standard User Account
                  </p>
                  <p className="text-xs text-neutral-600 leading-relaxed">
                    Signed in as <strong className="text-neutral-900">{user.email}</strong>. Admin controls require the verified administrator account.
                  </p>
                  <button
                    type="button"
                    disabled={authBusy}
                    onClick={handleAdminSignOut}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-white hover:bg-neutral-100 border border-neutral-300 text-neutral-900 text-xs font-semibold rounded-lg"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Sign Out &amp; Switch Account</span>
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-neutral-200">
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-neutral-950 truncate flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                        <span>Verified Admin</span>
                      </p>
                      <p className="text-[11px] text-neutral-500 truncate">{user.email}</p>
                    </div>
                    <button
                      type="button"
                      onClick={handleAdminSignOut}
                      className="inline-flex items-center gap-1 px-2.5 py-1 bg-white border border-neutral-300 hover:bg-neutral-100 rounded text-[11px] font-semibold text-neutral-800 shrink-0"
                    >
                      <LogOut className="w-3 h-3" />
                      <span>Sign Out</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 gap-2">
                    {onOpenAdminAccounts && (
                      <button
                        type="button"
                        onClick={() => {
                          onOpenAdminAccounts();
                          setChatOpen(false);
                        }}
                        className="w-full min-h-[42px] inline-flex items-center justify-center gap-2 px-3 py-2 bg-[#43525E] hover:bg-[#34414B] text-white text-xs font-semibold rounded-lg transition-colors"
                      >
                        <ShieldCheck className="w-4 h-4 text-[#F5B316]" />
                        <span>Manage Accounts (Balances &amp; Verification)</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        onNavigate('app-download');
                        setChatOpen(false);
                      }}
                      className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 bg-[#F5B316] hover:bg-[#E0A10B] text-neutral-950 text-xs font-semibold rounded-lg transition-colors"
                    >
                      <Smartphone className="w-4 h-4" />
                      <span>Manage App Store &amp; Play Store Links</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onNavigate('downloads');
                        setChatOpen(false);
                      }}
                      className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 bg-white hover:bg-neutral-100 border border-neutral-300 text-neutral-900 text-xs font-semibold rounded-lg transition-colors"
                    >
                      <FileUp className="w-4 h-4" />
                      <span>Open PDF Document Uploader</span>
                    </button>
                  </div>

                  <div>
                    <p className="text-xs font-semibold text-neutral-800 mb-2">
                      Customer Inquiries ({adminInquiries.length})
                    </p>
                    {adminInquiries.length === 0 ? (
                      <p className="text-xs text-neutral-500 bg-white border border-neutral-200 rounded-lg p-3">
                        No customer inquiries in the queue yet.
                      </p>
                    ) : (
                      <div className="space-y-2 max-h-44 overflow-y-auto pr-0.5">
                        {adminInquiries.map((inq) => (
                          <div
                            key={inq.id}
                            className="p-2.5 bg-white border border-neutral-200 rounded-lg space-y-1.5"
                          >
                            <div className="flex items-center justify-between gap-2 text-[11px] text-neutral-500">
                              <span className="truncate font-medium text-neutral-700">
                                {inq.customerName} · {inq.branchCity}
                              </span>
                              <span className="font-mono font-semibold text-neutral-900 shrink-0">
                                {inq.status}
                              </span>
                            </div>
                            <p className="text-xs font-semibold text-neutral-950 truncate">
                              {inq.subject}
                            </p>
                            <p className="text-[11px] text-neutral-600 line-clamp-2">
                              {inq.message}
                            </p>
                            <div className="flex items-center gap-1.5 pt-1">
                              {(['open', 'in_review', 'resolved'] as const).map((st) => (
                                <button
                                  key={st}
                                  type="button"
                                  disabled={updatingId === inq.id || inq.status === st}
                                  onClick={() => handleUpdateInquiryStatus(inq.id, st)}
                                  className={`px-2 py-0.5 rounded text-[10px] font-semibold transition-colors ${
                                    inq.status === st
                                      ? 'bg-neutral-900 text-white'
                                      : 'bg-neutral-100 hover:bg-neutral-200 text-neutral-700'
                                  }`}
                                >
                                  {st}
                                </button>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Cookie Preferences Modal */}
      {cookieOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Cookie Policy Preferences"
        >
          <div
            className="fixed inset-0 bg-black/50"
            onClick={() => setCookieOpen(false)}
            aria-hidden="true"
          />
          <div className="relative z-10 w-full max-w-md bg-white rounded-xl border border-neutral-200 shadow-2xl p-5 sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-[#D97706]" />
                <h3 className="font-display text-lg font-bold text-neutral-950">
                  Cookie Policy
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setCookieOpen(false)}
                className="w-11 h-11 sm:w-8 sm:h-8 rounded-md hover:bg-neutral-100 flex items-center justify-center text-neutral-500"
                aria-label="Close cookie dialog"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="mt-3 text-xs sm:text-sm text-neutral-600 leading-relaxed">
              This site uses strictly necessary session preferences to keep navigation, currency calculator choices, and branch filters responsive.
            </p>
            <div className="mt-5 flex flex-col-reverse sm:flex-row sm:items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setCookieOpen(false)}
                className="min-h-[44px] px-4 py-2.5 text-xs font-semibold text-neutral-700 hover:bg-neutral-100 rounded-lg"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  setCookieSaved(true);
                  setCookieOpen(false);
                }}
                className="min-h-[44px] px-4 py-2.5 text-xs font-semibold bg-[#F5B316] hover:bg-[#E0A10B] text-neutral-950 rounded-lg"
              >
                Accept Preferences
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
