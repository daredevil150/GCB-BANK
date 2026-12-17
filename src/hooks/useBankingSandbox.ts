import { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  ADMIN_EMAIL,
  auth,
  db,
  handleFirestoreError,
  OperationType,
  signInWithGoogle,
  signOutUser,
} from '../firebase';

export type SandboxAccountType =
  | 'Standard Savings'
  | 'Flexsave'
  | 'Current Account'
  | 'Link2Home Diaspora';

export type SandboxCurrency = 'GHS' | 'USD' | 'GBP' | 'EUR';

export type VerificationStatus = 'pending' | 'verified' | 'rejected';

export type SandboxChannel =
  | 'GCB Instant'
  | 'G-Money'
  | 'PAPSS Cross-Border'
  | 'WorldRemit / Remitly'
  | 'SWIFT Wire'
  | 'Account Deposit'
  | 'Admin Adjustment';

export interface SandboxAccount {
  id: string;
  ownerId?: string;
  ownerName?: string;
  accountLabel: string;
  accountType: SandboxAccountType;
  accountNumber: string;
  currency: SandboxCurrency;
  balance: number;
  verificationStatus: VerificationStatus;
  createdAtMs: number;
}

export type TransactionStatus = 'completed' | 'pending' | 'cancelled';

export type BannerSeverity = 'info' | 'warning' | 'critical';

export interface ServiceControlState {
  momoPaused: boolean;
  momoPauseReason: string;
  bannerEnabled: boolean;
  bannerTitle: string;
  bannerMessage: string;
  bannerSeverity: BannerSeverity;
  updatedAtMs: number;
}

export interface SandboxTransaction {
  id: string;
  accountId: string;
  accountLabel: string;
  direction: 'send' | 'receive';
  channel: SandboxChannel;
  counterparty: string;
  currency: SandboxCurrency;
  amount: number;
  reference: string;
  note: string;
  transferType?: string;
  recipientBank?: string;
  recipientAccount?: string;
  routingCode?: string;
  senderAccountNumber?: string;
  fee?: number;
  balanceAfter?: number;
  status?: TransactionStatus;
  createdAtMs: number;
}

export interface CreateAccountInput {
  accountLabel: string;
  accountType: SandboxAccountType;
  currency: SandboxCurrency;
  openingBalance?: number;
  ownerName?: string;
}

export interface ExecuteTransactionInput {
  accountId: string;
  direction: 'send' | 'receive';
  channel: SandboxChannel;
  counterparty: string;
  amount: number;
  note?: string;
  targetAccountId?: string;
  transferType?: string;
  recipientBank?: string;
  recipientAccount?: string;
  routingCode?: string;
  fee?: number;
}

export interface GcbAccountLookupResult {
  accountNumber: string;
  accountId: string;
  ownerId: string;
  ownerName: string;
  accountLabel: string;
  accountType: SandboxAccountType;
  currency: SandboxCurrency;
  verificationStatus: VerificationStatus;
  source: 'own' | 'cloud' | 'local';
}

export interface GcbTransferInput {
  sourceAccountId: string;
  targetAccountNumber: string;
  amount: number;
  note?: string;
  senderName?: string;
}

export interface AdminManagedAccount {
  storageScope: 'cloud' | 'local';
  ownerId: string;
  ownerName: string;
  accountId: string;
  accountNumber: string;
  accountLabel: string;
  accountType: SandboxAccountType;
  currency: SandboxCurrency;
  balance: number;
  verificationStatus: VerificationStatus;
  birthdate?: string;
  phoneNumber?: string;
  ghanaCardMasked?: string;
  faceVerified?: boolean;
}

export interface AdminMomoTransaction {
  storageScope: 'cloud' | 'local';
  ownerId: string;
  ownerName: string;
  transaction: SandboxTransaction;
}

export interface GcbCustomerProfile {
  fullName: string;
  birthdate: string;
  phoneNumber?: string;
  faceVerified: boolean;
  faceVerifiedAtMs: number;
  ghanaCardNumber: string;
  startupAccountNumber?: string;
  createdAtMs: number;
}

export interface SignUpWithGcbInput {
  fullName: string;
  birthdate: string;
  phoneNumber: string;
  faceVerified: boolean;
  ghanaCardNumber: string;
  preferredCurrency?: SandboxCurrency;
}

interface PendingGcbVoucher {
  transferId: string;
  senderUid: string;
  senderName: string;
  senderAccountNumber: string;
  recipientUid: string;
  recipientAccountId: string;
  recipientAccountNumber: string;
  currency: SandboxCurrency;
  amount: number;
  reference: string;
  note: string;
}

const LOCAL_STORAGE_KEY = 'gcb_web_accounts_v1';
const LOCAL_PROFILE_KEY = 'gcb_customer_profile_v1';
const LOCAL_SERVICE_CONTROL_KEY = 'gcb_service_controls_v1';

export const DEFAULT_SERVICE_CONTROLS: ServiceControlState = {
  momoPaused: false,
  momoPauseReason: '',
  bannerEnabled: false,
  bannerTitle: 'Service Maintenance Notice',
  bannerMessage: '',
  bannerSeverity: 'warning',
  updatedAtMs: 0,
};

export const CURRENCY_SYMBOL: Record<SandboxCurrency, string> = {
  GHS: 'GH¢',
  USD: '$',
  GBP: '£',
  EUR: '€',
};

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function normalizePhoneNumber(raw: string): string {
  const cleaned = raw.trim().replace(/[\s\-()]/g, '');
  if (cleaned.startsWith('00')) {
    return `+${cleaned.slice(2)}`;
  }
  return cleaned;
}

export function isValidPhoneNumber(raw: string): boolean {
  return /^[+0-9][0-9]{8,18}$/.test(normalizePhoneNumber(raw));
}

export function normalizeGhanaCardNumber(raw: string): string {
  const cleaned = raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (cleaned.startsWith('GHA') && cleaned.length === 13) {
    return `GHA-${cleaned.slice(3, 12)}-${cleaned.slice(12)}`;
  }
  if (/^[0-9]{10}$/.test(cleaned)) {
    return `GHA-${cleaned.slice(0, 9)}-${cleaned.slice(9)}`;
  }
  return raw.trim().toUpperCase();
}

export function isValidGhanaCardNumber(raw: string): boolean {
  return /^GHA-[0-9]{9}-[0-9]$/.test(normalizeGhanaCardNumber(raw));
}

export function maskGhanaCardNumber(card: string): string {
  const norm = normalizeGhanaCardNumber(card);
  if (!/^GHA-[0-9]{9}-[0-9]$/.test(norm)) return card;
  return `GHA-•••••${norm.slice(9, 13)}-${norm.slice(14)}`;
}

function validateEnrollmentBirthdate(birthdate: string): void {
  if (!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(birthdate)) {
    throw new Error('Enter a valid date of birth (YYYY-MM-DD).');
  }
  const [y, m, d] = birthdate.split('-').map(Number);
  const parsed = new Date(Date.UTC(y, m - 1, d));
  if (
    parsed.getUTCFullYear() !== y ||
    parsed.getUTCMonth() !== m - 1 ||
    parsed.getUTCDate() !== d
  ) {
    throw new Error('Enter a valid calendar date of birth.');
  }
  const now = new Date();
  let age = now.getUTCFullYear() - y;
  const monthDiff = now.getUTCMonth() + 1 - m;
  if (monthDiff < 0 || (monthDiff === 0 && now.getUTCDate() < d)) {
    age -= 1;
  }
  if (age < 18 || age > 110) {
    throw new Error('You must be at least 18 years old to sign up with GCB.');
  }
}

function generateGcbAccountNumber(): string {
  const digits = Math.floor(1000000 + Math.random() * 9000000);
  return `101110${digits}`;
}

function generateTransactionReference(): string {
  const ts = Date.now().toString(36).toUpperCase();
  const suffix = Math.floor(100 + Math.random() * 900);
  return `TXN-${ts}${suffix}`.slice(0, 32);
}

