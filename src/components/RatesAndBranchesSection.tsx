import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Bookmark,
  BookmarkCheck,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileDown,
  FileUp,
  LogIn,
  LogOut,
  MapPin,
  MessageSquarePlus,
  Phone,
  Search,
  Trash2,
  AlertCircle,
} from 'lucide-react';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import {
  deleteObject,
  getDownloadURL,
  ref,
  uploadBytes,
} from 'firebase/storage';
import { BRANCH_DIRECTORY, DOWNLOAD_DOCUMENTS, FX_RATES } from '../data/gcbData';
import {
  ADMIN_EMAIL,
  auth,
  db,
  handleFirestoreError,
  OperationType,
  signInWithGoogle,
  signOutUser,
  storage,
} from '../firebase';

interface FirestoreDocumentItem {
  id: string;
  title: string;
  category: 'Tariffs & Fees' | 'Account Forms' | 'Business & Trade' | 'Legal & Governance';
  summary: string;
  sizeLabel: string;
  mimeType: 'application/pdf';
  fileUrl: string;
  storagePath: string;
  uploadedBy: string;
}

interface FirestoreInquiryItem {
  id: string;
  userId: string;
  customerName: string;
  subject: string;
  branchCity: string;
  message: string;
  status: 'open' | 'in_review' | 'resolved';
}

const DOC_CATEGORIES: FirestoreDocumentItem['category'][] = [
  'Tariffs & Fees',
  'Account Forms',
  'Business & Trade',
  'Legal & Governance',
];

