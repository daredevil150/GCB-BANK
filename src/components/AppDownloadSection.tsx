import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Pencil,
  QrCode,
  RotateCcw,
  ShieldCheck,
  Smartphone,
  Zap,
} from 'lucide-react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { deleteDoc, doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { MOBILE_APPS, MobileAppInfo } from '../data/gcbData';
import {
  ADMIN_EMAIL,
  auth,
  db,
  handleFirestoreError,
  OperationType,
} from '../firebase';
import { AppStoreBadge, GooglePlayBadge, QrCodeGraphic } from './BrandAssets';

export interface AppLinkOverride {
  appId: 'gcb-mobile' | 'g-money';
  googlePlayUrl: string;
  appStoreUrl: string;
  versionNote: string;
}

interface AppDownloadSectionProps {
  appOverrides: Record<string, AppLinkOverride>;
}

export const SAFE_DOWNLOAD_URL_REGEX = /^https?:\/\/[^\s]+$/;

export function isValidDownloadUrl(value: string): boolean {
  const trimmed = value.trim();
  if (trimmed.length < 8 || trimmed.length > 2048 || !SAFE_DOWNLOAD_URL_REGEX.test(trimmed)) {
    return false;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function sanitizeDownloadHref(value: string | undefined, fallback: string): string {
  if (value && isValidDownloadUrl(value)) {
    return value.trim();
  }
  return fallback;
}

export function AppDownloadSection({ appOverrides }: AppDownloadSectionProps) {
  const [selectedAppId, setSelectedAppId] = useState<'gcb-mobile' | 'g-money'>('gcb-mobile');
  const [showQr, setShowQr] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Admin editor state
  const [user, setUser] = useState<User | null>(null);
  const [editingLinks, setEditingLinks] = useState(false);
  const [playInput, setPlayInput] = useState('');
  const [iosInput, setIosInput] = useState('');
  const [noteInput, setNoteInput] = useState('');
  const [savingLinks, setSavingLinks] = useState(false);
  const [linkError, setLinkError] = useState<string | null>(null);
  const [linkSavedMsg, setLinkSavedMsg] = useState<string | null>(null);

  const isVerifiedAdmin = Boolean(
    user && user.emailVerified && user.email === ADMIN_EMAIL
  );

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
    });
    return unsub;
  }, []);

  const baseApp: MobileAppInfo =
    MOBILE_APPS.find((app) => app.id === selectedAppId) ?? MOBILE_APPS[0];
  const override = appOverrides[selectedAppId];

  const activeApp: MobileAppInfo = override
    ? {
        ...baseApp,
        googlePlayUrl: sanitizeDownloadHref(override.googlePlayUrl, baseApp.googlePlayUrl),
        appStoreUrl: sanitizeDownloadHref(override.appStoreUrl, baseApp.appStoreUrl),
        versionNote: override.versionNote || baseApp.versionNote,
      }
    : baseApp;

  useEffect(() => {
    setPlayInput(activeApp.googlePlayUrl);
    setIosInput(activeApp.appStoreUrl);
    setNoteInput(activeApp.versionNote);
    setLinkError(null);
    setLinkSavedMsg(null);
  }, [selectedAppId, activeApp.googlePlayUrl, activeApp.appStoreUrl, activeApp.versionNote]);

  const handleCopyLink = async (url: string, key: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2200);
    } catch {
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2200);
    }
  };

  const handleSaveStoreLinks = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isVerifiedAdmin || !user) return;
    setLinkError(null);
    setLinkSavedMsg(null);

    const cleanPlay = playInput.trim();
    const cleanIos = iosInput.trim();
    const cleanNote = noteInput.trim();

    if (!isValidDownloadUrl(cleanPlay)) {
      setLinkError(
        'Android download link must be a valid http:// or https:// URL (8–2048 characters).'
      );
      return;
    }

    if (!isValidDownloadUrl(cleanIos)) {
      setLinkError(
        'iOS download link must be a valid http:// or https:// URL (8–2048 characters).'
      );
      return;
    }

    if (cleanNote.length < 3 || cleanNote.length > 120) {
      setLinkError('Version / release note must be between 3 and 120 characters.');
      return;
    }

    setSavingLinks(true);
    const path = `app_links/${selectedAppId}`;
    try {
      await setDoc(doc(db, 'app_links', selectedAppId), {
        appId: selectedAppId,
        googlePlayUrl: cleanPlay,
        appStoreUrl: cleanIos,
        versionNote: cleanNote,
        updatedBy: user.uid,
        updatedAt: serverTimestamp(),
      });
      setLinkSavedMsg(`Updated download links for ${activeApp.name}.`);
      setEditingLinks(false);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    } finally {
      setSavingLinks(false);
    }
  };

  const handleResetDefaults = async () => {
    if (!isVerifiedAdmin) return;
    setSavingLinks(true);
    setLinkError(null);
    setLinkSavedMsg(null);
    const path = `app_links/${selectedAppId}`;
    try {
      await deleteDoc(doc(db, 'app_links', selectedAppId));
      setLinkSavedMsg(`Restored default official store links for ${baseApp.name}.`);
      setEditingLinks(false);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    } finally {
      setSavingLinks(false);
    }
  };

  return (
    <section
      id="app-download"
      className="scroll-mt-16 sm:scroll-mt-20 py-12 sm:py-20 bg-white border-b border-neutral-200"
    >
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6">
        <div className="rounded-2xl bg-[#1D1F22] text-white border border-neutral-800 overflow-hidden">
          <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
            {/* Left Copy & Official App Store / Google Play Download Links */}
            <div className="lg:col-span-7 p-5 sm:p-10 lg:p-12 flex flex-col justify-between">
              <div>
                <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-3 sm:gap-4">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#F5B316]">
                    Official Mobile Banking · Android &amp; iOS
                  </span>

                  <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2 w-full sm:w-auto">
                    {/* Segmented Switcher between GCB Mobile App and G-Money */}
                    <div
                      role="tablist"
                      aria-label="Choose GCB mobile application"
                      className="grid grid-cols-2 sm:inline-flex items-center gap-1 p-1 bg-white/10 rounded-lg w-full sm:w-auto"
                    >
                      <button
                        type="button"
                        role="tab"
                        aria-selected={selectedAppId === 'gcb-mobile'}
                        onClick={() => setSelectedAppId('gcb-mobile')}
                        className={`min-h-[44px] sm:min-h-0 px-3 py-2 sm:py-1.5 text-xs font-semibold rounded-md transition-colors truncate ${
                          selectedAppId === 'gcb-mobile'
                            ? 'bg-[#F5B316] text-neutral-950'
                            : 'text-neutral-300 hover:text-white'
                        }`}
                      >
                        GCB Mobile App
                      </button>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={selectedAppId === 'g-money'}
                        onClick={() => setSelectedAppId('g-money')}
                        className={`min-h-[44px] sm:min-h-0 px-3 py-2 sm:py-1.5 text-xs font-semibold rounded-md transition-colors truncate ${
                          selectedAppId === 'g-money'
                            ? 'bg-[#F5B316] text-neutral-950'
                            : 'text-neutral-300 hover:text-white'
                        }`}
                      >
                        G-Money Wallet
                      </button>
                    </div>

                    {isVerifiedAdmin && (
                      <button
                        type="button"
                        onClick={() => setEditingLinks((prev) => !prev)}
                        className="min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-3 py-2 sm:py-1.5 bg-white/10 hover:bg-white/20 border border-white/15 rounded-lg text-xs font-semibold text-[#F5B316] transition-colors whitespace-nowrap"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        <span>{editingLinks ? 'Close Editor' : 'Edit Download Links'}</span>
                      </button>
                    )}
                  </div>
                </div>

                <h2 className="mt-5 font-display text-2xl sm:text-4xl font-extrabold tracking-tight text-white text-balance">
                  Download {activeApp.name}
                </h2>
                <p className="mt-3 text-sm sm:text-base text-neutral-300 max-w-xl leading-relaxed">
                  {activeApp.description}
                </p>

                {linkSavedMsg && (
                  <div className="mt-4 p-3 rounded-lg bg-emerald-950/70 border border-emerald-700/60 text-xs text-emerald-200 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>{linkSavedMsg}</span>
                  </div>
                )}

                {/* Admin Store Links Editor */}
                {isVerifiedAdmin && editingLinks && (
                  <form
                    onSubmit={handleSaveStoreLinks}
                    className="mt-5 p-4 rounded-xl bg-white/5 border border-white/15 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-[#F5B316]">
                        Admin · Update {activeApp.name} Download Links (Any http/https URL)
                      </p>
                      {override && (
                        <button
                          type="button"
                          disabled={savingLinks}
                          onClick={handleResetDefaults}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-neutral-300 hover:text-white"
                        >
                          <RotateCcw className="w-3 h-3" />
                          <span>Reset Defaults</span>
                        </button>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="admin-play-url"
                        className="block text-[11px] font-semibold text-neutral-300 mb-1"
                      >
                        Android Download URL (Play Store or Any Direct Link)
                      </label>
                      <input
                        id="admin-play-url"
                        type="url"
                        value={playInput}
                        onChange={(e) => setPlayInput(e.target.value)}
                        placeholder="https://example.com/gcb-mobile-android"
                        maxLength={2048}
                        className="w-full px-3 py-2 bg-neutral-900 border border-neutral-700 rounded-lg text-xs font-mono text-white focus:outline-none focus:ring-2 focus:ring-[#F5B316]"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="admin-ios-url"
                        className="block text-[11px] font-semibold text-neutral-300 mb-1"
                      >
                        iOS Download URL (App Store or Any Direct Link)
                      </label>
                      <input
                        id="admin-ios-url"
                        type="url"
                        value={iosInput}
                        onChange={(e) => setIosInput(e.target.value)}
                        placeholder="https://example.com/gcb-mobile-ios"
                        maxLength={2048}
                        className="w-full px-3 py-2 bg-neutral-900 border border-neutral-700 rounded-lg text-xs font-mono text-white focus:outline-none focus:ring-2 focus:ring-[#F5B316]"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="admin-version-note"
                        className="block text-[11px] font-semibold text-neutral-300 mb-1"
                      >
                        Release / Compatibility Note
                      </label>
                      <input
                        id="admin-version-note"
                        type="text"
                        value={noteInput}
                        onChange={(e) => setNoteInput(e.target.value)}
                        maxLength={120}
                        className="w-full px-3 py-2 bg-neutral-900 border border-neutral-700 rounded-lg text-xs text-white focus:outline-none focus:ring-2 focus:ring-[#F5B316]"
                      />
                    </div>

                    {linkError && (
                      <div className="p-2.5 rounded-lg bg-red-950/70 border border-red-800 text-xs text-red-200 flex items-start gap-2">
                        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-400" />
                        <span>{linkError}</span>
                      </div>
                    )}

                    <div className="flex justify-end gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setEditingLinks(false)}
                        className="px-3 py-1.5 text-xs font-semibold text-neutral-300 hover:text-white"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={savingLinks}
                        className="px-4 py-1.5 bg-[#F5B316] hover:bg-[#E0A10B] disabled:opacity-60 text-neutral-950 text-xs font-semibold rounded-lg"
                      >
                        {savingLinks ? 'Saving...' : 'Save Download Links'}
                      </button>
                    </div>
                  </form>
                )}

                {/* Direct Store Download Links */}
                <div className="mt-7 flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3">
                  <a
                    href={activeApp.googlePlayUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[48px] w-full sm:w-auto inline-flex items-center justify-between sm:justify-start gap-3 px-4 py-2.5 bg-white text-neutral-950 hover:bg-neutral-100 rounded-xl transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5B316]"
                  >
                    <GooglePlayBadge />
                    <ExternalLink className="w-4 h-4 text-neutral-500 ml-1 shrink-0" aria-hidden="true" />
                  </a>

                  <a
                    href={activeApp.appStoreUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[48px] w-full sm:w-auto inline-flex items-center justify-between sm:justify-start gap-3 px-4 py-2.5 bg-white text-neutral-950 hover:bg-neutral-100 rounded-xl transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5B316]"
                  >
                    <AppStoreBadge />
                    <ExternalLink className="w-4 h-4 text-neutral-500 ml-1 shrink-0" aria-hidden="true" />
                  </a>

                  <button
                    type="button"
                    onClick={() => setShowQr((prev) => !prev)}
                    className="min-h-[48px] w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-3 bg-white/10 hover:bg-white/15 border border-white/15 text-white text-xs sm:text-sm font-semibold rounded-xl transition-colors whitespace-nowrap"
                  >
                    <QrCode className="w-4 h-4 text-[#F5B316]" />
                    <span>{showQr ? 'Hide QR Preview' : 'Scan QR Link'}</span>
                  </button>
                </div>

                {/* Copyable Direct Android & iOS Download URLs */}
                {(() => {
                  const getHostLabel = (url: string, fallback: string) => {
                    try {
                      const host = new URL(url).hostname.replace(/^www\./, '');
                      if (host === 'play.google.com') return 'Google Play';
                      if (host === 'apps.apple.com') return 'Apple App Store';
                      return host;
                    } catch {
                      return fallback;
                    }
                  };
                  const androidHost = getHostLabel(
                    activeApp.googlePlayUrl,
                    'Google Play'
                  );
                  const iosHost = getHostLabel(
                    activeApp.appStoreUrl,
                    'Apple App Store'
                  );
                  return (
                    <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-white/5 border border-white/10">
                        <span
                          className="text-xs text-neutral-300 truncate font-mono"
                          title={activeApp.googlePlayUrl}
                        >
                          Android · {androidHost}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            handleCopyLink(activeApp.googlePlayUrl, 'android')
                          }
                          className="min-h-[40px] sm:min-h-0 px-2 py-1 inline-flex items-center gap-1.5 text-xs font-semibold text-[#F5B316] hover:text-amber-300 whitespace-nowrap shrink-0"
                        >
                          {copiedKey === 'android' ? (
                            <>
                              <Check className="w-3.5 h-3.5" />
                              <span>Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" />
                              <span>Copy Link</span>
                            </>
                          )}
                        </button>
                      </div>

                      <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-white/5 border border-white/10">
                        <span
                          className="text-xs text-neutral-300 truncate font-mono"
                          title={activeApp.appStoreUrl}
                        >
                          iOS · {iosHost}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            handleCopyLink(activeApp.appStoreUrl, 'ios')
                          }
                          className="min-h-[40px] sm:min-h-0 px-2 py-1 inline-flex items-center gap-1.5 text-xs font-semibold text-[#F5B316] hover:text-amber-300 whitespace-nowrap shrink-0"
                        >
                          {copiedKey === 'ios' ? (
                            <>
                              <Check className="w-3.5 h-3.5" />
                              <span>Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" />
                              <span>Copy Link</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  );
                })()}

                {/* Capabilities Checklist */}
                <div className="mt-7 grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2.5">
                  {activeApp.capabilities.map((cap) => (
                    <div key={cap} className="flex items-start gap-2.5 text-xs sm:text-sm text-neutral-200">
                      <Check className="w-4 h-4 text-[#F5B316] shrink-0 mt-0.5" />
                      <span>{cap}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="mt-8 pt-5 border-t border-white/10 flex flex-wrap items-center justify-between gap-4 text-xs text-neutral-400">
                <span>{activeApp.versionNote}</span>
                <span className="font-mono text-neutral-200">
                  No Data? Dial <strong className="text-[#F5B316]">{activeApp.ussdCode}</strong>
                </span>
              </div>
            </div>

            {/* Right Visual Showcase: Clean Interactive Mobile Device Preview or QR Code */}
            <div className="lg:col-span-5 bg-gradient-to-br from-[#F5B316] via-[#E5A50A] to-[#C88A04] p-6 sm:p-10 flex items-center justify-center">
              {showQr ? (
                <div className="bg-neutral-950/90 text-white rounded-2xl p-6 text-center max-w-xs w-full shadow-2xl border border-white/10">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#F5B316]">
                    Official Store Redirect
                  </p>
                  <h3 className="mt-1 font-display text-lg font-bold">
                    {activeApp.name}
                  </h3>
                  <div className="mt-4 flex justify-center">
                    <QrCodeGraphic
                      valueLabel={
                        selectedAppId === 'gcb-mobile'
                          ? 'gcb.com.gh/mobile-app'
                          : 'gcb.com.gh/g-money'
                      }
                    />
                  </div>
                  <p className="mt-4 text-xs text-neutral-300 leading-relaxed">
                    Open your phone camera or click the Google Play / App Store buttons to install the verified app directly from official stores.
                  </p>
                </div>
              ) : (
                <div className="w-full max-w-[280px] bg-neutral-950 rounded-[28px] p-3 border-4 border-neutral-800 shadow-2xl">
                  <div className="bg-white text-neutral-950 rounded-[20px] overflow-hidden">
                    <div className="bg-[#F5B316] px-4 pt-5 pb-4">
                      <div className="flex items-center justify-between text-[11px] font-semibold text-neutral-900/80">
                        <span>GCB Bank PLC</span>
                        <span className="font-mono">{activeApp.ussdCode}</span>
                      </div>
                      <p className="mt-2 font-display text-lg font-extrabold text-neutral-950">
                        {activeApp.name}
                      </p>
                      <p className="text-xs text-neutral-900/80 mt-0.5">
                        {activeApp.tagline}
                      </p>
                    </div>

                    <div className="p-4 space-y-2.5">
                      <div className="p-3 rounded-xl bg-neutral-100 border border-neutral-200 flex items-center gap-3">
                        <div className="w-8 h-8 rounded-lg bg-[#F5B316] flex items-center justify-center shrink-0">
                          <Zap className="w-4 h-4 text-neutral-950" />
                        </div>
                        <div>
                          <p className="text-xs font-bold text-neutral-950">
                            {selectedAppId === 'gcb-mobile'
                              ? 'Instant Transfers & Bills'
                              : 'Cross-Network MoMo'}
                          </p>
                          <p className="text-[11px] text-neutral-600">
                            {selectedAppId === 'gcb-mobile'
                              ? 'ECG Prepaid · GhIPSS · PAPSS'
                              : 'MTN · Telecel · AT · GCB ATMs'}
                          </p>
                        </div>
                      </div>

                      <div className="p-3 rounded-xl bg-neutral-100 border border-neutral-200 flex items-center gap-3">
                        <div className="w-8 h-8 rounded-lg bg-neutral-900 flex items-center justify-center shrink-0">
                          <ShieldCheck className="w-4 h-4 text-[#F5B316]" />
                        </div>
                        <div>
                          <p className="text-xs font-bold text-neutral-950">
                            Biometric Protection
                          </p>
                          <p className="text-[11px] text-neutral-600">
                            Face ID &amp; Fingerprint sign-in
                          </p>
                        </div>
                      </div>

                      <div className="p-3 rounded-xl bg-neutral-100 border border-neutral-200 flex items-center gap-3">
                        <div className="w-8 h-8 rounded-lg bg-neutral-900 flex items-center justify-center shrink-0">
                          <Smartphone className="w-4 h-4 text-[#F5B316]" />
                        </div>
                        <div>
                          <p className="text-xs font-bold text-neutral-950">
                            Instant Account &amp; Cards
                          </p>
                          <p className="text-[11px] text-neutral-600">
                            Ghana Card digital onboarding
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="px-4 pb-4 space-y-2">
                      <a
                        href={activeApp.googlePlayUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-h-[44px] flex items-center justify-center w-full text-center py-2.5 bg-neutral-950 hover:bg-neutral-800 text-white text-xs font-semibold rounded-xl transition-colors"
                      >
                        {override ? 'Download Android App' : 'Open Official Store Page'}
                      </a>
                      {override && (
                        <a
                          href={activeApp.appStoreUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="min-h-[40px] flex items-center justify-center w-full text-center py-2 bg-neutral-100 hover:bg-neutral-200 text-neutral-900 text-xs font-semibold rounded-xl transition-colors"
                        >
                          Download iOS App
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