function loadLocalServiceControls(): ServiceControlState {
  try {
    const raw = localStorage.getItem(LOCAL_SERVICE_CONTROL_KEY);
    if (!raw) return DEFAULT_SERVICE_CONTROLS;
    const parsed = JSON.parse(raw) as Partial<ServiceControlState>;
    return {
      momoPaused: Boolean(parsed.momoPaused),
      momoPauseReason:
        typeof parsed.momoPauseReason === 'string' ? parsed.momoPauseReason : '',
      bannerEnabled: Boolean(parsed.bannerEnabled),
      bannerTitle:
        typeof parsed.bannerTitle === 'string' && parsed.bannerTitle.trim()
          ? parsed.bannerTitle
          : DEFAULT_SERVICE_CONTROLS.bannerTitle,
      bannerMessage:
        typeof parsed.bannerMessage === 'string' ? parsed.bannerMessage : '',
      bannerSeverity:
        parsed.bannerSeverity === 'info' ||
        parsed.bannerSeverity === 'warning' ||
        parsed.bannerSeverity === 'critical'
          ? parsed.bannerSeverity
          : 'warning',
      updatedAtMs: typeof parsed.updatedAtMs === 'number' ? parsed.updatedAtMs : 0,
    };
  } catch {
    return DEFAULT_SERVICE_CONTROLS;
  }
}

function loadLocalProfile(): GcbCustomerProfile | null {
  try {
    const raw = localStorage.getItem(LOCAL_PROFILE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<GcbCustomerProfile>;
    if (
      !parsed.fullName ||
      !parsed.birthdate ||
      !parsed.faceVerified ||
      !parsed.ghanaCardNumber
    ) {
      return null;
    }
    return {
      fullName: parsed.fullName,
      birthdate: parsed.birthdate,
      phoneNumber:
        typeof parsed.phoneNumber === 'string' ? parsed.phoneNumber : undefined,
      faceVerified: Boolean(parsed.faceVerified),
      faceVerifiedAtMs: parsed.faceVerifiedAtMs ?? Date.now(),
      ghanaCardNumber: parsed.ghanaCardNumber,
      startupAccountNumber: parsed.startupAccountNumber,
      createdAtMs: parsed.createdAtMs ?? Date.now(),
    };
  } catch {
    return null;
  }
}

function loadLocalAccountsState(): {
  accounts: SandboxAccount[];
  transactions: SandboxTransaction[];
} {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) return { accounts: [], transactions: [] };
    const parsed = JSON.parse(raw) as {
      accounts?: Partial<SandboxAccount>[];
      transactions?: SandboxTransaction[];
    };
    if (!Array.isArray(parsed.accounts) || !Array.isArray(parsed.transactions)) {
      return { accounts: [], transactions: [] };
    }
    const normalizedAccounts: SandboxAccount[] = parsed.accounts
      .filter((a): a is SandboxAccount => Boolean(a && a.id && a.accountNumber))
      .map((a) => ({
        ...a,
        verificationStatus: a.verificationStatus ?? 'pending',
        ownerName: a.ownerName ?? 'GCB Customer',
      }));
    return {
      accounts: normalizedAccounts,
      transactions: parsed.transactions,
    };
  } catch {
    return { accounts: [], transactions: [] };
  }
}