export function RatesAndBranchesSection() {
  // FX Calculator state
  const [amount, setAmount] = useState<string>('1000');
  const [selectedCode, setSelectedCode] = useState<string>('USD');
  const [direction, setDirection] = useState<'buy' | 'sell'>('buy');

  // Branch Locator state
  const [regionFilter, setRegionFilter] = useState<string>('All');
  const [branchQuery, setBranchQuery] = useState<string>('');
  const [downloadedId, setDownloadedId] = useState<string | null>(null);

  // Firebase Auth state
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  // Firestore PDF Documents & Upload state
  const [cloudDocs, setCloudDocs] = useState<FirestoreDocumentItem[]>([]);
  const [docsLoading, setDocsLoading] = useState(true);
  const [docTitle, setDocTitle] = useState('');
  const [docCategory, setDocCategory] =
    useState<FirestoreDocumentItem['category']>('Tariffs & Fees');
  const [docSummary, setDocSummary] = useState('');
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [uploadingDoc, setUploadingDoc] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadSuccess, setUploadSuccess] = useState<string | null>(null);

  // Firestore Branch Bookmarks state
  const [bookmarkedBranchIds, setBookmarkedBranchIds] = useState<Record<string, boolean>>({});

  // Firestore Customer Inquiries state
  const [inquiries, setInquiries] = useState<FirestoreInquiryItem[]>([]);
  const [inqSubject, setInqSubject] = useState('');
  const [inqCity, setInqCity] = useState('Accra');
  const [inqMessage, setInqMessage] = useState('');
  const [inqSubmitting, setInqSubmitting] = useState(false);
  const [inqStatusMsg, setInqStatusMsg] = useState<string | null>(null);

  const isVerifiedAdmin = Boolean(
    user && user.emailVerified && user.email === ADMIN_EMAIL
  );

  // Subscribe to Auth state
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Load public PDF documents from Firestore
  useEffect(() => {
    let active = true;
    async function loadDocs() {
      const docsPath = 'documents';
      try {
        const q = query(
          collection(db, docsPath),
          orderBy('createdAt', 'desc'),
          limit(25)
        );
        const snap = await getDocs(q);
        if (!active) return;
        const rows: FirestoreDocumentItem[] = snap.docs.map((d) => {
          const data = d.data() as Omit<FirestoreDocumentItem, 'id'>;
          return { id: d.id, ...data };
        });
        setCloudDocs(rows);
      } catch (error) {
        handleFirestoreError(error, OperationType.LIST, docsPath);
      } finally {
        if (active) setDocsLoading(false);
      }
    }
    void loadDocs();
    return () => {
      active = false;
    };
  }, []);

  // Subscribe to user's bookmarks and inquiries when signed in & verified
  useEffect(() => {
    if (!authReady || !user || !user.emailVerified) {
      setBookmarkedBranchIds({});
      setInquiries([]);
      return;
    }

    const bookmarksPath = `users/${user.uid}/bookmarks`;
    const unsubBookmarks = onSnapshot(
      query(collection(db, bookmarksPath), limit(25)),
      (snap) => {
        const map: Record<string, boolean> = {};
        snap.docs.forEach((d) => {
          map[d.id] = true;
        });
        setBookmarkedBranchIds(map);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, bookmarksPath);
      }
    );

    const inquiriesPath = 'inquiries';
    const unsubInquiries = onSnapshot(
      query(
        collection(db, inquiriesPath),
        where('userId', '==', user.uid),
        limit(20)
      ),
      (snap) => {
        const list: FirestoreInquiryItem[] = snap.docs
          .map((d) => {
            const data = d.data() as Omit<FirestoreInquiryItem, 'id'> & {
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
        setInquiries(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, inquiriesPath);
      }
    );

    return () => {
      unsubBookmarks();
      unsubInquiries();
    };
  }, [authReady, user]);

  const activeRate = FX_RATES.find((r) => r.code === selectedCode) ?? FX_RATES[0];
  const numericAmount = Math.max(0, Number.parseFloat(amount) || 0);
  const convertedGhs =
    direction === 'buy'
      ? numericAmount * activeRate.buying
      : numericAmount * activeRate.selling;

  const regions = useMemo(() => {
    const unique = Array.from(new Set(BRANCH_DIRECTORY.map((b) => b.region)));
    return ['All', ...unique];
  }, []);

  const filteredBranches = useMemo(() => {
    const q = branchQuery.trim().toLowerCase();
    return BRANCH_DIRECTORY.filter((b) => {
      const matchesRegion = regionFilter === 'All' || b.region === regionFilter;
      const matchesQuery =
        !q ||
        b.name.toLowerCase().includes(q) ||
        b.city.toLowerCase().includes(q) ||
        b.address.toLowerCase().includes(q);
      return matchesRegion && matchesQuery;
    });
  }, [regionFilter, branchQuery]);

  const handleGoogleSignIn = async () => {
    setAuthBusy(true);
    setAuthNotice(null);
    try {
      await signInWithGoogle();
    } catch (error) {
      setAuthNotice(
        error instanceof Error ? error.message : 'Unable to sign in with Google.'
      );
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    setAuthBusy(true);
    try {
      await signOutUser();
    } finally {
      setAuthBusy(false);
    }
  };

  const handleDownloadGuide = (docId: string, title: string) => {
    const content = `GCB Bank PLC — ${title}\nOfficial Website: https://www.gcb.com.gh/\nCustomer Service Toll-Free: 0800 422 422\nMobile Banking USSD: *422#\n\nVisit any GCB Bank branch or download the official GCB Mobile App on Google Play or Apple App Store for full interactive banking forms.`;
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${docId}-gcb-summary.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setDownloadedId(docId);
    setTimeout(() => setDownloadedId(null), 2500);
  };

  const handlePdfSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    setUploadError(null);
    setUploadSuccess(null);
    const selected = e.target.files?.[0] ?? null;
    if (!selected) {
      setPdfFile(null);
      return;
    }

    const lowerName = selected.name.toLowerCase();
    if (selected.type !== 'application/pdf' || !lowerName.endsWith('.pdf')) {
      setPdfFile(null);
      setUploadError(
        'Only non-executable PDF documents (.pdf) are permitted. App installers (.apk, .ipa, .exe) are blocked.'
      );
      return;
    }

    if (selected.size > 10 * 1024 * 1024) {
      setPdfFile(null);
      setUploadError('PDF file must be 10 MB or smaller.');
      return;
    }

    setPdfFile(selected);
  };

  const handleUploadPdfDocument = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isVerifiedAdmin || !user) return;
    setUploadError(null);
    setUploadSuccess(null);

    const trimmedTitle = docTitle.trim();
    const trimmedSummary = docSummary.trim();

    if (trimmedTitle.length < 3 || trimmedTitle.length > 140) {
      setUploadError('Document title must be between 3 and 140 characters.');
      return;
    }
    if (trimmedSummary.length < 10 || trimmedSummary.length > 400) {
      setUploadError('Document summary must be between 10 and 400 characters.');
      return;
    }
    if (!pdfFile) {
      setUploadError('Please select a valid PDF document (.pdf) to upload.');
      return;
    }

    setUploadingDoc(true);
    const docId = `doc_${Date.now()}`;
    const safeFileName =
      pdfFile.name
        .replace(/\.pdf$/i, '')
        .replace(/[^a-zA-Z0-9_-]/g, '_')
        .slice(0, 64) || 'document';
    const storagePath = `documents/${docId}/${safeFileName}.pdf`;

    try {
      const storageRef = ref(storage, storagePath);
      await uploadBytes(storageRef, pdfFile, {
        contentType: 'application/pdf',
      });
      const fileUrl = await getDownloadURL(storageRef);

      const sizeKb = Math.max(1, Math.round(pdfFile.size / 1024));
      const sizeLabel =
        sizeKb >= 1024
          ? `${(sizeKb / 1024).toFixed(1)} MB · PDF`
          : `${sizeKb} KB · PDF`;

      const docPath = `documents/${docId}`;
      try {
        await setDoc(doc(db, 'documents', docId), {
          title: trimmedTitle,
          category: docCategory,
          summary: trimmedSummary,
          sizeLabel,
          mimeType: 'application/pdf',
          fileUrl,
          storagePath,
          uploadedBy: user.uid,
          createdAt: serverTimestamp(),
        });
      } catch (fsErr) {
        handleFirestoreError(fsErr, OperationType.CREATE, docPath);
      }

      const createdRecord: FirestoreDocumentItem = {
        id: docId,
        title: trimmedTitle,
        category: docCategory,
        summary: trimmedSummary,
        sizeLabel,
        mimeType: 'application/pdf',
        fileUrl,
        storagePath,
        uploadedBy: user.uid,
      };
      setCloudDocs((prev) => [createdRecord, ...prev]);
      setDocTitle('');
      setDocSummary('');
      setPdfFile(null);
      setUploadSuccess('PDF document uploaded to Firebase Storage and published.');
    } catch (err) {
      const rawMessage = err instanceof Error ? err.message : String(err);
      if (
        rawMessage.includes('storage/unauthorized') ||
        rawMessage.includes('storage/unknown') ||
        rawMessage.includes('not found') ||
        rawMessage.includes('CORS')
      ) {
        setUploadError(
          'Firebase Storage upload failed. Make sure Storage is enabled in your Firebase Console (Storage -> Get started) and apply the included storage.rules file.'
        );
      } else {
        setUploadError(rawMessage);
      }
    } finally {
      setUploadingDoc(false);
    }
  };

  const handleDeleteCloudDoc = async (item: FirestoreDocumentItem) => {
    if (!isVerifiedAdmin) return;
    const docPath = `documents/${item.id}`;
    try {
      try {
        await deleteObject(ref(storage, item.storagePath));
      } catch {
        // Proceed with Firestore cleanup even if storage object was already removed
      }
      await deleteDoc(doc(db, 'documents', item.id));
      setCloudDocs((prev) => prev.filter((d) => d.id !== item.id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, docPath);
    }
  };

  const handleToggleBranchBookmark = async (branchId: string, branchName: string) => {
    if (!user || !user.emailVerified) {
      setAuthNotice('Sign in with Google below to save favorite branches.');
      return;
    }
    const path = `users/${user.uid}/bookmarks/${branchId}`;
    const refDoc = doc(db, 'users', user.uid, 'bookmarks', branchId);
    try {
      if (bookmarkedBranchIds[branchId]) {
        await deleteDoc(refDoc);
      } else {
        await setDoc(refDoc, {
          userId: user.uid,
          branchId,
          branchName,
          note: 'Saved GCB branch',
          createdAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  };

  const handleCreateInquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !user.emailVerified) return;

    const subject = inqSubject.trim();
    const city = inqCity.trim();
    const message = inqMessage.trim();
    const customerName = (user.displayName || user.email || 'GCB Customer')
      .trim()
      .slice(0, 100);

    if (subject.length < 3 || subject.length > 120) {
      setInqStatusMsg('Subject must be between 3 and 120 characters.');
      return;
    }
    if (message.length < 10 || message.length > 1000) {
      setInqStatusMsg('Inquiry message must be between 10 and 1,000 characters.');
      return;
    }

    setInqSubmitting(true);
    setInqStatusMsg(null);
    const inquiryId = `inq_${Date.now()}`;
    const path = `inquiries/${inquiryId}`;

    try {
      await setDoc(doc(db, 'inquiries', inquiryId), {
        userId: user.uid,
        customerName,
        subject,
        branchCity: city || 'Accra',
        message,
        status: 'open',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setInqSubject('');
      setInqMessage('');
      setInqStatusMsg('Inquiry saved to your GCB support history.');
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    } finally {
      setInqSubmitting(false);
    }
  };

  const handleDeleteInquiry = async (inquiryId: string) => {
    if (!user) return;
    const path = `inquiries/${inquiryId}`;
    try {
      await deleteDoc(doc(db, 'inquiries', inquiryId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  };

  return (
    <>
      {/* Indicative FX & Reference Rates */}
      <section
        id="fx-rates"
        className="scroll-mt-16 sm:scroll-mt-20 py-10 sm:py-16 bg-neutral-50 border-b border-neutral-200"
      >
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-7">
              <p className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
                Treasury &amp; Money Transfer
              </p>
              <h2 className="mt-1 font-display text-2xl sm:text-3xl font-bold tracking-tight text-neutral-950">
                Indicative Foreign Exchange Rates
              </h2>
              <p className="mt-2 text-sm text-neutral-600 max-w-xl">
                Indicative daily foreign currency buying and selling rates against the Ghana Cedi (GH¢) for remittances, card settlements, and trade finance.
              </p>

              <div className="mt-6 overflow-x-auto bg-white border border-neutral-200 rounded-xl">
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead className="bg-neutral-100 text-neutral-700 border-b border-neutral-200">
                    <tr>
                      <th className="py-3 px-2.5 sm:px-4 font-semibold">Currency</th>
                      <th className="py-3 px-2.5 sm:px-4 font-semibold">Code</th>
                      <th className="py-3 px-2.5 sm:px-4 font-semibold">
                        <span className="sm:hidden">Buy (¢)</span>
                        <span className="hidden sm:inline">Bank Buying (GH¢)</span>
                      </th>
                      <th className="py-3 px-2.5 sm:px-4 font-semibold">
                        <span className="sm:hidden">Sell (¢)</span>
                        <span className="hidden sm:inline">Bank Selling (GH¢)</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-200 tabular-nums">
                    {FX_RATES.map((rate) => (
                      <tr key={rate.code} className="hover:bg-neutral-50">
                        <td className="py-3 px-2.5 sm:px-4 font-medium text-neutral-900">
                          {rate.currency}
                        </td>
                        <td className="py-3 px-2.5 sm:px-4 font-mono text-xs font-semibold text-neutral-600">
                          {rate.code}
                        </td>
                        <td className="py-3 px-2.5 sm:px-4 font-mono text-neutral-900">
                          {rate.buying.toFixed(2)}
                        </td>
                        <td className="py-3 px-2.5 sm:px-4 font-mono font-semibold text-neutral-950">
                          {rate.selling.toFixed(2)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Interactive FX Estimator */}
            <div className="lg:col-span-5 bg-white border border-neutral-200 rounded-xl p-5 sm:p-6">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-lg font-bold text-neutral-950">
                  Quick Currency Estimator
                </h3>
                <ArrowLeftRight className="w-4 h-4 text-neutral-500" aria-hidden="true" />
              </div>

              <div className="mt-4 grid grid-cols-2 sm:flex items-center gap-1 p-1 bg-neutral-100 rounded-lg">
                <button
                  type="button"
                  onClick={() => setDirection('buy')}
                  className={`min-h-[44px] sm:min-h-0 flex-1 py-2 sm:py-1.5 px-2.5 sm:px-3 text-xs font-semibold rounded-md transition-colors ${
                    direction === 'buy'
                      ? 'bg-white text-neutral-950 shadow-xs'
                      : 'text-neutral-600 hover:text-neutral-950'
                  }`}
                >
                  Convert to GH¢ (Buying)
                </button>
                <button
                  type="button"
                  onClick={() => setDirection('sell')}
                  className={`min-h-[44px] sm:min-h-0 flex-1 py-2 sm:py-1.5 px-2.5 sm:px-3 text-xs font-semibold rounded-md transition-colors ${
                    direction === 'sell'
                      ? 'bg-white text-neutral-950 shadow-xs'
                      : 'text-neutral-600 hover:text-neutral-950'
                  }`}
                >
                  Purchase FX (Selling)
                </button>
              </div>

              <div className="mt-4 space-y-3">
                <div>
                  <label
                    htmlFor="fx-currency"
                    className="block text-xs font-semibold text-neutral-700 mb-1"
                  >
                    Currency
                  </label>
                  <select
                    id="fx-currency"
                    value={selectedCode}
                    onChange={(e) => setSelectedCode(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2.5 bg-white border border-neutral-300 rounded-lg text-sm font-medium text-neutral-900 focus:outline-none focus:ring-2 focus:ring-[#F5B316]"
                  >
                    {FX_RATES.map((rate) => (
                      <option key={rate.code} value={rate.code}>
                        {rate.code} — {rate.currency}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="fx-amount"
                    className="block text-xs font-semibold text-neutral-700 mb-1"
                  >
                    Amount ({selectedCode})
                  </label>
                  <input
                    id="fx-amount"
                    type="number"
                    min="0"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2.5 bg-white border border-neutral-300 rounded-lg text-sm font-mono text-neutral-900 focus:outline-none focus:ring-2 focus:ring-[#F5B316]"
                  />
                </div>
              </div>

              <div className="mt-5 p-4 rounded-lg bg-[#F4F4F4] border border-neutral-200">
                <p className="text-xs text-neutral-500">Estimated Value in Ghana Cedis</p>
                <p className="mt-1 font-display text-2xl font-extrabold text-neutral-950 tabular-nums">
                  GH¢{' '}
                  {convertedGhs.toLocaleString('en-GH', {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </p>
                <p className="mt-1 text-[11px] text-neutral-500">
                  Rate applied: 1 {selectedCode} = GH¢{' '}
                  {(direction === 'buy' ? activeRate.buying : activeRate.selling).toFixed(2)}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Downloads Section (Firestore + Firebase Storage PDF Document Library) */}
      <section
        id="downloads"
        className="scroll-mt-16 sm:scroll-mt-20 py-10 sm:py-16 bg-white border-b border-neutral-200"
      >
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
                Forms, Tariffs &amp; Disclosures · PDF Library
              </p>
              <h2 className="mt-1 font-display text-2xl sm:text-3xl font-bold tracking-tight text-neutral-950">
                Downloads &amp; Customer Guides
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {user ? (
                <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
                  <span className="text-xs text-neutral-600 break-all">
                    Signed in as <strong className="text-neutral-950">{user.email}</strong>
                  </span>
                  <button
                    type="button"
                    disabled={authBusy}
                    onClick={handleSignOut}
                    className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2 bg-neutral-100 hover:bg-neutral-200 border border-neutral-300 rounded-lg text-xs font-semibold text-neutral-900 transition-colors"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Sign Out</span>
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={authBusy}
                  onClick={handleGoogleSignIn}
                  className="min-h-[44px] w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#F5B316] hover:bg-[#E0A10B] rounded-lg text-xs sm:text-sm font-semibold text-neutral-950 transition-colors"
                >
                  <LogIn className="w-4 h-4" />
                  <span>Sign In with Google</span>
                </button>
              )}
            </div>
          </div>

          {authNotice && (
            <div className="mb-6 p-3.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900">
              {authNotice}
            </div>
          )}

          {/* Admin-Only PDF Upload Panel (Firebase Storage + Firestore) */}
          {isVerifiedAdmin && (
            <form
              onSubmit={handleUploadPdfDocument}
              className="mb-8 p-6 rounded-xl border border-neutral-200 bg-neutral-50 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-base font-bold text-neutral-950">
                    Publish Official PDF Document (Firebase Storage)
                  </h3>
                  <p className="text-xs text-neutral-600 mt-0.5">
                    Upload non-executable PDF tariff guides, account forms, or notices (max 10 MB).
                  </p>
                </div>
                <span className="text-xs font-mono text-neutral-500">PDF Only</span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label
                    htmlFor="doc-title"
                    className="block text-xs font-semibold text-neutral-700 mb-1"
                  >
                    Document Title
                  </label>
                  <input
                    id="doc-title"
                    type="text"
                    value={docTitle}
                    onChange={(e) => setDocTitle(e.target.value)}
                    placeholder="e.g. Q4 2026 Tariff Schedule"
                    maxLength={140}
                    className="w-full px-3 py-2 bg-white border border-neutral-300 rounded-lg text-sm text-neutral-900 focus:outline-none focus:ring-2 focus:ring-[#F5B316]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="doc-category"
                    className="block text-xs font-semibold text-neutral-700 mb-1"
                  >
                    Category
                  </label>
                  <select
                    id="doc-category"
                    value={docCategory}
                    onChange={(e) =>
                      setDocCategory(e.target.value as FirestoreDocumentItem['category'])
                    }
                    className="w-full px-3 py-2 bg-white border border-neutral-300 rounded-lg text-sm text-neutral-900 focus:outline-none focus:ring-2 focus:ring-[#F5B316]"
                  >
                    {DOC_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="doc-pdf-file"
                    className="block text-xs font-semibold text-neutral-700 mb-1"
                  >
                    PDF File (.pdf)
                  </label>
                  <input
                    id="doc-pdf-file"
                    type="file"
                    accept="application/pdf,.pdf"
                    onChange={handlePdfSelect}
                    className="w-full text-xs text-neutral-700 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-neutral-900 file:text-white hover:file:bg-neutral-800"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="doc-summary"
                  className="block text-xs font-semibold text-neutral-700 mb-1"
                >
                  Summary
                </label>
                <input
                  id="doc-summary"
                  type="text"
                  value={docSummary}
                  onChange={(e) => setDocSummary(e.target.value)}
                  placeholder="Brief description of what this tariff or form covers..."
                  maxLength={400}
                  className="w-full px-3 py-2 bg-white border border-neutral-300 rounded-lg text-sm text-neutral-900 focus:outline-none focus:ring-2 focus:ring-[#F5B316]"
                />
              </div>

              {uploadError && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <div>
                    <p>{uploadError}</p>
                    <a
                      href="https://console.firebase.google.com/project/gen-lang-client-0768042086/storage"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 mt-1 font-semibold underline"
                    >
                      <span>Open Firebase Storage Console</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </div>
              )}

              {uploadSuccess && (
                <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{uploadSuccess}</span>
                </div>
              )}

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={uploadingDoc}
                  className="inline-flex items-center gap-2 px-4 py-2 bg-neutral-950 hover:bg-neutral-800 disabled:opacity-60 text-white text-xs sm:text-sm font-semibold rounded-lg transition-colors"
                >
                  <FileUp className="w-4 h-4 text-[#F5B316]" />
                  <span>{uploadingDoc ? 'Uploading PDF...' : 'Upload & Publish PDF'}</span>
                </button>
              </div>
            </form>
          )}

          {/* Cloud-Hosted PDF Documents from Firestore + Storage */}
          {!docsLoading && cloudDocs.length > 0 && (
            <div className="mb-6 grid grid-cols-1 md:grid-cols-2 gap-4">
              {cloudDocs.map((docItem) => (
                <div
                  key={docItem.id}
                  className="p-5 rounded-xl border border-amber-300 bg-amber-50/40 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div>
                    <div className="flex items-center gap-2 text-xs text-neutral-600">
                      <span>{docItem.category}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono">{docItem.sizeLabel}</span>
                    </div>
                    <h3 className="mt-1 font-display text-base font-bold text-neutral-950">
                      {docItem.title}
                    </h3>
                    <p className="mt-1 text-xs text-neutral-600 leading-relaxed">
                      {docItem.summary}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 w-full sm:w-auto">
                    <a
                      href={docItem.fileUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[44px] flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#F5B316] hover:bg-[#E0A10B] rounded-lg text-xs font-semibold text-neutral-950 transition-colors whitespace-nowrap"
                    >
                      <FileDown className="w-4 h-4" />
                      <span>Download PDF</span>
                    </a>
                    {isVerifiedAdmin && (
                      <button
                        type="button"
                        onClick={() => handleDeleteCloudDoc(docItem)}
                        aria-label={`Delete ${docItem.title}`}
                        className="w-11 h-11 sm:w-9 sm:h-9 flex items-center justify-center bg-white hover:bg-red-50 border border-neutral-300 text-neutral-700 hover:text-red-700 rounded-lg transition-colors shrink-0"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Built-in Reference Guides */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {DOWNLOAD_DOCUMENTS.map((docItem) => {
              const isDone = downloadedId === docItem.id;
              return (
                <div
                  key={docItem.id}
                  className="p-5 rounded-xl border border-neutral-200 bg-neutral-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div>
                    <div className="flex items-center gap-2 text-xs text-neutral-500">
                      <span>{docItem.category}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono">{docItem.size}</span>
                    </div>
                    <h3 className="mt-1 font-display text-base font-bold text-neutral-950">
                      {docItem.title}
                    </h3>
                    <p className="mt-1 text-xs text-neutral-600 leading-relaxed">
                      {docItem.summary}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleDownloadGuide(docItem.id, docItem.title)}
                    className="min-h-[44px] w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-white hover:bg-neutral-100 border border-neutral-300 rounded-lg text-xs font-semibold text-neutral-900 transition-colors whitespace-nowrap shrink-0"
                  >
                    {isDone ? (
                      <>
                        <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                        <span>Downloaded</span>
                      </>
                    ) : (
                      <>
                        <FileDown className="w-4 h-4 text-neutral-700" />
                        <span>Download Summary</span>
                      </>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Branch Contacts, ATM Locator & Customer Inquiries */}
      <section
        id="branches"
        className="scroll-mt-16 sm:scroll-mt-20 py-10 sm:py-16 bg-neutral-50 border-b border-neutral-200"
      >
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
                185+ Branches &amp; 340+ ATMs Nationwide
              </p>
              <h2 className="mt-1 font-display text-2xl sm:text-3xl font-bold tracking-tight text-neutral-950">
                Branch Contacts &amp; ATM Locator
              </h2>
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5 w-full md:w-auto">
              <div className="relative">
                <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={branchQuery}
                  onChange={(e) => setBranchQuery(e.target.value)}
                  placeholder="Filter by city or branch..."
                  aria-label="Filter branches by city or name"
                  className="w-full min-h-[44px] sm:w-60 pl-9 pr-3 py-2.5 bg-white border border-neutral-300 rounded-lg text-sm text-neutral-900 focus:outline-none focus:ring-2 focus:ring-[#F5B316]"
                />
              </div>

              <select
                value={regionFilter}
                onChange={(e) => setRegionFilter(e.target.value)}
                aria-label="Filter by region"
                className="min-h-[44px] px-3 py-2.5 bg-white border border-neutral-300 rounded-lg text-sm font-medium text-neutral-900 focus:outline-none focus:ring-2 focus:ring-[#F5B316]"
              >
                {regions.map((reg) => (
                  <option key={reg} value={reg}>
                    {reg === 'All' ? 'All Regions' : `${reg} Region`}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {filteredBranches.length === 0 ? (
            <div className="p-8 bg-white border border-neutral-200 rounded-xl text-center">
              <p className="text-sm font-semibold text-neutral-900">
                No branches match &ldquo;{branchQuery}&rdquo;.
              </p>
              <button
                type="button"
                onClick={() => {
                  setBranchQuery('');
                  setRegionFilter('All');
                }}
                className="mt-3 min-h-[44px] px-4 py-2 text-xs font-semibold bg-[#F5B316] text-neutral-950 rounded-lg"
              >
                Reset Branch Filter
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredBranches.map((branch) => {
                const isSaved = Boolean(bookmarkedBranchIds[branch.id]);
                return (
                  <article
                    key={branch.id}
                    className="bg-white border border-neutral-200 rounded-xl p-5 flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 text-xs text-neutral-500">
                        <span>
                          {branch.region} Region · {branch.city}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleToggleBranchBookmark(branch.id, branch.name)}
                          aria-label={isSaved ? `Remove ${branch.name} bookmark` : `Bookmark ${branch.name}`}
                          className={`min-h-[36px] inline-flex items-center gap-1 px-2.5 py-1.5 rounded text-xs font-semibold transition-colors ${
                            isSaved
                              ? 'bg-[#F5B316]/25 text-neutral-950'
                              : 'text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900'
                          }`}
                        >
                          {isSaved ? (
                            <>
                              <BookmarkCheck className="w-3.5 h-3.5 text-[#D97706]" />
                              <span>Saved</span>
                            </>
                          ) : (
                            <>
                              <Bookmark className="w-3.5 h-3.5" />
                              <span>Save</span>
                            </>
                          )}
                        </button>
                      </div>
                      <h3 className="mt-1.5 font-display text-base font-bold text-neutral-950">
                        {branch.name}
                      </h3>
                      <div className="mt-3 space-y-2 text-xs text-neutral-600">
                        <p className="flex items-start gap-2">
                          <MapPin className="w-3.5 h-3.5 text-neutral-500 shrink-0 mt-0.5" />
                          <span>{branch.address}</span>
                        </p>
                        <p className="flex items-start gap-2">
                          <Clock className="w-3.5 h-3.5 text-neutral-500 shrink-0 mt-0.5" />
                          <span>{branch.hours}</span>
                        </p>
                        <p className="flex items-start gap-2">
                          <Phone className="w-3.5 h-3.5 text-neutral-500 shrink-0 mt-0.5" />
                          <span className="font-mono">{branch.phone}</span>
                        </p>
                      </div>
                    </div>

                    <div className="mt-4 pt-3 border-t border-neutral-100 text-xs font-medium text-neutral-800">
                      {branch.atmNote}
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {/* Customer Support Inquiry Form backed by Firestore */}
          <div className="mt-10 bg-white border border-neutral-200 rounded-xl p-5 sm:p-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              <div className="lg:col-span-6">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-neutral-500">
                  <MessageSquarePlus className="w-4 h-4 text-[#D97706]" />
                  <span>Customer Experience Desk</span>
                </div>
                <h3 className="mt-1.5 font-display text-xl font-bold text-neutral-950">
                  Submit a Branch or Service Inquiry
                </h3>
                <p className="mt-1.5 text-sm text-neutral-600">
                  Sign in with Google to log a branch callback request or service inquiry. Your inquiries are privately scoped to your verified account.
                </p>

                {user && user.emailVerified ? (
                  <form onSubmit={handleCreateInquiry} className="mt-5 space-y-3.5">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label
                          htmlFor="inq-subject"
                          className="block text-xs font-semibold text-neutral-700 mb-1"
                        >
                          Subject
                        </label>
                        <input
                          id="inq-subject"
                          type="text"
                          value={inqSubject}
                          onChange={(e) => setInqSubject(e.target.value)}
                          placeholder="e.g. Link2Home account inquiry"
                          maxLength={120}
                          className="w-full min-h-[44px] px-3 py-2.5 bg-white border border-neutral-300 rounded-lg text-sm text-neutral-900 focus:outline-none focus:ring-2 focus:ring-[#F5B316]"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="inq-city"
                          className="block text-xs font-semibold text-neutral-700 mb-1"
                        >
                          Preferred Branch City
                        </label>
                        <input
                          id="inq-city"
                          type="text"
                          value={inqCity}
                          onChange={(e) => setInqCity(e.target.value)}
                          maxLength={60}
                          className="w-full min-h-[44px] px-3 py-2.5 bg-white border border-neutral-300 rounded-lg text-sm text-neutral-900 focus:outline-none focus:ring-2 focus:ring-[#F5B316]"
                        />
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="inq-message"
                        className="block text-xs font-semibold text-neutral-700 mb-1"
                      >
                        Message
                      </label>
                      <textarea
                        id="inq-message"
                        rows={3}
                        value={inqMessage}
                        onChange={(e) => setInqMessage(e.target.value)}
                        placeholder="Describe how our branch or digital support team can assist..."
                        maxLength={1000}
                        className="w-full px-3 py-2.5 bg-white border border-neutral-300 rounded-lg text-sm text-neutral-900 focus:outline-none focus:ring-2 focus:ring-[#F5B316]"
                      />
                    </div>

                    {inqStatusMsg && (
                      <p className="text-xs font-medium text-neutral-800">{inqStatusMsg}</p>
                    )}

                    <button
                      type="submit"
                      disabled={inqSubmitting}
                      className="min-h-[44px] w-full sm:w-auto px-4 py-2.5 bg-[#F5B316] hover:bg-[#E0A10B] disabled:opacity-60 text-neutral-950 text-xs sm:text-sm font-semibold rounded-lg transition-colors"
                    >
                      {inqSubmitting ? 'Submitting...' : 'Submit Inquiry'}
                    </button>
                  </form>
                ) : (
                  <div className="mt-5 p-4 rounded-lg bg-neutral-50 border border-neutral-200 flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-3">
                    <p className="text-xs sm:text-sm text-neutral-700">
                      Sign in with Google to save branches and track customer inquiries.
                    </p>
                    <button
                      type="button"
                      disabled={authBusy}
                      onClick={handleGoogleSignIn}
                      className="min-h-[44px] w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-neutral-950 hover:bg-neutral-800 text-white text-xs font-semibold rounded-lg"
                    >
                      <LogIn className="w-3.5 h-3.5 text-[#F5B316]" />
                      <span>Sign In</span>
                    </button>
                  </div>
                )}
              </div>

              <div className="lg:col-span-6">
                <h4 className="font-display text-sm font-bold text-neutral-950">
                  Your Saved Inquiries
                </h4>
                {!user ? (
                  <p className="mt-2 text-xs text-neutral-500">
                    Sign in to view your submitted inquiries.
                  </p>
                ) : inquiries.length === 0 ? (
                  <p className="mt-2 text-xs text-neutral-500">
                    You have no submitted inquiries yet.
                  </p>
                ) : (
                  <div className="mt-3 space-y-2.5 max-h-64 overflow-y-auto pr-1">
                    {inquiries.map((inq) => (
                      <div
                        key={inq.id}
                        className="p-3.5 rounded-lg border border-neutral-200 bg-neutral-50 flex items-start justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <p className="text-xs text-neutral-500">
                            {inq.branchCity} · Status: <strong className="text-neutral-900">{inq.status}</strong>
                          </p>
                          <p className="text-sm font-semibold text-neutral-950 truncate mt-0.5">
                            {inq.subject}
                          </p>
                          <p className="text-xs text-neutral-600 mt-1 line-clamp-2">
                            {inq.message}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDeleteInquiry(inq.id)}
                          aria-label={`Delete inquiry ${inq.subject}`}
                          className="w-10 h-10 flex items-center justify-center text-neutral-500 hover:text-red-700 rounded transition-colors shrink-0"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