export function useBankingSandbox() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [localState, setLocalState] = useState<{
    accounts: SandboxAccount[];
    transactions: SandboxTransaction[];
  }>(() => loadLocalAccountsState());
  const [localProfile, setLocalProfile] = useState<GcbCustomerProfile | null>(() =>
    loadLocalProfile()
  );
  const [cloudAccounts, setCloudAccounts] = useState<SandboxAccount[]>([]);
  const [cloudTransactions, setCloudTransactions] = useState<SandboxTransaction[]>([]);
  const [cloudProfile, setCloudProfile] = useState<GcbCustomerProfile | null>(null);
  const [pendingVouchers, setPendingVouchers] = useState<PendingGcbVoucher[]>([]);
  const [serviceControls, setServiceControls] = useState<ServiceControlState>(() =>
    loadLocalServiceControls()
  );
  const [cloudLoading, setCloudLoading] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const claimingIdsRef = useRef<Set<string>>(new Set());

  const isCloudSynced = Boolean(authReady && user && user.emailVerified);
  const isVerifiedAdmin = Boolean(
    isCloudSynced && user?.email === ADMIN_EMAIL
  );

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (!authReady) return;
    const ctrlPath = 'service_controls/banking_status';
    const unsub = onSnapshot(
      doc(db, 'service_controls', 'banking_status'),
      (snap) => {
        if (!snap.exists()) return;
        const data = snap.data() as {
          momoPaused?: boolean;
          momoPauseReason?: string;
          bannerEnabled?: boolean;
          bannerTitle?: string;
          bannerMessage?: string;
          bannerSeverity?: BannerSeverity;
          updatedAt?: { toMillis?: () => number };
        };
        const next: ServiceControlState = {
          momoPaused: Boolean(data.momoPaused),
          momoPauseReason: data.momoPauseReason ?? '',
          bannerEnabled: Boolean(data.bannerEnabled),
          bannerTitle: data.bannerTitle ?? DEFAULT_SERVICE_CONTROLS.bannerTitle,
          bannerMessage: data.bannerMessage ?? '',
          bannerSeverity:
            data.bannerSeverity === 'info' ||
            data.bannerSeverity === 'warning' ||
            data.bannerSeverity === 'critical'
              ? data.bannerSeverity
              : 'warning',
          updatedAtMs: data.updatedAt?.toMillis?.() ?? Date.now(),
        };
        setServiceControls(next);
        try {
          localStorage.setItem(LOCAL_SERVICE_CONTROL_KEY, JSON.stringify(next));
        } catch {
          // Ignore storage quota errors
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, ctrlPath);
      }
    );
    return unsub;
  }, [authReady]);

  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(localState));
    } catch {
      // Ignore storage quota errors in restricted frames
    }
  }, [localState]);

  useEffect(() => {
    try {
      if (localProfile) {
        localStorage.setItem(LOCAL_PROFILE_KEY, JSON.stringify(localProfile));
      } else {
        localStorage.removeItem(LOCAL_PROFILE_KEY);
      }
    } catch {
      // Ignore storage quota errors
    }
  }, [localProfile]);

  useEffect(() => {
    if (!isCloudSynced || !user) {
      setCloudAccounts([]);
      setCloudTransactions([]);
      setCloudProfile(null);
      setPendingVouchers([]);
      setCloudLoading(false);
      return;
    }

    setCloudLoading(true);
    const uid = user.uid;
    const accountsPath = `users/${uid}/web_accounts`;
    const txnsPath = `users/${uid}/web_transactions`;
    const profilePath = `users/${uid}/profile/enrollment`;
    const transfersPath = 'gcb_transfers';

    const unsubProfile = onSnapshot(
      doc(db, 'users', uid, 'profile', 'enrollment'),
      (snap) => {
        if (!snap.exists()) {
          setCloudProfile(null);
          return;
        }
        const data = snap.data() as {
          fullName: string;
          birthdate: string;
          phoneNumber?: string;
          faceVerified: boolean;
          faceVerifiedAt?: { toMillis?: () => number };
          ghanaCardNumber: string;
          startupAccountNumber?: string;
          createdAt?: { toMillis?: () => number };
        };
        setCloudProfile({
          fullName: data.fullName,
          birthdate: data.birthdate,
          phoneNumber: data.phoneNumber,
          faceVerified: Boolean(data.faceVerified),
          faceVerifiedAtMs: data.faceVerifiedAt?.toMillis?.() ?? Date.now(),
          ghanaCardNumber: data.ghanaCardNumber,
          startupAccountNumber: data.startupAccountNumber,
          createdAtMs: data.createdAt?.toMillis?.() ?? Date.now(),
        });
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, profilePath);
      }
    );

    const unsubAccounts = onSnapshot(
      query(collection(db, accountsPath), limit(25)),
      (snap) => {
        const list: SandboxAccount[] = snap.docs
          .map((d) => {
            const data = d.data() as {
              userId?: string;
              ownerName?: string;
              accountLabel: string;
              accountType: SandboxAccountType;
              accountNumber: string;
              currency: SandboxCurrency;
              balance: number;
              verificationStatus?: VerificationStatus;
              createdAt?: { toMillis?: () => number };
            };
            return {
              id: d.id,
              ownerId: data.userId ?? uid,
              ownerName:
                data.ownerName ?? user.displayName ?? user.email?.split('@')[0] ?? 'GCB Customer',
              accountLabel: data.accountLabel,
              accountType: data.accountType,
              accountNumber: data.accountNumber,
              currency: data.currency,
              balance: data.balance,
              verificationStatus: data.verificationStatus ?? 'pending',
              createdAtMs: data.createdAt?.toMillis?.() ?? Date.now(),
            };
          })
          .sort((a, b) => b.createdAtMs - a.createdAtMs);
        setCloudAccounts(list);
        setCloudLoading(false);
      },
      (error) => {
        setCloudLoading(false);
        handleFirestoreError(error, OperationType.LIST, accountsPath);
      }
    );

    const unsubTxns = onSnapshot(
      query(collection(db, txnsPath), limit(50)),
      (snap) => {
        const list: SandboxTransaction[] = snap.docs
          .map((d) => {
            const data = d.data() as {
              accountId: string;
              accountLabel: string;
              direction: 'send' | 'receive';
              channel: SandboxChannel;
              counterparty: string;
              currency: SandboxCurrency;
              amount: number;
              reference: string;
              note: string;
              transferType?: string;
              recipientBank?: string;
              recipientAccount?: string;
              routingCode?: string;
              senderAccountNumber?: string;
              fee?: number;
              balanceAfter?: number;
              status?: TransactionStatus;
              createdAt?: { toMillis?: () => number };
            };
            return {
              id: d.id,
              accountId: data.accountId,
              accountLabel: data.accountLabel,
              direction: data.direction,
              channel: data.channel,
              counterparty: data.counterparty,
              currency: data.currency,
              amount: data.amount,
              reference: data.reference,
              note: data.note,
              transferType: data.transferType,
              recipientBank: data.recipientBank,
              recipientAccount: data.recipientAccount,
              routingCode: data.routingCode,
              senderAccountNumber: data.senderAccountNumber,
              fee: data.fee,
              balanceAfter: data.balanceAfter,
              status: data.status ?? 'completed',
              createdAtMs: data.createdAt?.toMillis?.() ?? Date.now(),
            };
          })
          .sort((a, b) => b.createdAtMs - a.createdAtMs);
        setCloudTransactions(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, txnsPath);
      }
    );

    const unsubIncoming = onSnapshot(
      query(
        collection(db, transfersPath),
        where('recipientUid', '==', uid),
        where('status', '==', 'pending'),
        limit(15)
      ),
      (snap) => {
        const list: PendingGcbVoucher[] = snap.docs.map((d) => {
          const data = d.data() as PendingGcbVoucher;
          return {
            ...data,
            transferId: data.transferId || d.id,
          };
        });
        setPendingVouchers(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, transfersPath);
      }
    );

    return () => {
      unsubProfile();
      unsubAccounts();
      unsubTxns();
      unsubIncoming();
    };
  }, [isCloudSynced, user]);

  // Safely settle any incoming cross-user GCB-to-GCB vouchers outside onSnapshot
  useEffect(() => {
    if (!isCloudSynced || !user || pendingVouchers.length === 0 || cloudAccounts.length === 0) {
      return;
    }

    const settle = async () => {
      for (const voucher of pendingVouchers) {
        if (claimingIdsRef.current.has(voucher.transferId)) continue;
        const targetAcc = cloudAccounts.find((a) => a.id === voucher.recipientAccountId);
        if (!targetAcc) continue;

        claimingIdsRef.current.add(voucher.transferId);
        const uid = user.uid;
        const txnId = `txn_${Date.now()}_${Math.floor(100 + Math.random() * 900)}`;
        const batch = writeBatch(db);
        const voucherRef = doc(db, 'gcb_transfers', voucher.transferId);
        const targetAccRef = doc(db, 'users', uid, 'web_accounts', targetAcc.id);
        const txnRef = doc(db, 'users', uid, 'web_transactions', txnId);

        const nextRecipientBalance = round2(targetAcc.balance + voucher.amount);
        batch.update(voucherRef, {
          status: 'credited',
          creditedAt: serverTimestamp(),
        });
        batch.update(targetAccRef, {
          balance: nextRecipientBalance,
          updatedAt: serverTimestamp(),
        });
        batch.set(txnRef, {
          userId: uid,
          accountId: targetAcc.id,
          accountLabel: targetAcc.accountLabel,
          direction: 'receive',
          channel: 'GCB Instant',
          counterparty: `${voucher.senderName} (${voucher.senderAccountNumber})`.slice(0, 80),
          currency: voucher.currency,
          amount: voucher.amount,
          reference: `${voucher.reference}R`.slice(0, 32),
          note: voucher.note || 'GCB-to-GCB inward transfer',
          transferType: 'GCB-to-GCB Inward',
          recipientBank: 'GCB Bank PLC',
          recipientAccount: targetAcc.accountNumber,
          routingCode: 'GHCBGHAC',
          senderAccountNumber: voucher.senderAccountNumber,
          fee: 0,
          balanceAfter: nextRecipientBalance,
          createdAt: serverTimestamp(),
        });

        try {
          await batch.commit();
        } catch (error) {
          claimingIdsRef.current.delete(voucher.transferId);
          handleFirestoreError(
            error,
            OperationType.WRITE,
            `gcb_transfers/${voucher.transferId}`
          );
        }
      }
    };

    void settle();
  }, [isCloudSynced, user, pendingVouchers, cloudAccounts]);

  const accounts = isCloudSynced ? cloudAccounts : localState.accounts;
  const transactions = isCloudSynced ? cloudTransactions : localState.transactions;
  const customerProfile = isCloudSynced ? cloudProfile : localProfile;
  const isSignedUpWithGcb = Boolean(
    customerProfile?.faceVerified &&
      customerProfile?.ghanaCardNumber &&
      customerProfile?.fullName
  );

  const signUpWithGcb = useCallback(
    async (
      input: SignUpWithGcbInput
    ): Promise<{ profile: GcbCustomerProfile; startupAccount: SandboxAccount }> => {
      const cleanName = input.fullName.trim().slice(0, 80);
      if (cleanName.length < 2) {
        throw new Error('Enter your full legal name (at least 2 characters).');
      }

      validateEnrollmentBirthdate(input.birthdate.trim());

      const normalizedPhone = normalizePhoneNumber(input.phoneNumber);
      if (!isValidPhoneNumber(normalizedPhone)) {
        throw new Error(
          'Enter a valid mobile number (9–19 digits, e.g. 0241234567 or +233241234567).'
        );
      }

      if (!input.faceVerified) {
        throw new Error(
          'Complete Live Face Verification before continuing to Ghana Card entry.'
        );
      }

      const normalizedCard = normalizeGhanaCardNumber(input.ghanaCardNumber);
      if (!/^GHA-[0-9]{9}-[0-9]$/.test(normalizedCard)) {
        throw new Error(
          'Enter a valid Ghana Card number in the format GHA-XXXXXXXXX-X (e.g. GHA-724819305-2).'
        );
      }

      const nowMs = Date.now();
      const startupCurrency: SandboxCurrency = input.preferredCurrency ?? 'GHS';
      const accountNumber = generateGcbAccountNumber();
      const accountId = `acc_${nowMs}_${Math.floor(100 + Math.random() * 900)}`;

      const profile: GcbCustomerProfile = {
        fullName: cleanName,
        birthdate: input.birthdate.trim(),
        phoneNumber: normalizedPhone,
        faceVerified: true,
        faceVerifiedAtMs: nowMs,
        ghanaCardNumber: normalizedCard,
        startupAccountNumber: accountNumber,
        createdAtMs: nowMs,
      };

      const startupAccount: SandboxAccount = {
        id: accountId,
        ownerId: user?.uid ?? 'local-user',
        ownerName: cleanName,
        accountLabel: 'GCB Start-Up Account',
        accountType: 'Standard Savings',
        accountNumber,
        currency: startupCurrency,
        balance: 0,
        verificationStatus: 'pending',
        createdAtMs: nowMs,
      };

      if (isCloudSynced && user) {
        const uid = user.uid;
        const enrollPath = `users/${uid}/profile/enrollment`;
        const batch = writeBatch(db);

        batch.set(doc(db, 'users', uid, 'profile', 'enrollment'), {
          userId: uid,
          fullName: cleanName,
          birthdate: input.birthdate.trim(),
          phoneNumber: normalizedPhone,
          faceVerified: true,
          faceVerifiedAt: serverTimestamp(),
          ghanaCardNumber: normalizedCard,
          startupAccountNumber: accountNumber,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        batch.set(doc(db, 'users', uid, 'web_accounts', accountId), {
          userId: uid,
          ownerName: cleanName,
          accountLabel: 'GCB Start-Up Account',
          accountType: 'Standard Savings',
          accountNumber,
          currency: startupCurrency,
          balance: 0,
          verificationStatus: 'pending',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        batch.set(doc(db, 'gcb_account_directory', accountNumber), {
          accountNumber,
          accountId,
          ownerId: uid,
          ownerName: cleanName,
          accountLabel: 'GCB Start-Up Account',
          accountType: 'Standard Savings',
          currency: startupCurrency,
          verificationStatus: 'pending',
          updatedAt: serverTimestamp(),
        });

        try {
          await batch.commit();
        } catch (error) {
          handleFirestoreError(error, OperationType.WRITE, enrollPath);
        }

        return { profile, startupAccount };
      }

      setLocalProfile(profile);
      setLocalState((prev) => ({
        ...prev,
        accounts: [startupAccount, ...prev.accounts],
      }));

      return { profile, startupAccount };
    },
    [isCloudSynced, user]
  );

  const createAccount = useCallback(
    async (input: CreateAccountInput): Promise<SandboxAccount> => {
      if (!isSignedUpWithGcb || !customerProfile) {
        throw new Error(
          'Sign up with GCB first (name, birthdate, live face verification, and Ghana Card number) to create accounts.'
        );
      }

      const label = input.accountLabel.trim().slice(0, 60);
      if (label.length < 2) {
        throw new Error('Account nickname must be at least 2 characters.');
      }
      const openingBalance = round2(
        Math.max(0, Math.min(1000000, input.openingBalance ?? 0))
      );
      const accountNumber = generateGcbAccountNumber();
      const accountId = `acc_${Date.now()}_${Math.floor(100 + Math.random() * 900)}`;
      const nowMs = Date.now();
      const resolvedOwnerName = (
        input.ownerName ||
        customerProfile.fullName ||
        user?.displayName ||
        user?.email?.split('@')[0] ||
        'GCB Customer'
      )
        .trim()
        .slice(0, 80);

      const newAccount: SandboxAccount = {
        id: accountId,
        ownerId: user?.uid ?? 'local-user',
        ownerName: resolvedOwnerName,
        accountLabel: label,
        accountType: input.accountType,
        accountNumber,
        currency: input.currency,
        balance: openingBalance,
        verificationStatus: 'pending',
        createdAtMs: nowMs,
      };

      if (isCloudSynced && user) {
        const uid = user.uid;
        const accountPath = `users/${uid}/web_accounts/${accountId}`;
        const batch = writeBatch(db);
        batch.set(doc(db, 'users', uid, 'web_accounts', accountId), {
          userId: uid,
          ownerName: resolvedOwnerName,
          accountLabel: label,
          accountType: input.accountType,
          accountNumber,
          currency: input.currency,
          balance: openingBalance,
          verificationStatus: 'pending',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        batch.set(doc(db, 'gcb_account_directory', accountNumber), {
          accountNumber,
          accountId,
          ownerId: uid,
          ownerName: resolvedOwnerName,
          accountLabel: label,
          accountType: input.accountType,
          currency: input.currency,
          verificationStatus: 'pending',
          updatedAt: serverTimestamp(),
        });

        if (openingBalance > 0) {
          const txnId = `txn_${Date.now()}_${Math.floor(100 + Math.random() * 900)}`;
          batch.set(doc(db, 'users', uid, 'web_transactions', txnId), {
            userId: uid,
            accountId,
            accountLabel: label,
            direction: 'receive',
            channel: 'Account Deposit',
            counterparty: 'Opening Balance',
            currency: input.currency,
            amount: openingBalance,
            reference: generateTransactionReference(),
            note: `Opening allocation (${input.accountType})`,
            createdAt: serverTimestamp(),
          });
        }

        try {
          await batch.commit();
        } catch (error) {
          handleFirestoreError(error, OperationType.CREATE, accountPath);
        }
        return newAccount;
      }

      setLocalState((prev) => {
        const nextTxns = [...prev.transactions];
        if (openingBalance > 0) {
          nextTxns.unshift({
            id: `txn_${nowMs}`,
            accountId,
            accountLabel: label,
            direction: 'receive',
            channel: 'Account Deposit',
            counterparty: 'Opening Balance',
            currency: input.currency,
            amount: openingBalance,
            reference: generateTransactionReference(),
            note: `Opening allocation (${input.accountType})`,
            createdAtMs: nowMs,
          });
        }
        return {
          accounts: [newAccount, ...prev.accounts],
          transactions: nextTxns,
        };
      });

      return newAccount;
    },
    [customerProfile, isCloudSynced, isSignedUpWithGcb, user]
  );

  const executeTransaction = useCallback(
    async (input: ExecuteTransactionInput): Promise<SandboxTransaction> => {
      const sourceAccount = accounts.find((a) => a.id === input.accountId);
      if (!sourceAccount) {
        throw new Error('Select a valid account first.');
      }

      if (input.direction === 'send' && sourceAccount.verificationStatus === 'rejected') {
        throw new Error(
          'This account verification was rejected by Admin and cannot send funds.'
        );
      }

      const amount = round2(input.amount);
      if (!Number.isFinite(amount) || amount <= 0 || amount > 1000000) {
        throw new Error('Amount must be greater than 0 and up to 1,000,000.');
      }

      const fee = round2(
        input.direction === 'send' && typeof input.fee === 'number' && Number.isFinite(input.fee)
          ? Math.max(0, Math.min(50000, input.fee))
          : 0
      );
      const totalDebit = round2(amount + fee);

      if (input.direction === 'send' && totalDebit > sourceAccount.balance) {
        throw new Error(
          `Insufficient balance in ${sourceAccount.accountLabel}. Needed: ${CURRENCY_SYMBOL[sourceAccount.currency]} ${totalDebit.toFixed(2)}, Available: ${CURRENCY_SYMBOL[sourceAccount.currency]} ${sourceAccount.balance.toFixed(2)}.`
        );
      }

      const targetInternal =
        input.direction === 'send' && input.targetAccountId
          ? accounts.find((a) => a.id === input.targetAccountId)
          : undefined;

      if (targetInternal && targetInternal.id === sourceAccount.id) {
        throw new Error('Source and destination accounts must be different.');
      }
      if (targetInternal && targetInternal.currency !== sourceAccount.currency) {
        throw new Error(
          `Internal transfers require matching currency (${sourceAccount.currency}).`
        );
      }

      const counterparty = (
        targetInternal
          ? `${targetInternal.ownerName ?? targetInternal.accountLabel} (${targetInternal.accountNumber})`
          : input.counterparty
      )
        .trim()
        .slice(0, 80);

      if (counterparty.length < 2) {
        throw new Error('Enter a recipient or sender name (2–80 characters).');
      }

      const note = (input.note ?? '').trim().slice(0, 140);
      const transferType = input.transferType?.trim().slice(0, 48);
      const recipientBank = input.recipientBank?.trim().slice(0, 80);
      const recipientAccount = (
        targetInternal ? targetInternal.accountNumber : input.recipientAccount
      )
        ?.trim()
        .slice(0, 40);
      const routingCode = input.routingCode?.trim().slice(0, 32);
      const reference = generateTransactionReference();
      const nowMs = Date.now();
      const txnId = `txn_${nowMs}_${Math.floor(100 + Math.random() * 900)}`;

      const nextSourceBalance = round2(
        input.direction === 'send'
          ? sourceAccount.balance - totalDebit
          : sourceAccount.balance + amount
      );
      if (nextSourceBalance > 10000000) {
        throw new Error('Resulting account balance exceeds maximum limit of 10,000,000.');
      }

      const isMomoHold =
        input.direction === 'send' &&
        input.channel === 'G-Money' &&
        serviceControls.momoPaused;
      const txnStatus: TransactionStatus = isMomoHold ? 'pending' : 'completed';

      const primaryTxn: SandboxTransaction = {
        id: txnId,
        accountId: sourceAccount.id,
        accountLabel: sourceAccount.accountLabel,
        direction: input.direction,
        channel: input.channel,
        counterparty,
        currency: sourceAccount.currency,
        amount,
        reference,
        note,
        ...(transferType && transferType.length >= 2 ? { transferType } : {}),
        ...(recipientBank && recipientBank.length >= 2 ? { recipientBank } : {}),
        ...(recipientAccount && recipientAccount.length >= 4
          ? { recipientAccount }
          : {}),
        ...(routingCode && routingCode.length >= 2 ? { routingCode } : {}),
        senderAccountNumber: sourceAccount.accountNumber,
        fee,
        balanceAfter: nextSourceBalance,
        status: txnStatus,
        createdAtMs: nowMs,
      };

      if (isCloudSynced && user) {
        const uid = user.uid;
        const batchPath = `users/${uid}/web_transactions/${txnId}`;
        const batch = writeBatch(db);

        batch.update(doc(db, 'users', uid, 'web_accounts', sourceAccount.id), {
          balance: nextSourceBalance,
          updatedAt: serverTimestamp(),
        });

        batch.set(doc(db, 'users', uid, 'web_transactions', txnId), {
          userId: uid,
          accountId: sourceAccount.id,
          accountLabel: sourceAccount.accountLabel,
          direction: input.direction,
          channel: input.channel,
          counterparty,
          currency: sourceAccount.currency,
          amount,
          reference,
          note,
          ...(transferType && transferType.length >= 2 ? { transferType } : {}),
          ...(recipientBank && recipientBank.length >= 2 ? { recipientBank } : {}),
          ...(recipientAccount && recipientAccount.length >= 4
            ? { recipientAccount }
            : {}),
          ...(routingCode && routingCode.length >= 2 ? { routingCode } : {}),
          senderAccountNumber: sourceAccount.accountNumber,
          fee,
          balanceAfter: nextSourceBalance,
          status: txnStatus,
          createdAt: serverTimestamp(),
        });

        if (targetInternal) {
          const recvId = `txn_${nowMs}_in_${Math.floor(100 + Math.random() * 900)}`;
          const nextTargetBalance = round2(targetInternal.balance + amount);
          batch.update(doc(db, 'users', uid, 'web_accounts', targetInternal.id), {
            balance: nextTargetBalance,
            updatedAt: serverTimestamp(),
          });
          batch.set(doc(db, 'users', uid, 'web_transactions', recvId), {
            userId: uid,
            accountId: targetInternal.id,
            accountLabel: targetInternal.accountLabel,
            direction: 'receive',
            channel: input.channel,
            counterparty: `${sourceAccount.ownerName ?? sourceAccount.accountLabel} (${sourceAccount.accountNumber})`.slice(0, 80),
            currency: targetInternal.currency,
            amount,
            reference: `${reference}R`.slice(0, 32),
            note: note || 'GCB-to-GCB internal credit',
            ...(transferType && transferType.length >= 2 ? { transferType } : {}),
            recipientBank: 'GCB Bank PLC',
            recipientAccount: targetInternal.accountNumber,
            ...(routingCode && routingCode.length >= 2 ? { routingCode } : {}),
            senderAccountNumber: sourceAccount.accountNumber,
            fee: 0,
            balanceAfter: nextTargetBalance,
            createdAt: serverTimestamp(),
          });
        }

        try {
          await batch.commit();
        } catch (error) {
          handleFirestoreError(error, OperationType.WRITE, batchPath);
        }
        return primaryTxn;
      }

      setLocalState((prev) => {
        const nextTargetBalance = targetInternal
          ? round2(targetInternal.balance + amount)
          : undefined;
        const updatedAccounts = prev.accounts.map((acc) => {
          if (acc.id === sourceAccount.id) {
            return { ...acc, balance: nextSourceBalance };
          }
          if (targetInternal && acc.id === targetInternal.id && nextTargetBalance !== undefined) {
            return { ...acc, balance: nextTargetBalance };
          }
          return acc;
        });

        const addedTxns: SandboxTransaction[] = [primaryTxn];
        if (targetInternal && nextTargetBalance !== undefined) {
          addedTxns.push({
            id: `txn_${nowMs}_in`,
            accountId: targetInternal.id,
            accountLabel: targetInternal.accountLabel,
            direction: 'receive',
            channel: input.channel,
            counterparty: `${sourceAccount.ownerName ?? sourceAccount.accountLabel} (${sourceAccount.accountNumber})`.slice(0, 80),
            currency: targetInternal.currency,
            amount,
            reference: `${reference}R`.slice(0, 32),
            note: note || 'GCB-to-GCB internal credit',
            transferType: transferType || 'Own Account Transfer',
            recipientBank: 'GCB Bank PLC',
            recipientAccount: targetInternal.accountNumber,
            routingCode: routingCode || 'GHCBGHAC',
            senderAccountNumber: sourceAccount.accountNumber,
            fee: 0,
            balanceAfter: nextTargetBalance,
            createdAtMs: nowMs,
          });
        }

        return {
          accounts: updatedAccounts,
          transactions: [...addedTxns, ...prev.transactions],
        };
      });

      return primaryTxn;
    },
    [accounts, isCloudSynced, serviceControls.momoPaused, user]
  );

  const lookupGcbAccount = useCallback(
    async (rawAccountNumber: string): Promise<GcbAccountLookupResult | null> => {
      const cleaned = rawAccountNumber.trim().toUpperCase().replace(/\s+/g, '');
      if (!/^(WEB-[A-Z]{3}-[0-9]{4,8}|[0-9]{10,16})$/.test(cleaned)) {
        return null;
      }

      const ownMatch = accounts.find(
        (a) => a.accountNumber.toUpperCase() === cleaned
      );
      if (ownMatch) {
        return {
          accountNumber: ownMatch.accountNumber,
          accountId: ownMatch.id,
          ownerId: ownMatch.ownerId ?? user?.uid ?? 'local-user',
          ownerName: ownMatch.ownerName ?? ownMatch.accountLabel,
          accountLabel: ownMatch.accountLabel,
          accountType: ownMatch.accountType,
          currency: ownMatch.currency,
          verificationStatus: ownMatch.verificationStatus,
          source: 'own',
        };
      }

      if (isCloudSynced && user) {
        const dirPath = `gcb_account_directory/${cleaned}`;
        try {
          const snap = await getDoc(doc(db, 'gcb_account_directory', cleaned));
          if (snap.exists()) {
            const data = snap.data() as Omit<GcbAccountLookupResult, 'source'>;
            return {
              ...data,
              source: 'cloud',
            };
          }
        } catch (error) {
          handleFirestoreError(error, OperationType.GET, dirPath);
        }
      }

      return null;
    },
    [accounts, isCloudSynced, user]
  );

  const executeGcbTransfer = useCallback(
    async (input: GcbTransferInput): Promise<SandboxTransaction> => {
      const sourceAccount = accounts.find((a) => a.id === input.sourceAccountId);
      if (!sourceAccount) {
        throw new Error('Select a valid source GCB account.');
      }

      if (sourceAccount.verificationStatus === 'rejected') {
        throw new Error(
          'This account verification was rejected by Admin and cannot send funds.'
        );
      }

      const amount = round2(input.amount);
      if (!Number.isFinite(amount) || amount <= 0 || amount > 1000000) {
        throw new Error('Amount must be greater than 0 and up to 1,000,000.');
      }
      if (amount > sourceAccount.balance) {
        throw new Error(
          `Insufficient balance in ${sourceAccount.accountLabel}. Available: ${CURRENCY_SYMBOL[sourceAccount.currency]} ${sourceAccount.balance.toFixed(2)}.`
        );
      }

      const target = await lookupGcbAccount(input.targetAccountNumber);
      if (!target) {
        throw new Error(
          'Beneficiary GCB account not found. Enter an active 13-digit GCB or WEB account number.'
        );
      }
      if (target.accountNumber === sourceAccount.accountNumber) {
        throw new Error('From Account and To Account must be different.');
      }
      if (target.currency !== sourceAccount.currency) {
        throw new Error(
          `GCB-to-GCB transfer requires matching currency (${sourceAccount.currency}).`
        );
      }
      if (target.verificationStatus === 'rejected') {
        throw new Error('Destination GCB account is currently restricted.');
      }

      // Case A: Same user's accounts (local or cloud)
      if (target.source === 'own' || (isCloudSynced && user && target.ownerId === user.uid)) {
        return executeTransaction({
          accountId: sourceAccount.id,
          direction: 'send',
          channel: 'GCB Instant',
          counterparty: `${target.ownerName} (${target.accountNumber})`,
          amount,
          note: input.note || 'GCB-to-GCB Transfer',
          targetAccountId: target.accountId,
          transferType: 'GCB-to-GCB Transfer',
          recipientBank: 'GCB Bank PLC',
          recipientAccount: target.accountNumber,
          routingCode: 'GHCBGHAC',
          fee: 0,
        });
      }

      // Case B: Cross-user Cloud GCB Transfer via /gcb_transfers voucher
      if (!isCloudSynced || !user) {
        throw new Error('Sign in with Google to transfer across different GCB users.');
      }

      const uid = user.uid;
      const nowMs = Date.now();
      const reference = generateTransactionReference();
      const txnId = `txn_${nowMs}_${Math.floor(100 + Math.random() * 900)}`;
      const transferId = `gcbtr_${nowMs}_${Math.floor(100 + Math.random() * 900)}`;
      const senderName = (
        input.senderName ||
        sourceAccount.ownerName ||
        user.displayName ||
        'GCB Customer'
      )
        .trim()
        .slice(0, 80);
      const note = (input.note || 'GCB-to-GCB Transfer').trim().slice(0, 140);
      const counterparty = `${target.ownerName} (${target.accountNumber})`.slice(0, 80);
      const nextSourceBalance = round2(sourceAccount.balance - amount);

      const batch = writeBatch(db);
      batch.update(doc(db, 'users', uid, 'web_accounts', sourceAccount.id), {
        balance: nextSourceBalance,
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'users', uid, 'web_transactions', txnId), {
        userId: uid,
        accountId: sourceAccount.id,
        accountLabel: sourceAccount.accountLabel,
        direction: 'send',
        channel: 'GCB Instant',
        counterparty,
        currency: sourceAccount.currency,
        amount,
        reference,
        note,
        transferType: 'GCB-to-GCB Transfer',
        recipientBank: 'GCB Bank PLC',
        recipientAccount: target.accountNumber,
        routingCode: 'GHCBGHAC',
        senderAccountNumber: sourceAccount.accountNumber,
        fee: 0,
        balanceAfter: nextSourceBalance,
        createdAt: serverTimestamp(),
      });
      batch.set(doc(db, 'gcb_transfers', transferId), {
        transferId,
        senderUid: uid,
        senderName,
        senderAccountId: sourceAccount.id,
        senderAccountNumber: sourceAccount.accountNumber,
        recipientUid: target.ownerId,
        recipientAccountId: target.accountId,
        recipientAccountNumber: target.accountNumber,
        recipientName: target.ownerName,
        currency: sourceAccount.currency,
        amount,
        reference,
        note,
        status: 'pending',
        createdAt: serverTimestamp(),
      });

      try {
        await batch.commit();
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, `gcb_transfers/${transferId}`);
      }

      return {
        id: txnId,
        accountId: sourceAccount.id,
        accountLabel: sourceAccount.accountLabel,
        direction: 'send',
        channel: 'GCB Instant',
        counterparty,
        currency: sourceAccount.currency,
        amount,
        reference,
        note,
        transferType: 'GCB-to-GCB Transfer',
        recipientBank: 'GCB Bank PLC',
        recipientAccount: target.accountNumber,
        routingCode: 'GHCBGHAC',
        senderAccountNumber: sourceAccount.accountNumber,
        fee: 0,
        balanceAfter: nextSourceBalance,
        createdAtMs: nowMs,
      };
    },
    [accounts, executeTransaction, isCloudSynced, lookupGcbAccount, user]
  );

  // Admin: Fetch all Cloud Directory accounts + live balances + optional KYC metadata (plus local accounts)
  const adminFetchManagedAccounts = useCallback(async (): Promise<
    AdminManagedAccount[]
  > => {
    const localManaged: AdminManagedAccount[] = localState.accounts.map((acc) => ({
      storageScope: 'local',
      ownerId: acc.ownerId ?? 'local-user',
      ownerName: acc.ownerName ?? localProfile?.fullName ?? 'GCB Customer',
      accountId: acc.id,
      accountNumber: acc.accountNumber,
      accountLabel: acc.accountLabel,
      accountType: acc.accountType,
      currency: acc.currency,
      balance: acc.balance,
      verificationStatus: acc.verificationStatus ?? 'pending',
      birthdate: localProfile?.birthdate,
      phoneNumber: localProfile?.phoneNumber,
      ghanaCardMasked: localProfile?.ghanaCardNumber
        ? maskGhanaCardNumber(localProfile.ghanaCardNumber)
        : undefined,
      faceVerified: localProfile?.faceVerified,
    }));

    if (!isVerifiedAdmin) {
      return localManaged;
    }

    const dirPath = 'gcb_account_directory';
    const cloudManaged: AdminManagedAccount[] = [];
    try {
      const snap = await getDocs(query(collection(db, dirPath), limit(50)));
      const dirEntries = snap.docs.map(
        (d) => d.data() as Omit<GcbAccountLookupResult, 'source'>
      );

      const uniqueOwners = Array.from(new Set(dirEntries.map((e) => e.ownerId)));
      const profileByOwner = new Map<
        string,
        {
          birthdate?: string;
          phoneNumber?: string;
          ghanaCardMasked?: string;
          faceVerified?: boolean;
        }
      >();

      await Promise.all(
        uniqueOwners.map(async (ownerId) => {
          try {
            const pSnap = await getDoc(
              doc(db, 'users', ownerId, 'profile', 'enrollment')
            );
            if (!pSnap.exists()) return;
            const pData = pSnap.data() as {
              birthdate?: string;
              phoneNumber?: string;
              ghanaCardNumber?: string;
              faceVerified?: boolean;
            };
            profileByOwner.set(ownerId, {
              birthdate: pData.birthdate,
              phoneNumber: pData.phoneNumber,
              ghanaCardMasked: pData.ghanaCardNumber
                ? maskGhanaCardNumber(pData.ghanaCardNumber)
                : undefined,
              faceVerified: pData.faceVerified,
            });
          } catch {
            // Profiles are optional for pre-enrollment accounts
          }
        })
      );

      await Promise.all(
        dirEntries.map(async (entry) => {
          const accPath = `users/${entry.ownerId}/web_accounts/${entry.accountId}`;
          try {
            const accSnap = await getDoc(
              doc(db, 'users', entry.ownerId, 'web_accounts', entry.accountId)
            );
            if (!accSnap.exists()) return;
            const accData = accSnap.data() as {
              balance: number;
              verificationStatus?: VerificationStatus;
              ownerName?: string;
              accountLabel: string;
            };
            const kyc = profileByOwner.get(entry.ownerId);
            cloudManaged.push({
              storageScope: 'cloud',
              ownerId: entry.ownerId,
              ownerName: accData.ownerName ?? entry.ownerName,
              accountId: entry.accountId,
              accountNumber: entry.accountNumber,
              accountLabel: accData.accountLabel ?? entry.accountLabel,
              accountType: entry.accountType,
              currency: entry.currency,
              balance: accData.balance,
              verificationStatus:
                accData.verificationStatus ?? entry.verificationStatus ?? 'pending',
              birthdate: kyc?.birthdate,
              phoneNumber: kyc?.phoneNumber,
              ghanaCardMasked: kyc?.ghanaCardMasked,
              faceVerified: kyc?.faceVerified,
            });
          } catch (err) {
            handleFirestoreError(err, OperationType.GET, accPath);
          }
        })
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, dirPath);
    }

    return [...cloudManaged, ...localManaged];
  }, [isVerifiedAdmin, localProfile, localState.accounts]);

  // Admin: Add or Reduce Money on an Account
  const adminAdjustAccountBalance = useCallback(
    async (params: {
      account: AdminManagedAccount;
      mode: 'add' | 'reduce';
      amount: number;
      note?: string;
    }): Promise<number> => {
      const amount = round2(params.amount);
      if (!Number.isFinite(amount) || amount <= 0 || amount > 1000000) {
        throw new Error('Adjustment amount must be greater than 0 and up to 1,000,000.');
      }

      const { account, mode } = params;
      if (mode === 'reduce' && amount > account.balance) {
        throw new Error(
          `Cannot reduce more than available balance (${CURRENCY_SYMBOL[account.currency]} ${account.balance.toFixed(2)}).`
        );
      }

      const nextBalance = round2(
        mode === 'add' ? account.balance + amount : account.balance - amount
      );
      if (nextBalance > 10000000) {
        throw new Error('Resulting account balance exceeds maximum limit of 10,000,000.');
      }

      const reference = generateTransactionReference();
      const counterparty =
        mode === 'add' ? 'Admin Account Credit' : 'Admin Account Debit';
      const note = (
        params.note?.trim() ||
        (mode === 'add' ? 'Admin balance addition' : 'Admin balance reduction')
      ).slice(0, 140);

      if (account.storageScope === 'local') {
        const nowMs = Date.now();
        setLocalState((prev) => ({
          accounts: prev.accounts.map((a) =>
            a.id === account.accountId ? { ...a, balance: nextBalance } : a
          ),
          transactions: [
            {
              id: `txn_${nowMs}`,
              accountId: account.accountId,
              accountLabel: account.accountLabel,
              direction: mode === 'add' ? 'receive' : 'send',
              channel: 'Admin Adjustment',
              counterparty,
              currency: account.currency,
              amount,
              reference,
              note,
              createdAtMs: nowMs,
            },
            ...prev.transactions,
          ],
        }));
        return nextBalance;
      }

      if (!isVerifiedAdmin) {
        throw new Error('Verified Admin authentication required for cloud adjustments.');
      }

      const txnId = `txn_${Date.now()}_${Math.floor(100 + Math.random() * 900)}`;
      const accPath = `users/${account.ownerId}/web_accounts/${account.accountId}`;
      const batch = writeBatch(db);
      batch.update(
        doc(db, 'users', account.ownerId, 'web_accounts', account.accountId),
        {
          balance: nextBalance,
          updatedAt: serverTimestamp(),
        }
      );
      batch.set(doc(db, 'users', account.ownerId, 'web_transactions', txnId), {
        userId: account.ownerId,
        accountId: account.accountId,
        accountLabel: account.accountLabel,
        direction: mode === 'add' ? 'receive' : 'send',
        channel: 'Admin Adjustment',
        counterparty,
        currency: account.currency,
        amount,
        reference,
        note,
        createdAt: serverTimestamp(),
      });

      try {
        await batch.commit();
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, accPath);
      }

      return nextBalance;
    },
    [isVerifiedAdmin]
  );

  // Admin: Verify, Set Pending, or Reject Account
  const adminUpdateVerification = useCallback(
    async (params: {
      account: AdminManagedAccount;
      status: VerificationStatus;
    }) => {
      const { account, status } = params;

      if (account.storageScope === 'local') {
        setLocalState((prev) => ({
          ...prev,
          accounts: prev.accounts.map((a) =>
            a.id === account.accountId ? { ...a, verificationStatus: status } : a
          ),
        }));
        return;
      }

      if (!isVerifiedAdmin) {
        throw new Error('Verified Admin authentication required for verification updates.');
      }

      const accPath = `users/${account.ownerId}/web_accounts/${account.accountId}`;
      const batch = writeBatch(db);
      batch.update(
        doc(db, 'users', account.ownerId, 'web_accounts', account.accountId),
        {
          verificationStatus: status,
          updatedAt: serverTimestamp(),
        }
      );
      batch.set(
        doc(db, 'gcb_account_directory', account.accountNumber),
        {
          accountNumber: account.accountNumber,
          accountId: account.accountId,
          ownerId: account.ownerId,
          ownerName: account.ownerName,
          accountLabel: account.accountLabel,
          accountType: account.accountType,
          currency: account.currency,
          verificationStatus: status,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );

      try {
        await batch.commit();
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, accPath);
      }
    },
    [isVerifiedAdmin]
  );

  const deleteAccount = useCallback(
    async (accountId: string) => {
      if (isCloudSynced && user) {
        const uid = user.uid;
        const target = cloudAccounts.find((a) => a.id === accountId);
        try {
          const relatedTxns = cloudTransactions.filter((t) => t.accountId === accountId);
          await Promise.all([
            ...relatedTxns.map((t) =>
              deleteDoc(doc(db, 'users', uid, 'web_transactions', t.id))
            ),
            deleteDoc(doc(db, 'users', uid, 'web_accounts', accountId)),
            ...(target
              ? [deleteDoc(doc(db, 'gcb_account_directory', target.accountNumber))]
              : []),
          ]);
        } catch (error) {
          handleFirestoreError(
            error,
            OperationType.DELETE,
            `users/${uid}/web_accounts/${accountId}`
          );
        }
        return;
      }

      setLocalState((prev) => ({
        accounts: prev.accounts.filter((a) => a.id !== accountId),
        transactions: prev.transactions.filter((t) => t.accountId !== accountId),
      }));
    },
    [cloudAccounts, cloudTransactions, isCloudSynced, user]
  );

  const resetAccounts = useCallback(async () => {
    if (isCloudSynced && user) {
      const uid = user.uid;
      try {
        await Promise.all([
          ...cloudTransactions.map((t) =>
            deleteDoc(doc(db, 'users', uid, 'web_transactions', t.id))
          ),
          ...cloudAccounts.map((a) =>
            deleteDoc(doc(db, 'users', uid, 'web_accounts', a.id))
          ),
          ...cloudAccounts.map((a) =>
            deleteDoc(doc(db, 'gcb_account_directory', a.accountNumber))
          ),
        ]);
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `users/${uid}/web_accounts`);
      }
      return;
    }

    setLocalState({ accounts: [], transactions: [] });
  }, [cloudAccounts, cloudTransactions, isCloudSynced, user]);

  const signInToSync = useCallback(async (): Promise<User | null> => {
    setAuthBusy(true);
    try {
      const cred = await signInWithGoogle();
      return cred.user ?? auth.currentUser;
    } finally {
      setAuthBusy(false);
    }
  }, []);

  // Admin: Update Global MoMo Pause & Banking Dashboard Statement Banner
  const adminUpdateServiceControls = useCallback(
    async (next: Omit<ServiceControlState, 'updatedAtMs'>) => {
      const sanitized: ServiceControlState = {
        momoPaused: Boolean(next.momoPaused),
        momoPauseReason: next.momoPauseReason.trim().slice(0, 240),
        bannerEnabled: Boolean(next.bannerEnabled),
        bannerTitle:
          next.bannerTitle.trim().slice(0, 100) || 'Service Maintenance Notice',
        bannerMessage: next.bannerMessage.trim().slice(0, 400),
        bannerSeverity:
          next.bannerSeverity === 'info' ||
          next.bannerSeverity === 'warning' ||
          next.bannerSeverity === 'critical'
            ? next.bannerSeverity
            : 'warning',
        updatedAtMs: Date.now(),
      };

      setServiceControls(sanitized);
      try {
        localStorage.setItem(LOCAL_SERVICE_CONTROL_KEY, JSON.stringify(sanitized));
      } catch {
        // Ignore storage quota errors
      }

      if (isVerifiedAdmin && user) {
        const ctrlPath = 'service_controls/banking_status';
        try {
          await setDoc(doc(db, 'service_controls', 'banking_status'), {
            controlId: 'banking_status',
            momoPaused: sanitized.momoPaused,
            momoPauseReason: sanitized.momoPauseReason,
            bannerEnabled: sanitized.bannerEnabled,
            bannerTitle: sanitized.bannerTitle,
            bannerMessage: sanitized.bannerMessage,
            bannerSeverity: sanitized.bannerSeverity,
            updatedBy: user.uid,
            updatedAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.WRITE, ctrlPath);
        }
      }
    },
    [isVerifiedAdmin, user]
  );

  // Admin: Fetch MoMo Withdrawals across Cloud & Local Accounts for Pending Queue Management
  const adminFetchMomoWithdrawals = useCallback(async (): Promise<
    AdminMomoTransaction[]
  > => {
    const localMomo: AdminMomoTransaction[] = localState.transactions
      .filter((t) => t.channel === 'G-Money' && t.direction === 'send')
      .map((t) => {
        const matchedAcc = localState.accounts.find((a) => a.id === t.accountId);
        return {
          storageScope: 'local',
          ownerId: matchedAcc?.ownerId ?? 'local-user',
          ownerName:
            matchedAcc?.ownerName ?? localProfile?.fullName ?? 'GCB Customer',
          transaction: {
            ...t,
            status: t.status ?? 'completed',
          },
        };
      });

    if (!isVerifiedAdmin) {
      return localMomo;
    }

    const cloudMomo: AdminMomoTransaction[] = [];
    try {
      const dirSnap = await getDocs(
        query(collection(db, 'gcb_account_directory'), limit(50))
      );
      const ownerNames = new Map<string, string>();
      dirSnap.docs.forEach((d) => {
        const data = d.data() as { ownerId?: string; ownerName?: string };
        if (data.ownerId && !ownerNames.has(data.ownerId)) {
          ownerNames.set(data.ownerId, data.ownerName || 'GCB Customer');
        }
      });

      const ownerIds = Array.from(ownerNames.keys());
      await Promise.all(
        ownerIds.map(async (ownerId) => {
          const txnsPath = `users/${ownerId}/web_transactions`;
          try {
            const snap = await getDocs(query(collection(db, txnsPath), limit(40)));
            snap.docs.forEach((d) => {
              const data = d.data() as {
                accountId: string;
                accountLabel: string;
                direction: 'send' | 'receive';
                channel: SandboxChannel;
                counterparty: string;
                currency: SandboxCurrency;
                amount: number;
                reference: string;
                note: string;
                transferType?: string;
                recipientBank?: string;
                recipientAccount?: string;
                routingCode?: string;
                senderAccountNumber?: string;
                fee?: number;
                balanceAfter?: number;
                status?: TransactionStatus;
                createdAt?: { toMillis?: () => number };
              };
              if (data.channel === 'G-Money' && data.direction === 'send') {
                cloudMomo.push({
                  storageScope: 'cloud',
                  ownerId,
                  ownerName: ownerNames.get(ownerId) || 'GCB Customer',
                  transaction: {
                    id: d.id,
                    accountId: data.accountId,
                    accountLabel: data.accountLabel,
                    direction: data.direction,
                    channel: data.channel,
                    counterparty: data.counterparty,
                    currency: data.currency,
                    amount: data.amount,
                    reference: data.reference,
                    note: data.note,
                    transferType: data.transferType,
                    recipientBank: data.recipientBank,
                    recipientAccount: data.recipientAccount,
                    routingCode: data.routingCode,
                    senderAccountNumber: data.senderAccountNumber,
                    fee: data.fee,
                    balanceAfter: data.balanceAfter,
                    status: data.status ?? 'completed',
                    createdAtMs: data.createdAt?.toMillis?.() ?? Date.now(),
                  },
                });
              }
            });
          } catch {
            // Skip inaccessible owner subcollection
          }
        })
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'gcb_account_directory');
    }

    return [...cloudMomo, ...localMomo].sort(
      (a, b) => b.transaction.createdAtMs - a.transaction.createdAtMs
    );
  }, [isVerifiedAdmin, localProfile, localState.accounts, localState.transactions]);

  // Admin: Put MoMo Withdrawal on Pending, Complete/Release Pending, or Cancel & Refund
  const adminUpdateMomoTransactionStatus = useCallback(
    async (params: {
      item: AdminMomoTransaction;
      nextStatus: TransactionStatus;
    }) => {
      const { item, nextStatus } = params;
      const txn = item.transaction;
      const currentStatus = txn.status ?? 'completed';
      if (currentStatus === nextStatus) return;
      if (currentStatus === 'cancelled') {
        throw new Error('Cancelled and refunded withdrawals cannot be modified.');
      }

      const refundTotal = round2(txn.amount + (txn.fee ?? 0));
      const baseNote = txn.note.replace(/\s*\[(Held|Released|Cancelled).*?\]$/i, '').trim();
      const statusSuffix =
        nextStatus === 'pending'
          ? '[Held on Pending by Admin]'
          : nextStatus === 'completed'
          ? '[Released by Admin]'
          : '[Cancelled & Refunded by Admin]';
      const nextNote = [baseNote, statusSuffix]
        .filter(Boolean)
        .join(' ')
        .slice(0, 140);

      if (item.storageScope === 'local') {
        setLocalState((prev) => ({
          accounts:
            nextStatus === 'cancelled'
              ? prev.accounts.map((a) =>
                  a.id === txn.accountId
                    ? { ...a, balance: round2(a.balance + refundTotal) }
                    : a
                )
              : prev.accounts,
          transactions: prev.transactions.map((t) =>
            t.id === txn.id ? { ...t, status: nextStatus, note: nextNote } : t
          ),
        }));
        return;
      }

      if (!isVerifiedAdmin) {
        throw new Error('Verified Admin authentication required.');
      }

      const txnPath = `users/${item.ownerId}/web_transactions/${txn.id}`;
      const batch = writeBatch(db);
      batch.update(doc(db, 'users', item.ownerId, 'web_transactions', txn.id), {
        status: nextStatus,
        note: nextNote,
      });

      if (nextStatus === 'cancelled') {
        const accRef = doc(db, 'users', item.ownerId, 'web_accounts', txn.accountId);
        const accSnap = await getDoc(accRef);
        if (accSnap.exists()) {
          const currentBalance = (accSnap.data() as { balance: number }).balance ?? 0;
          const refundedBalance = round2(currentBalance + refundTotal);
          if (refundedBalance > 10000000) {
            throw new Error('Refund exceeds maximum account balance limit.');
          }
          batch.update(accRef, {
            balance: refundedBalance,
            updatedAt: serverTimestamp(),
          });
        }
      }

      try {
        await batch.commit();
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, txnPath);
      }
    },
    [isVerifiedAdmin]
  );

  const signOutAccount = useCallback(async () => {
    setAuthBusy(true);
    try {
      await signOutUser();
    } finally {
      setAuthBusy(false);
    }
  }, []);

  return {
    accounts,
    transactions,
    customerProfile,
    isSignedUpWithGcb,
    serviceControls,
    loading: cloudLoading,
    isCloudSynced,
    isVerifiedAdmin,
    userEmail: user?.email ?? null,
    userDisplayName: user?.displayName ?? null,
    authBusy,
    signUpWithGcb,
    createAccount,
    executeTransaction,
    lookupGcbAccount,
    executeGcbTransfer,
    adminFetchManagedAccounts,
    adminAdjustAccountBalance,
    adminUpdateVerification,
    adminUpdateServiceControls,
    adminFetchMomoWithdrawals,
    adminUpdateMomoTransactionStatus,
    deleteAccount,
    resetAccounts,
    signInToSync,
    signOutAccount,
  };
}
