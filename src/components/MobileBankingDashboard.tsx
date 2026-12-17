import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowDownLeft,
  ArrowLeft,
  ArrowLeftRight,
  ArrowUpRight,
  BadgeCheck,
  BadgePercent,
  Bell,
  Briefcase,
  Building2,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  CreditCard,
  Download,
  Eye,
  EyeOff,
  FileText,
  Globe,
  Headphones,
  HelpCircle,
  Home,
  KeyRound,
  Landmark,
  LayoutGrid,
  Lock,
  LogOut,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Plane,
  Plus,
  QrCode,
  Receipt,
  Scale,
  Search,
  Share2,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Unlock,
  User,
  UserCheck,
  Wallet,
  Wifi,
  X,
  Zap,
} from 'lucide-react';
import { BRANCH_DIRECTORY, FX_RATES } from '../data/gcbData';
import {
  CreateAccountInput,
  CURRENCY_SYMBOL,
  ExecuteTransactionInput,
  GcbAccountLookupResult,
  GcbCustomerProfile,
  GcbTransferInput,
  maskGhanaCardNumber,
  SandboxAccount,
  SandboxAccountType,
  SandboxChannel,
  SandboxCurrency,
  SandboxTransaction,
  ServiceControlState,
  SignUpWithGcbInput,
  VerificationStatus,
} from '../hooks/useBankingSandbox';
import { GcbLogo, QrCodeGraphic } from './BrandAssets';
import { GcbSignUpFlow } from './GcbSignUpFlow';
import { TransferRail, TransferSystem } from './TransferSystem';
import { TransactionDetailModal } from './TransactionDetailModal';

export type DashboardTab = 'home' | 'payments' | 'cards' | 'help' | 'more';

type WorkbenchAction =
  | { type: 'none' }
  | { type: 'accounts' }
  | { type: 'open-account' }
  | { type: 'share-details' }
  | { type: 'last-10' }
  | { type: 'notifications' }
  | { type: 'qr' }
  | {
      type: 'gcb-transfer';
      initialRail?: TransferRail;
      initialMomoMode?: 'self' | 'other';
      prefillRecipient?: {
        name?: string;
        accountNumber?: string;
        bankName?: string;
        routingCode?: string;
      } | null;
      presetKey?: number;
    }
  | { type: 'momo-hub' }
  | {
      type: 'tx';
      title: string;
      subtitle: string;
      direction: 'send' | 'receive';
      channel: SandboxChannel;
      defaultCounterparty: string;
      counterpartyLabel: string;
      counterpartyPlaceholder: string;
      defaultNote: string;
    }
  | { type: 'card'; cardKind: 'debit' | 'prepaid' | 'virtual' }
  | { type: 'help'; helpId: 'contact' | 'forex' | 'faqs' | 'locate' }
  | {
      type: 'more';
      moreId:
        | 'investments'
        | 'legal'
        | 'lifestyle'
        | 'loans'
        | 'service-requests'
        | 'history';
    };

interface SavedMomoBeneficiary {
  id: string;
  name: string;
  phone: string;
  provider: string;
}

interface MobileBankingDashboardProps {
  customerName: string;
  customerPhone?: string;
  lastLoginLabel: string;
  isCloudSynced: boolean;
  isVerifiedAdmin?: boolean;
  userEmail: string | null;
  accounts: SandboxAccount[];
  transactions: SandboxTransaction[];
  customerProfile: GcbCustomerProfile | null;
  serviceControls: ServiceControlState;
  isSignedUpWithGcb: boolean;
  onSignUpWithGcb: (
    input: SignUpWithGcbInput
  ) => Promise<{ profile: GcbCustomerProfile; startupAccount: SandboxAccount }>;
  onSignUpCompleted?: (result: {
    profile: GcbCustomerProfile;
    startupAccount: SandboxAccount;
  }) => void;
  onCreateAccount: (input: CreateAccountInput) => Promise<SandboxAccount>;
  onExecuteTransaction: (
    input: ExecuteTransactionInput
  ) => Promise<SandboxTransaction>;
  onLookupGcbAccount: (
    accountNumber: string
  ) => Promise<GcbAccountLookupResult | null>;
  onExecuteGcbTransfer: (input: GcbTransferInput) => Promise<SandboxTransaction>;
  onOpenAdminAccounts?: () => void;
  onLogout: () => Promise<void> | void;
  onExitToWebsite: () => void;
}

const ACCOUNT_TYPES: SandboxAccountType[] = [
  'Standard Savings',
  'Flexsave',
  'Current Account',
  'Link2Home Diaspora',
];

const CURRENCIES: SandboxCurrency[] = ['GHS', 'USD', 'GBP', 'EUR'];

const SEND_CHANNELS: SandboxChannel[] = [
  'GCB Instant',
  'G-Money',
  'PAPSS Cross-Border',
  'SWIFT Wire',
];

const RECEIVE_CHANNELS: SandboxChannel[] = [
  'Account Deposit',
  'G-Money',
  'WorldRemit / Remitly',
  'PAPSS Cross-Border',
  'SWIFT Wire',
];

const DEFAULT_MOMO_BENEFICIARIES: SavedMomoBeneficiary[] = [];

const DASHBOARD_FAQS = [
  {
    q: 'Do free online accounts require an opening deposit?',
    a: 'No. Every online account created here starts with a 0.00 balance. You can receive deposits or inward transfers at any time using Receive / Deposit.',
  },
  {
    q: 'How do GCB-to-GCB Transfers work?',
    a: 'Select Transfers, choose your From Account, enter the 13-digit GCB or WEB account number under Beneficiary Details, verify the recipient name, and submit.',
  },
  {
    q: 'How does Account Verification work?',
    a: 'New online accounts start as Pending Verification. An authorized GCB administrator can verify or review accounts from the Admin Console.',
  },
  {
    q: 'How do Cardless ATM Withdrawals work?',
    a: 'Generate a secure one-time withdrawal token under Payments -> Cardless Withdrawal and redeem cash at any cardless-enabled GCB ATM.',
  },
];

function formatMoney(currency: SandboxCurrency, amount: number): string {
  const symbol = currency === 'GHS' ? 'GHS' : CURRENCY_SYMBOL[currency];
  return `${symbol} ${amount.toLocaleString('en-GH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'GC';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

function verificationBadgeProps(status: VerificationStatus) {
  if (status === 'verified') {
    return {
      label: 'Verified Account',
      textClass: 'text-emerald-700',
      Icon: BadgeCheck,
    };
  }
  if (status === 'rejected') {
    return {
      label: 'Verification Restricted',
      textClass: 'text-red-700',
      Icon: ShieldAlert,
    };
  }
  return {
    label: 'Pending Verification',
    textClass: 'text-amber-700',
    Icon: Clock,
  };
}

function GcbHeaderWatermark() {
  return (
    <svg
      width="74"
      height="66"
      viewBox="0 0 64 56"
      fill="none"
      aria-hidden="true"
      className="pointer-events-none select-none opacity-15"
    >
      <path
        d="M35.5 7C31 9 28 13.5 26.5 19C22 14 17.5 7.5 17.7 2C13.8 5.5 12 12 14 18.8C10 15.2 7.2 11 6 6.2C4 11.6 5.2 19 10.2 24.5C7 23.3 4 21.3 1.8 18.6C2.2 25.6 7 32 14.8 34.4C11.8 36.2 8.8 38.3 6.8 41C12.4 40.3 18.6 37.9 23.5 34C27.4 30.8 30.8 26.5 34.2 21.6C37.4 16.9 42 13.4 48.7 12C51.4 11.5 54.4 12 56.4 13.4C54.7 9.4 51 6.7 46.3 6.2C43.1 5.8 39 5.4 35.5 7Z"
        fill="#FFFFFF"
      />
      <text
        x="18"
        y="50"
        fill="#FFFFFF"
        fontSize="13"
        fontWeight="700"
        fontFamily="sans-serif"
        letterSpacing="1"
      >
        GCB
      </text>
    </svg>
  );
}

function HelpSupportAvatar() {
  return (
    <svg
      width="104"
      height="112"
      viewBox="0 0 110 120"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <path
        d="M20 118C22 93 34 81 55 81C76 81 88 93 90 118H20Z"
        fill="#8A5D3B"
      />
      <path
        d="M31 85C37 81 45 79 55 79C65 79 73 81 79 85L82 118H28L31 85Z"
        fill="#F4C430"
      />
      <path
        d="M27 98C36 96 48 97 58 102L79 102C84 102 87 107 84 113L76 118H26C22 113 22 101 27 98Z"
        fill="#9B6B46"
      />
      <path
        d="M31 106C44 104 60 105 74 108"
        stroke="#7A5032"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <rect x="47" y="65" width="16" height="19" rx="7" fill="#8A5D3B" />
      <circle cx="36" cy="57" r="3" fill="#F5B316" />
      <circle cx="74" cy="57" r="3" fill="#F5B316" />
      <path
        d="M38 42C38 30 46 25 55 25C64 25 72 30 72 42V53C72 64 64 71 55 71C46 71 38 64 38 53V42Z"
        fill="#9B6B46"
      />
      <path
        d="M38 44C39 36 45 31 55 31C65 31 71 36 72 44C69 39 63 36 55 36C47 36 41 39 38 44Z"
        fill="#241D1B"
      />
      <path
        d="M34 39C33 23 43 13 56 13C69 13 77 23 76 39C70 33 62 30 55 30C47 30 40 33 34 39Z"
        fill="#F5B316"
      />
      <path
        d="M42 18C44 10 51 7 58 9C64 11 66 16 64 22C58 20 49 20 42 18Z"
        fill="#E09F09"
      />
      <path
        d="M37 28C47 23 63 23 73 29"
        stroke="#222222"
        strokeWidth="1.6"
        strokeLinecap="round"
        opacity="0.55"
      />
      <path
        d="M40 22C50 18 62 19 71 23"
        stroke="#222222"
        strokeWidth="1.4"
        strokeLinecap="round"
        opacity="0.45"
      />
      <path
        d="M44 45C46 43.5 49 43.5 51 45"
        stroke="#241D1B"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <path
        d="M59 45C61 43.5 64 43.5 66 45"
        stroke="#241D1B"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <circle cx="47.5" cy="49" r="1.8" fill="#241D1B" />
      <circle cx="62.5" cy="49" r="1.8" fill="#241D1B" />
      <path
        d="M55 49V55C55 56 54 56.5 53 56.5"
        stroke="#6B4429"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <path
        d="M48 60C50.5 63.5 59.5 63.5 62 60H48Z"
        fill="#FFFFFF"
      />
      <path
        d="M47.5 60C50.5 64 59.5 64 62.5 60"
        stroke="#3A2116"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function MobileBankingDashboard({
  customerName,
  customerPhone,
  lastLoginLabel,
  isCloudSynced,
  isVerifiedAdmin = false,
  userEmail,
  accounts,
  transactions,
  customerProfile,
  serviceControls,
  isSignedUpWithGcb,
  onSignUpWithGcb,
  onSignUpCompleted,
  onCreateAccount,
  onExecuteTransaction,
  onLookupGcbAccount,
  onExecuteGcbTransfer,
  onOpenAdminAccounts,
  onLogout,
  onExitToWebsite,
}: MobileBankingDashboardProps) {
  const [activeTab, setActiveTab] = useState<DashboardTab>('home');
  const [selectedAccountId, setSelectedAccountId] = useState<string>(
    accounts[0]?.id ?? ''
  );
  const [balanceHidden, setBalanceHidden] = useState(true);
  const [homeFeedTab, setHomeFeedTab] = useState<'recent' | 'flash'>('recent');
  const [activityExpanded, setActivityExpanded] = useState(true);
  const [workbench, setWorkbench] = useState<WorkbenchAction>({ type: 'none' });
  const [mobileSubpageOpen, setMobileSubpageOpen] = useState(false);
  const [dismissedBannerKey, setDismissedBannerKey] = useState<string | null>(null);

  // New Free Account Form State (always 0.00 opening balance)
  const [newAccType, setNewAccType] =
    useState<SandboxAccountType>('Standard Savings');
  const [newAccCurrency, setNewAccCurrency] = useState<SandboxCurrency>('GHS');
  const [newAccLabel, setNewAccLabel] = useState('Instant Account');
  const [creatingAcc, setCreatingAcc] = useState(false);
  const [accFeedback, setAccFeedback] = useState<string | null>(null);
  const [accError, setAccError] = useState<string | null>(null);

  // Shared Transaction / From Account Selector State
  const [txAccountId, setTxAccountId] = useState<string>(accounts[0]?.id ?? '');
  const [accountDropdownOpen, setAccountDropdownOpen] = useState(false);
  const [txDirection, setTxDirection] = useState<'send' | 'receive'>('send');
  const [txChannel, setTxChannel] = useState<SandboxChannel>('GCB Instant');
  const [txCounterparty, setTxCounterparty] = useState('');
  const [txAmount, setTxAmount] = useState('1.00');
  const [txNote, setTxNote] = useState('');
  const [submittingTx, setSubmittingTx] = useState(false);
  const [txError, setTxError] = useState<string | null>(null);
  const [txReceipt, setTxReceipt] = useState<SandboxTransaction | null>(null);

  // Transfer System & Transaction Detail State
  const [detailTxn, setDetailTxn] = useState<SandboxTransaction | null>(null);
  const [transferPresetCounter, setTransferPresetCounter] = useState(0);
  const [momoSearch, setMomoSearch] = useState('');

  // Detailed Card Management State (matching photo_2)
  const [cardSubTab, setCardSubTab] = useState<'manage' | 'activities'>('manage');
  const [cardActiveTool, setCardActiveTool] = useState<
    'none' | 'limit' | 'pin' | 'travel'
  >('none');
  const [cardFrozen, setCardFrozen] = useState<Record<string, boolean>>({
    debit: false,
    prepaid: false,
    virtual: false,
  });
  const [cardDailyLimit, setCardDailyLimit] = useState<Record<string, number>>({
    debit: 5000,
    prepaid: 3000,
    virtual: 2500,
  });
  const [cardDetailsRevealed, setCardDetailsRevealed] = useState<
    Record<string, boolean>
  >({});
  const [cardPinNew, setCardPinNew] = useState('');
  const [cardPinConfirm, setCardPinConfirm] = useState('');
  const [cardPinError, setCardPinError] = useState<string | null>(null);
  const [cardActionMsg, setCardActionMsg] = useState<string | null>(null);
  const [travelDest, setTravelDest] = useState('United Kingdom');

  // Help & More Interactive States
  const [faqOpenIdx, setFaqOpenIdx] = useState<number | null>(0);
  const [branchRegionFilter, setBranchRegionFilter] = useState<string>('All');
  const [fxAmount, setFxAmount] = useState('100');
  const [fxCode, setFxCode] = useState('USD');
  const [tdAmount, setTdAmount] = useState('1000');
  const [tdTenor, setTdTenor] = useState<91 | 182 | 364>(182);
  const [loanAmount, setLoanAmount] = useState('5000');
  const [loanMonths, setLoanMonths] = useState(12);
  const [serviceReqType, setServiceReqType] = useState(
    'Chequebook Request (25 Leaves)'
  );
  const [serviceReqNote, setServiceReqNote] = useState('');
  const [serviceReqFeedback, setServiceReqFeedback] = useState<string | null>(null);
  const [submittedServiceRequests, setSubmittedServiceRequests] = useState<
    Array<{ id: string; type: string; account: string; date: string; status: string }>
  >(() => {
    try {
      const raw = localStorage.getItem('gcb_service_requests_v1');
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });
  const [historySearch, setHistorySearch] = useState('');
  const [historyDirectionFilter, setHistoryDirectionFilter] = useState<
    'all' | 'send' | 'receive'
  >('all');
  const [copyToast, setCopyToast] = useState<string | null>(null);
  const [accountCopied, setAccountCopied] = useState(false);
  const [logoFailed, setLogoFailed] = useState(false);

  const safeCustomerName = customerName.trim() || 'GCB Customer';

  useEffect(() => {
    if (!mobileSubpageOpen || detailTxn) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileSubpageOpen(false);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [mobileSubpageOpen, detailTxn]);

  const savedBeneficiaries = useMemo<SavedMomoBeneficiary[]>(() => {
    try {
      const rawV2 = localStorage.getItem('gcb_saved_beneficiaries_v2');
      if (rawV2) {
        const parsed = JSON.parse(rawV2) as Array<{
          id: string;
          rail: string;
          name: string;
          accountNumber: string;
          bankName: string;
        }>;
        if (Array.isArray(parsed)) {
          const momoList = parsed
            .filter((b) => b.rail === 'momo')
            .map((b) => ({
              id: b.id,
              name: b.name,
              phone: b.accountNumber,
              provider: b.bankName,
            }));
          if (momoList.length > 0) return momoList;
        }
      }
      return DEFAULT_MOMO_BENEFICIARIES;
    } catch {
      return DEFAULT_MOMO_BENEFICIARIES;
    }
  }, [workbench, transactions.length]);

  useEffect(() => {
    if (!accounts.length) {
      setSelectedAccountId('');
      setTxAccountId('');
      return;
    }
    if (!accounts.some((a) => a.id === selectedAccountId)) {
      setSelectedAccountId(accounts[0].id);
    }
    if (!accounts.some((a) => a.id === txAccountId)) {
      setTxAccountId(accounts[0].id);
    }
  }, [accounts, selectedAccountId, txAccountId]);

  const activeAccount = useMemo(() => {
    if (!accounts.length) return null;
    return accounts.find((a) => a.id === selectedAccountId) ?? accounts[0];
  }, [accounts, selectedAccountId]);

  const activeTxAccount = useMemo(() => {
    if (!accounts.length) return null;
    return (
      accounts.find((a) => a.id === txAccountId) ?? activeAccount ?? accounts[0]
    );
  }, [accounts, txAccountId, activeAccount]);

  const accountTransactions = useMemo(() => {
    if (!activeAccount) return transactions;
    return transactions.filter((t) => t.accountId === activeAccount.id);
  }, [transactions, activeAccount]);

  const filteredHistory = useMemo(() => {
    const q = historySearch.trim().toLowerCase();
    return transactions.filter((t) => {
      if (historyDirectionFilter !== 'all' && t.direction !== historyDirectionFilter) {
        return false;
      }
      if (!q) return true;
      return (
        t.counterparty.toLowerCase().includes(q) ||
        t.channel.toLowerCase().includes(q) ||
        (t.transferType || '').toLowerCase().includes(q) ||
        (t.recipientBank || '').toLowerCase().includes(q) ||
        (t.recipientAccount || '').toLowerCase().includes(q) ||
        t.reference.toLowerCase().includes(q) ||
        t.note.toLowerCase().includes(q)
      );
    });
  }, [transactions, historySearch, historyDirectionFilter]);

  const filteredBeneficiaries = useMemo(() => {
    const q = momoSearch.trim().toLowerCase();
    if (!q) return savedBeneficiaries;
    return savedBeneficiaries.filter(
      (b) =>
        b.name.toLowerCase().includes(q) ||
        b.phone.includes(q) ||
        b.provider.toLowerCase().includes(q)
    );
  }, [savedBeneficiaries, momoSearch]);

  const branchRegions = useMemo(
    () => ['All', ...Array.from(new Set(BRANCH_DIRECTORY.map((b) => b.region)))],
    []
  );

  const openAction = (action: WorkbenchAction) => {
    setAccountDropdownOpen(false);
    setTxError(null);
    setTxReceipt(null);
    setAccError(null);
    setAccFeedback(null);
    setCardActionMsg(null);
    setCardActiveTool('none');

    if (action.type === 'tx') {
      setTxDirection(action.direction);
      setTxChannel(action.channel);
      setTxCounterparty(action.defaultCounterparty);
      setTxNote(action.defaultNote);
      setTxAmount(action.direction === 'receive' ? '100.00' : '1.00');
      setWorkbench(action);
    } else if (action.type === 'gcb-transfer') {
      const nextKey = transferPresetCounter + 1;
      setTransferPresetCounter(nextKey);
      setWorkbench({ ...action, presetKey: nextKey });
    } else {
      setWorkbench(action);
    }
    setMobileSubpageOpen(true);
  };

  const handleOpenTxPreset = (preset: {
    title: string;
    subtitle: string;
    direction?: 'send' | 'receive';
    channel: SandboxChannel;
    defaultCounterparty: string;
    counterpartyLabel: string;
    counterpartyPlaceholder: string;
    defaultNote: string;
  }) => {
    openAction({
      type: 'tx',
      title: preset.title,
      subtitle: preset.subtitle,
      direction: preset.direction ?? 'send',
      channel: preset.channel,
      defaultCounterparty: preset.defaultCounterparty,
      counterpartyLabel: preset.counterpartyLabel,
      counterpartyPlaceholder: preset.counterpartyPlaceholder,
      defaultNote: preset.defaultNote,
    });
  };

  const handleCycleAccount = (dir: -1 | 1) => {
    if (accounts.length <= 1 || !activeAccount) return;
    const idx = accounts.findIndex((a) => a.id === activeAccount.id);
    const nextIdx = (idx + dir + accounts.length) % accounts.length;
    setSelectedAccountId(accounts[nextIdx].id);
  };

  const handleCopyAccountDetails = async () => {
    if (!activeAccount) return;
    const text = `GCB Bank PLC · ${activeAccount.accountType} · ${activeAccount.accountNumber} (${activeAccount.currency})`;
    try {
      await navigator.clipboard.writeText(text);
      setCopyToast('Account details copied.');
      setTimeout(() => setCopyToast(null), 2500);
    } catch {
      setCopyToast(text);
      setTimeout(() => setCopyToast(null), 3500);
    }
  };

  const handleQuickCopyAccountNumber = async () => {
    if (!activeAccount) return;
    try {
      await navigator.clipboard.writeText(activeAccount.accountNumber);
      setAccountCopied(true);
      setTimeout(() => setAccountCopied(false), 2000);
    } catch {
      // Clipboard blocked in restricted context
    }
  };

  const handleExportStatementCsv = (
    rows: SandboxTransaction[],
    suffix = 'statement'
  ) => {
    if (rows.length === 0) return;
    const esc = (v: string | number | undefined) => {
      const s = String(v ?? '');
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const header = [
      'Date',
      'Reference',
      'Direction',
      'Type',
      'Counterparty',
      'Bank / Network',
      'Destination Account',
      'Currency',
      'Amount',
      'Fee',
      'Status',
      'Balance After',
      'Narration',
    ];
    const lines = [
      header.join(','),
      ...rows.map((t) =>
        [
          new Date(t.createdAtMs).toISOString(),
          t.reference,
          t.direction,
          t.transferType || t.channel,
          t.counterparty,
          t.recipientBank || t.channel,
          t.recipientAccount || '',
          t.currency,
          t.amount.toFixed(2),
          (t.fee ?? 0).toFixed(2),
          t.status ?? 'completed',
          typeof t.balanceAfter === 'number' ? t.balanceAfter.toFixed(2) : '',
          t.note || '',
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
    const accPart = activeAccount ? `-${activeAccount.accountNumber.slice(-4)}` : '';
    link.download = `gcb-${suffix}${accPart}-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleCreateFreeAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setAccError(null);
    setAccFeedback(null);
    setCreatingAcc(true);
    try {
      const created = await onCreateAccount({
        accountLabel: newAccLabel,
        accountType: newAccType,
        currency: newAccCurrency,
        openingBalance: 0,
        ownerName: customerName,
      });
      setSelectedAccountId(created.id);
      setTxAccountId(created.id);
      setAccFeedback(
        `${created.accountLabel} (${created.accountNumber}) opened with ${formatMoney(created.currency, 0)} opening balance (Pending Verification).`
      );
      setNewAccLabel('Instant Account');
    } catch (err) {
      setAccError(
        err instanceof Error ? err.message : 'Unable to open account.'
      );
    } finally {
      setCreatingAcc(false);
    }
  };

  const handleSubmitTx = async (e: React.FormEvent) => {
    e.preventDefault();
    setTxError(null);
    setTxReceipt(null);
    if (!activeTxAccount) {
      setTxError('Open a free online account first.');
      return;
    }
    const parsedAmount = Number(txAmount);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setTxError('Enter a valid amount greater than 0.');
      return;
    }

    const billTitle = workbench.type === 'tx' ? workbench.title : txChannel;
    const titleLower = billTitle.toLowerCase();
    const counterpartyLower = txCounterparty.toLowerCase();
    let finalNote = txNote.trim();

    if (txDirection === 'send') {
      if (titleLower.includes('cardless')) {
        const otp = `${Math.floor(100 + Math.random() * 900)}-${Math.floor(100 + Math.random() * 900)}`;
        finalNote = `${finalNote ? `${finalNote} · ` : ''}ATM Cash-Out Token: ${otp} (Valid 24h)`;
      } else if (
        titleLower.includes('ecg') ||
        counterpartyLower.includes('ecg')
      ) {
        const seg = () => String(Math.floor(1000 + Math.random() * 9000));
        const meterToken = `${seg()}-${seg()}-${seg()}-${seg()}-${seg()}`;
        finalNote = `${finalNote ? `${finalNote} · ` : ''}ECG Token: ${meterToken}`;
      }
    }

    setSubmittingTx(true);
    try {
      const receipt = await onExecuteTransaction({
        accountId: activeTxAccount.id,
        direction: txDirection,
        channel: txChannel,
        counterparty: txCounterparty,
        amount: parsedAmount,
        note: finalNote,
        transferType: billTitle,
        recipientBank: txChannel,
        fee: 0,
      });
      setTxReceipt(receipt);
      setSelectedAccountId(activeTxAccount.id);
    } catch (err) {
      setTxError(
        err instanceof Error ? err.message : 'Transaction could not complete.'
      );
    } finally {
      setSubmittingTx(false);
    }
  };

  // Reusable Elevated "From Account" Selector Card matching photo_4 & photo_5
  const renderFromAccountCard = () => {
    if (!activeTxAccount) {
      return (
        <div className="p-4 rounded-2xl bg-neutral-50 border border-neutral-200 space-y-2.5 text-xs text-neutral-700">
          <p>
            {isSignedUpWithGcb
              ? 'No active GCB account found. Open a free 0.00 account first.'
              : 'To create an account, first sign up with GCB (Name, Birthdate, Live Face & Ghana Card) to automatically open your Start-Up Account.'}
          </p>
          <button
            type="button"
            onClick={() => openAction({ type: 'open-account' })}
            className="min-h-[42px] w-full px-4 py-2 bg-[#F5B316] text-neutral-950 font-bold rounded-xl"
          >
            {isSignedUpWithGcb
              ? 'Open Free Account (0.00)'
              : 'Sign Up with GCB & Open Start-Up Account'}
          </button>
        </div>
      );
    }

    return (
      <div className="relative">
        <label className="block text-xs sm:text-sm font-bold text-neutral-950 mb-2">
          From Account
        </label>
        <button
          type="button"
          onClick={() => setAccountDropdownOpen((prev) => !prev)}
          className="w-full p-4 bg-white rounded-2xl border border-neutral-100 shadow-sm flex items-center justify-between gap-3 text-left hover:bg-neutral-50 transition-colors"
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <span className="w-9 h-9 rounded-lg bg-[#FEF3C7]/70 text-[#D97706] flex items-center justify-center shrink-0">
              <Wallet className="w-5 h-5" />
            </span>
            <div className="min-w-0 leading-snug">
              <p className="font-mono text-sm sm:text-base font-bold text-neutral-950 truncate">
                {activeTxAccount.accountNumber}
              </p>
              <p className="text-xs text-neutral-700 truncate">
                {activeTxAccount.accountLabel || activeTxAccount.accountType}
              </p>
              <p className="text-xs text-neutral-500 font-mono tabular-nums">
                {formatMoney(activeTxAccount.currency, activeTxAccount.balance)}
              </p>
            </div>
          </div>
          <ChevronDown
            className={`w-5 h-5 text-neutral-600 shrink-0 transition-transform ${
              accountDropdownOpen ? 'rotate-180' : ''
            }`}
          />
        </button>

        {accountDropdownOpen && accounts.length > 0 && (
          <div className="mt-1.5 bg-white border border-neutral-200 rounded-2xl shadow-lg divide-y divide-neutral-100 overflow-hidden">
            {accounts.map((acc) => (
              <button
                key={acc.id}
                type="button"
                onClick={() => {
                  setTxAccountId(acc.id);
                  setSelectedAccountId(acc.id);
                  setAccountDropdownOpen(false);
                }}
                className={`w-full px-4 py-3 text-left flex items-center justify-between gap-2 text-xs hover:bg-neutral-50 ${
                  acc.id === activeTxAccount.id ? 'bg-[#FEF3C7]/40' : ''
                }`}
              >
                <div className="min-w-0">
                  <p className="font-mono font-bold text-neutral-950">
                    {acc.accountNumber}
                  </p>
                  <p className="text-neutral-600 truncate">
                    {acc.accountLabel} · {acc.accountType}
                  </p>
                </div>
                <span className="font-mono font-bold text-neutral-900 tabular-nums shrink-0">
                  {formatMoney(acc.currency, acc.balance)}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
    );
  };

  const paymentsMenu = [
    {
      id: 'gcb-to-gcb',
      title: 'Transfer Money',
      subtitle: 'GCB, Own Account, Other Banks, MoMo & International',
      icon: ArrowLeftRight,
      bg: 'bg-[#FEF3C7]',
      fg: 'text-[#B45309]',
      onClick: () => openAction({ type: 'gcb-transfer', initialRail: 'gcb' }),
    },
    {
      id: 'momo',
      title: 'Mobile Money',
      subtitle: 'Self transfer or send to any MoMo wallet',
      icon: Wallet,
      bg: 'bg-[#DBEAFE]',
      fg: 'text-[#1D4ED8]',
      onClick: () => openAction({ type: 'momo-hub' }),
    },
    {
      id: 'airtime',
      title: 'Buy Airtime',
      subtitle: 'Make payments to top up airtime',
      icon: Smartphone,
      bg: 'bg-[#FEF3C7]',
      fg: 'text-[#B45309]',
      onClick: () =>
        handleOpenTxPreset({
          title: 'Buy Airtime',
          subtitle: 'Make payments to top up airtime',
          direction: 'send',
          channel: 'GCB Instant',
          defaultCounterparty: 'MTN Airtime Top-up',
          counterpartyLabel: 'Network & Mobile Number',
          counterpartyPlaceholder: 'e.g. MTN 024 000 0000',
          defaultNote: 'Airtime recharge',
        }),
    },
    {
      id: 'data',
      title: 'Buy Data Bundle',
      subtitle: 'Make payments for internet access',
      icon: Wifi,
      bg: 'bg-[#DBEAFE]',
      fg: 'text-[#1D4ED8]',
      onClick: () =>
        handleOpenTxPreset({
          title: 'Buy Data Bundle',
          subtitle: 'Make payments for internet access',
          direction: 'send',
          channel: 'GCB Instant',
          defaultCounterparty: 'Telecel Data Bundle',
          counterpartyLabel: 'Network & Bundle Recipient',
          counterpartyPlaceholder: 'e.g. Telecel 5GB Bundle',
          defaultNote: 'Internet data bundle',
        }),
    },
    {
      id: 'card-pay',
      title: 'Card Payments',
      subtitle: 'Top up or make card payments',
      icon: CreditCard,
      bg: 'bg-[#E2E8F0]',
      fg: 'text-[#334155]',
      onClick: () =>
        handleOpenTxPreset({
          title: 'Card Payments',
          subtitle: 'Top up or make card payments',
          direction: 'send',
          channel: 'GCB Instant',
          defaultCounterparty: 'GCB Debit Card 4576********2979',
          counterpartyLabel: 'Card / Wallet Label',
          counterpartyPlaceholder: 'e.g. GCB Prepaid •••• 7390',
          defaultNote: 'Card funding payment',
        }),
    },
    {
      id: 'cardless',
      title: 'Cardless Withdrawal',
      subtitle: 'Withdraw cash without a card at the ATM',
      icon: Landmark,
      bg: 'bg-[#FFEDD5]',
      fg: 'text-[#C2410C]',
      onClick: () =>
        handleOpenTxPreset({
          title: 'Cardless Withdrawal',
          subtitle: 'Withdraw cash without a card at the ATM',
          direction: 'send',
          channel: 'GCB Instant',
          defaultCounterparty: 'GCB ATM Cardless Token',
          counterpartyLabel: 'Beneficiary Name / Phone',
          counterpartyPlaceholder: 'e.g. Self ATM Token',
          defaultNote: 'ATM cardless cash-out token',
        }),
    },
    {
      id: 'ecg',
      title: 'ECG Prepaid',
      subtitle: 'Pay or purchase prepaid credit',
      icon: Zap,
      bg: 'bg-[#FEF9C3]',
      fg: 'text-[#A16207]',
      onClick: () =>
        handleOpenTxPreset({
          title: 'ECG Prepaid',
          subtitle: 'Pay or purchase prepaid credit',
          direction: 'send',
          channel: 'GCB Instant',
          defaultCounterparty: 'ECG Meter P20194821',
          counterpartyLabel: 'ECG Meter Reference',
          counterpartyPlaceholder: 'e.g. ECG Meter P20194821',
          defaultNote: 'ECG prepaid power token',
        }),
    },
    {
      id: 'ghana-gov',
      title: 'Ghana.gov Payments',
      subtitle: 'Make payments to governmental institutions',
      icon: Building2,
      bg: 'bg-[#E0F2FE]',
      fg: 'text-[#0369A1]',
      onClick: () =>
        handleOpenTxPreset({
          title: 'Ghana.gov Payments',
          subtitle: 'Make payments to governmental institutions',
          direction: 'send',
          channel: 'GCB Instant',
          defaultCounterparty: 'Ghana.gov GRA Statutory Fee',
          counterpartyLabel: 'Agency / Invoice Code',
          counterpartyPlaceholder: 'e.g. GRA / DVLA / Passport Fee',
          defaultNote: 'Ghana.gov payment',
        }),
    },
    {
      id: 'papss',
      title: 'PAPSS & SWIFT Payments',
      subtitle: 'Instant cross-border & international wires',
      icon: Globe,
      bg: 'bg-[#EDE9FE]',
      fg: 'text-[#6D28D9]',
      onClick: () =>
        openAction({ type: 'gcb-transfer', initialRail: 'international' }),
    },
    {
      id: 'bills',
      title: 'Pay Bills',
      subtitle: 'Make payments for bills and fees',
      icon: Receipt,
      bg: 'bg-[#FEF3C7]',
      fg: 'text-[#B45309]',
      onClick: () =>
        handleOpenTxPreset({
          title: 'Pay Bills',
          subtitle: 'Make payments for bills and fees',
          direction: 'send',
          channel: 'GCB Instant',
          defaultCounterparty: 'Ghana Water Company',
          counterpartyLabel: 'Biller Name',
          counterpartyPlaceholder: 'e.g. Ghana Water / DSTV / School Fees',
          defaultNote: 'Utility bill payment',
        }),
    },
  ];

  const cardsMenu = [
    {
      id: 'debit' as const,
      title: 'GCB Debit Cards',
      subtitle: 'Cards directly linked to your account',
      icon: CreditCard,
      bg: 'bg-[#FEF3C7]',
      fg: 'text-[#B45309]',
      maskedPan: '4576********2979',
      fullPan: '4576 8410 3392 2979',
      cvv: '418',
      expiry: '08/2028',
      refCode: 'RRWDHGTK',
      network: 'VISA',
    },
    {
      id: 'prepaid' as const,
      title: 'GCB Prepaid Cards',
      subtitle: 'Funded cards not directly linked to your account',
      icon: Wallet,
      bg: 'bg-[#E0F2FE]',
      fg: 'text-[#0369A1]',
      maskedPan: '5399********7390',
      fullPan: '5399 6120 4815 7390',
      cvv: '792',
      expiry: '11/2028',
      refCode: 'GCBPR814',
      network: 'Mastercard',
    },
    {
      id: 'virtual' as const,
      title: 'GCB Virtual Cards',
      subtitle: 'Cards created and funded for online use',
      icon: Globe,
      bg: 'bg-[#E2E8F0]',
      fg: 'text-[#334155]',
      maskedPan: '4111********9104',
      fullPan: '4111 7204 8851 9104',
      cvv: '605',
      expiry: '04/2029',
      refCode: 'GCBVT209',
      network: 'VISA',
    },
  ];

  const moreMenu = [
    {
      id: 'investments' as const,
      title: 'Investments and Deposits',
      subtitle: 'Investments and deposit opportunities for you',
      icon: BadgePercent,
      bg: 'bg-[#FFEDD5]',
      fg: 'text-[#C2410C]',
    },
    {
      id: 'legal' as const,
      title: 'Legal',
      subtitle: 'View Privacy Policy and Terms of use',
      icon: Scale,
      bg: 'bg-[#E0F2FE]',
      fg: 'text-[#0369A1]',
    },
    {
      id: 'lifestyle' as const,
      title: 'Lifestyle',
      subtitle: 'Convenient access to your daily activities',
      icon: Sparkles,
      bg: 'bg-[#FEF9C3]',
      fg: 'text-[#A16207]',
    },
    {
      id: 'loans' as const,
      title: 'Loans and Advances',
      subtitle: 'View your loans with the bank',
      icon: Briefcase,
      bg: 'bg-[#E2E8F0]',
      fg: 'text-[#334155]',
    },
    {
      id: 'service-requests' as const,
      title: 'Service Requests',
      subtitle: 'Cheques, Standing Orders, etc.',
      icon: FileText,
      bg: 'bg-[#E5E7EB]',
      fg: 'text-[#374151]',
    },
    {
      id: 'history' as const,
      title: 'Transaction History',
      subtitle: 'View and search transaction history',
      icon: Receipt,
      bg: 'bg-[#FEF3C7]',
      fg: 'text-[#B45309]',
    },
  ];

  const renderSubpageHeader = (title: string, onBack: () => void) => (
    <div className="bg-gradient-to-b from-[#43525E] to-[#3B4954] text-white px-4 pt-5 pb-9 relative overflow-hidden">
      <div className="absolute right-3 top-2">
        <GcbHeaderWatermark />
      </div>
      <div className="relative z-10 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBack}
          className="w-11 h-11 rounded-full hover:bg-white/10 flex items-center justify-center text-white transition-colors"
          aria-label="Go back"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h2 className="font-display text-base sm:text-lg font-medium text-center truncate px-2">
          {title}
        </h2>
        <span className="w-11 shrink-0" aria-hidden="true" />
      </div>
    </div>
  );

  const logoSrc = `${import.meta.env.BASE_URL}assets/aistudio/gcb-logo_33a00640.jpg`;

  const renderActiveSubpageContent = (isDesktopAside = false) => {
    const closeBack = () => {
      if (workbench.type === 'gcb-transfer' && workbench.initialMomoMode) {
        setWorkbench({ type: 'momo-hub' });
        return;
      }
      setMobileSubpageOpen(false);
      if (!isDesktopAside) {
        setWorkbench({ type: 'none' });
      }
    };

    const wrapSubpageShell = (title: string, body: React.ReactNode) => {
      if (!isDesktopAside) {
        return (
          <div className="bg-white min-h-full flex flex-col">
            {renderSubpageHeader(title, closeBack)}
            <div className="bg-white rounded-t-[24px] -mt-5 relative z-10 px-4 sm:px-5 pt-5 pb-8 flex-1">
              {body}
            </div>
          </div>
        );
      }
      return <div className="p-5">{body}</div>;
    };

    // 1. Unified Multi-Rail Transfer System (GCB-to-GCB, Own Account, MoMo, Other Banks, International, Receive)
    if (workbench.type === 'gcb-transfer') {
      const headerTitle =
        workbench.initialRail === 'momo'
          ? workbench.initialMomoMode === 'self'
            ? 'Mobile Money to Myself'
            : 'Mobile Money Transfer'
          : workbench.initialRail === 'international'
          ? 'Cross-Border & SWIFT Transfer'
          : workbench.initialRail === 'receive'
          ? 'Receive / Deposit Funds'
          : workbench.initialRail === 'local_bank'
          ? 'Other Ghana Banks (GIP / ACH)'
          : workbench.initialRail === 'own'
          ? 'Own Account Transfer'
          : 'Transfer Money';

      return (
        <div className="bg-white rounded-2xl lg:rounded-none overflow-hidden flex flex-col">
          {renderSubpageHeader(headerTitle, closeBack)}
          <div className="bg-white rounded-t-[24px] -mt-5 relative z-10 px-4 sm:px-5 pt-5 pb-6">
            <TransferSystem
              key={`dash-tx-${workbench.presetKey ?? 0}`}
              variant="mobile"
              accounts={accounts}
              selectedAccountId={activeTxAccount?.id ?? selectedAccountId}
              onSelectAccountId={(id) => {
                setTxAccountId(id);
                setSelectedAccountId(id);
              }}
              customerName={customerName}
              customerPhone={customerPhone ?? customerProfile?.phoneNumber}
              momoPaused={serviceControls.momoPaused}
              momoPauseReason={serviceControls.momoPauseReason}
              initialRail={workbench.initialRail ?? 'gcb'}
              initialMomoMode={workbench.initialMomoMode ?? 'other'}
              prefillRecipient={workbench.prefillRecipient}
              onLookupGcbAccount={onLookupGcbAccount}
              onExecuteGcbTransfer={onExecuteGcbTransfer}
              onExecuteTransaction={onExecuteTransaction}
              onNeedAccount={() => openAction({ type: 'open-account' })}
              onOpenReceiptModal={(txn) => setDetailTxn(txn)}
              onDone={closeBack}
            />
          </div>
        </div>
      );
    }

    // 2. Mobile Money Hub (photo_6)
    if (workbench.type === 'momo-hub') {
      return (
        <div className="bg-white rounded-2xl lg:rounded-none overflow-hidden flex flex-col">
          {renderSubpageHeader('Mobile Money', closeBack)}
          <div className="bg-white rounded-t-[24px] -mt-5 relative z-10 px-4 sm:px-5 pt-5 pb-6 space-y-5">
            <p className="text-sm text-neutral-900">
              How do you want to transfer?
            </p>

            {/* To myself */}
            <div className="space-y-2">
              <p className="text-sm font-bold text-neutral-950">To myself</p>
              <button
                type="button"
                onClick={() =>
                  openAction({
                    type: 'gcb-transfer',
                    initialRail: 'momo',
                    initialMomoMode: 'self',
                  })
                }
                className="w-full p-4 bg-white hover:bg-neutral-50 rounded-2xl border border-neutral-100 shadow-sm flex items-center justify-between gap-3 text-left transition-colors"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <span className="w-10 h-10 rounded-full bg-[#FEF3C7] text-[#B45309] flex items-center justify-center shrink-0">
                    <Wallet className="w-5 h-5" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-neutral-950">
                      Self Transfer
                    </p>
                    <p className="text-xs text-neutral-500">
                      To my mobile number
                    </p>
                  </div>
                </div>
                <ChevronRight className="w-5 h-5 text-neutral-600 shrink-0" />
              </button>
            </div>

            {/* To others */}
            <div className="space-y-2.5">
              <p className="text-sm font-bold text-neutral-950">To others</p>

              <button
                type="button"
                onClick={() =>
                  openAction({
                    type: 'gcb-transfer',
                    initialRail: 'momo',
                    initialMomoMode: 'other',
                  })
                }
                className="w-full p-4 bg-white hover:bg-neutral-50 rounded-2xl border border-neutral-100 shadow-sm flex items-center justify-between gap-3 text-left transition-colors"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <span className="w-10 h-10 rounded-full bg-[#E0F2FE] text-[#0369A1] flex items-center justify-center shrink-0">
                    <Smartphone className="w-5 h-5" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-neutral-950">
                      To another Mobile Money Wallet
                    </p>
                    <p className="text-xs text-neutral-500">
                      To another mobile money number
                    </p>
                  </div>
                </div>
                <ChevronRight className="w-5 h-5 text-neutral-600 shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => {
                  const firstSaved = savedBeneficiaries[0];
                  openAction({
                    type: 'gcb-transfer',
                    initialRail: 'momo',
                    initialMomoMode: 'other',
                    prefillRecipient: firstSaved
                      ? {
                          name: firstSaved.name,
                          accountNumber: firstSaved.phone,
                          bankName: firstSaved.provider,
                        }
                      : null,
                  });
                }}
                className="w-full p-4 bg-white hover:bg-neutral-50 rounded-2xl border border-neutral-100 shadow-sm flex items-center justify-between gap-3 text-left transition-colors"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <span className="w-10 h-10 rounded-full bg-[#E2E8F0] text-[#334155] flex items-center justify-center shrink-0">
                    <UserCheck className="w-5 h-5" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-neutral-950">
                      To a Saved Contact
                    </p>
                    <p className="text-xs text-neutral-500 truncate">
                      {savedBeneficiaries.length > 0
                        ? `Quick transfer to ${savedBeneficiaries[0].name}`
                        : 'Select from your saved mobile money beneficiaries'}
                    </p>
                  </div>
                </div>
                <ChevronRight className="w-5 h-5 text-neutral-600 shrink-0" />
              </button>
            </div>

            {/* Saved Beneficiaries */}
            <div className="space-y-3">
              <p className="text-sm font-bold text-neutral-950">
                Saved Beneficiaries
              </p>
              <div className="relative">
                <Search className="w-4 h-4 text-neutral-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={momoSearch}
                  onChange={(e) => setMomoSearch(e.target.value)}
                  placeholder="Search saved wallets"
                  className="w-full min-h-[44px] pl-10 pr-4 py-2.5 bg-white border border-neutral-100 shadow-sm rounded-2xl text-sm text-neutral-900 placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-[#F5B316]"
                />
              </div>

              {filteredBeneficiaries.length === 0 ? (
                <div className="p-4 rounded-2xl bg-neutral-50 border border-neutral-200 text-xs text-neutral-600 leading-relaxed">
                  {savedBeneficiaries.length === 0
                    ? 'No saved Mobile Money contacts yet. Enable "Save beneficiary" during any MoMo transfer to store contacts here.'
                    : 'No saved beneficiaries match your search.'}
                </div>
              ) : (
                <div className="divide-y divide-neutral-100">
                  {filteredBeneficiaries.map((ben) => (
                    <button
                      key={ben.id}
                      type="button"
                      onClick={() =>
                        openAction({
                          type: 'gcb-transfer',
                          initialRail: 'momo',
                          initialMomoMode: 'other',
                          prefillRecipient: {
                            name: ben.name,
                            accountNumber: ben.phone,
                            bankName: ben.provider,
                          },
                        })
                      }
                      className="w-full py-3 flex items-center justify-between gap-3 text-left hover:bg-neutral-50 rounded-xl px-1 transition-colors"
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <span className="w-10 h-10 rounded-full bg-[#FDE68A] text-neutral-900 text-xs font-bold flex items-center justify-center shrink-0">
                          {getInitials(ben.name)}
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-neutral-950 truncate">
                            {ben.name}
                          </p>
                          <p className="text-xs text-neutral-500 font-mono">
                            {ben.phone} · {ben.provider}
                          </p>
                        </div>
                      </div>
                      <ChevronRight className="w-5 h-5 text-neutral-600 shrink-0" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      );
    }

    // 4. Detailed GCB Cards View (photo_2)
    if (workbench.type === 'card') {
      const cardInfo =
        cardsMenu.find((c) => c.id === workbench.cardKind) ?? cardsMenu[0];
      const frozen = Boolean(cardFrozen[cardInfo.id]);
      const dailyLimit = cardDailyLimit[cardInfo.id] ?? 5000;
      const detailsShown = Boolean(cardDetailsRevealed[cardInfo.id]);

      const handleSaveCardPin = (e: React.FormEvent) => {
        e.preventDefault();
        setCardPinError(null);
        if (!/^[0-9]{4}$/.test(cardPinNew)) {
          setCardPinError('Enter a 4-digit numeric PIN.');
          return;
        }
        if (cardPinNew !== cardPinConfirm) {
          setCardPinError('Confirmation PIN does not match.');
          return;
        }
        setCardPinNew('');
        setCardPinConfirm('');
        setCardActiveTool('none');
        setCardActionMsg(
          `New 4-digit PIN set securely for ${cardInfo.title} (Ref: ${cardInfo.refCode}).`
        );
      };

      return (
        <div className="bg-white rounded-2xl lg:rounded-none overflow-hidden flex flex-col">
          {renderSubpageHeader(cardInfo.title, closeBack)}
          <div className="bg-white rounded-t-[24px] -mt-5 relative z-10 px-4 sm:px-5 pt-5 pb-6 space-y-4">
            {/* Silver GCB VISA Card Visual matching photo_2 */}
            <div className="relative rounded-2xl bg-gradient-to-br from-[#F3F4F6] via-[#EBEDF0] to-[#DFE3E8] border border-neutral-200 p-5 shadow-sm overflow-hidden">
              {/* Geometric grey blocks top-right */}
              <div
                aria-hidden="true"
                className="absolute -right-6 -top-6 w-36 h-36 opacity-25 pointer-events-none"
              >
                <div className="w-16 h-16 bg-[#43525E] rotate-45 translate-x-10 translate-y-2 rounded-sm" />
                <div className="w-14 h-14 bg-[#64748B] rotate-45 translate-x-20 -translate-y-4 rounded-sm" />
                <div className="w-12 h-12 bg-[#334155] rotate-45 translate-x-14 translate-y-1 rounded-sm" />
              </div>

              <div className="relative z-10 flex items-center justify-between gap-2">
                <GcbLogo variant="light" />
                <div className="flex items-center gap-2">
                  {frozen && (
                    <span className="text-[11px] font-bold uppercase text-red-700">
                      Blocked
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      setCardDetailsRevealed((prev) => ({
                        ...prev,
                        [cardInfo.id]: !prev[cardInfo.id],
                      }))
                    }
                    className="min-h-[34px] inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/80 hover:bg-white border border-neutral-300 text-[11px] font-semibold text-neutral-900"
                  >
                    {detailsShown ? (
                      <>
                        <EyeOff className="w-3.5 h-3.5" />
                        <span>Hide</span>
                      </>
                    ) : (
                      <>
                        <Eye className="w-3.5 h-3.5" />
                        <span>Details</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              <div className="relative z-10 mt-5 flex items-center gap-4">
                {/* EMV Gold Chip */}
                <div className="w-10 h-7 rounded-md bg-gradient-to-br from-[#E7C675] to-[#C69B3A] border border-[#B2882A] grid grid-cols-3 grid-rows-2 p-0.5 gap-0.5 shrink-0">
                  <span className="border border-[#9A7422]/40 rounded-[1px]" />
                  <span className="border border-[#9A7422]/40 rounded-[1px]" />
                  <span className="border border-[#9A7422]/40 rounded-[1px]" />
                  <span className="border border-[#9A7422]/40 rounded-[1px]" />
                  <span className="border border-[#9A7422]/40 rounded-[1px]" />
                  <span className="border border-[#9A7422]/40 rounded-[1px]" />
                </div>
                <p className="font-mono text-sm sm:text-base font-medium tracking-wider text-neutral-800">
                  {detailsShown ? cardInfo.fullPan : cardInfo.maskedPan}
                </p>
              </div>

              <div className="relative z-10 mt-5 flex items-end justify-between gap-4">
                <div className="flex items-center gap-5">
                  <div>
                    <p className="text-[11px] text-neutral-600">Expiry Date</p>
                    <p className="font-mono text-sm font-medium text-neutral-900">
                      {cardInfo.expiry}
                    </p>
                  </div>
                  {detailsShown && (
                    <div>
                      <p className="text-[11px] text-neutral-600">CVV</p>
                      <p className="font-mono text-sm font-medium text-neutral-900">
                        {cardInfo.cvv}
                      </p>
                    </div>
                  )}
                </div>
                <span className="font-display text-lg font-extrabold italic tracking-tight text-[#1E3A8A]">
                  {cardInfo.network}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 px-1">
              <p className="text-xs sm:text-sm font-medium text-neutral-900">
                Card Reference:{' '}
                <span className="font-mono font-bold">{cardInfo.refCode}</span>
              </p>
              <button
                type="button"
                onClick={() =>
                  handleOpenTxPreset({
                    title: `Fund ${cardInfo.title}`,
                    subtitle: `Load funds onto ${cardInfo.maskedPan}`,
                    direction: 'send',
                    channel: 'GCB Instant',
                    defaultCounterparty: `${cardInfo.title} (${cardInfo.refCode})`,
                    counterpartyLabel: 'Destination Card Reference',
                    counterpartyPlaceholder: cardInfo.refCode,
                    defaultNote: `Card top-up (${cardInfo.refCode})`,
                  })
                }
                className="min-h-[36px] px-3 py-1.5 bg-[#F5B316] hover:bg-[#E0A10B] text-neutral-950 text-xs font-bold rounded-xl"
              >
                Fund / Pay Card
              </button>
            </div>

            {/* Manage Card | Card Activities segmented toggle */}
            <div className="grid grid-cols-2 p-1 rounded-full bg-[#5D6A75]/20">
              <button
                type="button"
                onClick={() => setCardSubTab('manage')}
                className={`min-h-[40px] rounded-full text-xs sm:text-sm font-semibold transition-colors ${
                  cardSubTab === 'manage'
                    ? 'bg-[#43525E] text-white'
                    : 'text-[#43525E]'
                }`}
              >
                Manage Card
              </button>
              <button
                type="button"
                onClick={() => setCardSubTab('activities')}
                className={`min-h-[40px] rounded-full text-xs sm:text-sm font-semibold transition-colors ${
                  cardSubTab === 'activities'
                    ? 'bg-[#43525E] text-white'
                    : 'text-[#43525E]'
                }`}
              >
                Card Activities
              </button>
            </div>

            {cardSubTab === 'manage' ? (
              <div className="divide-y divide-neutral-100">
                <button
                  type="button"
                  onClick={() => {
                    setCardFrozen((prev) => ({
                      ...prev,
                      [cardInfo.id]: !prev[cardInfo.id],
                    }));
                    setCardActionMsg(
                      frozen
                        ? `${cardInfo.title} unblocked and active.`
                        : `${cardInfo.title} temporarily blocked.`
                    );
                  }}
                  className="w-full py-3.5 flex items-center justify-between gap-3 text-left hover:bg-neutral-50 rounded-xl px-1"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <span className="w-10 h-10 rounded-full bg-[#FEF3C7] text-[#B45309] flex items-center justify-center shrink-0">
                      {frozen ? (
                        <Unlock className="w-5 h-5" />
                      ) : (
                        <Lock className="w-5 h-5" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-neutral-950">
                        {frozen ? 'Unblock Card' : 'Block Card'}
                      </p>
                      <p className="text-xs text-neutral-500">
                        {frozen
                          ? 'Restore card spending immediately'
                          : 'Temporarily stop card use'}
                      </p>
                    </div>
                  </div>
                  <ChevronRight className="w-5 h-5 text-neutral-600 shrink-0" />
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setCardActiveTool((prev) =>
                      prev === 'limit' ? 'none' : 'limit'
                    )
                  }
                  className="w-full py-3.5 flex items-center justify-between gap-3 text-left hover:bg-neutral-50 rounded-xl px-1"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <span className="w-10 h-10 rounded-full bg-[#E0F2FE] text-[#0369A1] flex items-center justify-center shrink-0">
                      <SlidersHorizontal className="w-5 h-5" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-neutral-950">
                        Adjust Limit
                      </p>
                      <p className="text-xs text-neutral-500">
                        Control daily spend on your card (GHS{' '}
                        {dailyLimit.toLocaleString()})
                      </p>
                    </div>
                  </div>
                  <ChevronRight className="w-5 h-5 text-neutral-600 shrink-0" />
                </button>

                {cardActiveTool === 'limit' && (
                  <div className="p-3.5 bg-neutral-50 rounded-xl space-y-2">
                    <div className="flex items-center justify-between text-xs font-semibold">
                      <span>Daily Card Spend Limit</span>
                      <span className="font-mono">
                        GHS {dailyLimit.toLocaleString()}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={500}
                      max={20000}
                      step={500}
                      value={dailyLimit}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        setCardDailyLimit((prev) => ({
                          ...prev,
                          [cardInfo.id]: val,
                        }));
                        setCardActionMsg(
                          `Daily limit updated to GHS ${val.toLocaleString()}.`
                        );
                      }}
                      className="w-full accent-[#43525E]"
                    />
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setCardPinError(null);
                    setCardActiveTool((prev) =>
                      prev === 'pin' ? 'none' : 'pin'
                    );
                  }}
                  className="w-full py-3.5 flex items-center justify-between gap-3 text-left hover:bg-neutral-50 rounded-xl px-1"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <span className="w-10 h-10 rounded-full bg-[#FFEDD5] text-[#C2410C] flex items-center justify-center shrink-0">
                      <KeyRound className="w-5 h-5" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-neutral-950">
                        Request a Card PIN Reset
                      </p>
                      <p className="text-xs text-neutral-500">
                        Set a new 4-digit card PIN
                      </p>
                    </div>
                  </div>
                  <ChevronRight className="w-5 h-5 text-neutral-600 shrink-0" />
                </button>

                {cardActiveTool === 'pin' && (
                  <form
                    onSubmit={handleSaveCardPin}
                    className="p-3.5 bg-neutral-50 rounded-xl space-y-2.5"
                  >
                    <p className="text-xs font-bold text-neutral-900">
                      Set New 4-Digit Card PIN
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="password"
                        inputMode="numeric"
                        maxLength={4}
                        value={cardPinNew}
                        onChange={(e) =>
                          setCardPinNew(e.target.value.replace(/\D/g, '').slice(0, 4))
                        }
                        placeholder="New 4-digit PIN"
                        className="min-h-[42px] px-3 py-2 bg-white border border-neutral-300 rounded-lg font-mono text-xs"
                      />
                      <input
                        type="password"
                        inputMode="numeric"
                        maxLength={4}
                        value={cardPinConfirm}
                        onChange={(e) =>
                          setCardPinConfirm(
                            e.target.value.replace(/\D/g, '').slice(0, 4)
                          )
                        }
                        placeholder="Confirm PIN"
                        className="min-h-[42px] px-3 py-2 bg-white border border-neutral-300 rounded-lg font-mono text-xs"
                      />
                    </div>
                    {cardPinError && (
                      <p className="text-xs text-red-700 font-medium">
                        {cardPinError}
                      </p>
                    )}
                    <button
                      type="submit"
                      className="min-h-[40px] w-full px-3 py-2 bg-[#43525E] hover:bg-[#34414B] text-white text-xs font-semibold rounded-lg"
                    >
                      Save New PIN
                    </button>
                  </form>
                )}

                <button
                  type="button"
                  onClick={() =>
                    setCardActiveTool((prev) =>
                      prev === 'travel' ? 'none' : 'travel'
                    )
                  }
                  className="w-full py-3.5 flex items-center justify-between gap-3 text-left hover:bg-neutral-50 rounded-xl px-1"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <span className="w-10 h-10 rounded-full bg-[#E0F2FE] text-[#0369A1] flex items-center justify-center shrink-0">
                      <Plane className="w-5 h-5" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-neutral-950">
                        Travel Notification
                      </p>
                      <p className="text-xs text-neutral-500">
                        Alert us on your travels for uninterrupted usage
                      </p>
                    </div>
                  </div>
                  <ChevronRight className="w-5 h-5 text-neutral-600 shrink-0" />
                </button>

                {cardActiveTool === 'travel' && (
                  <div className="p-3.5 bg-neutral-50 rounded-xl flex items-center gap-2">
                    <input
                      type="text"
                      value={travelDest}
                      onChange={(e) => setTravelDest(e.target.value)}
                      placeholder="Destination country"
                      className="flex-1 min-h-[42px] px-3 py-1.5 bg-white border border-neutral-300 rounded-lg text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const dest = travelDest.trim() || 'International Travel';
                        setCardActionMsg(`Travel notice logged for ${dest}.`);
                        setCardActiveTool('none');
                      }}
                      className="min-h-[42px] px-3.5 py-1.5 bg-[#43525E] text-white text-xs font-semibold rounded-lg"
                    >
                      Save
                    </button>
                  </div>
                )}

                {cardActionMsg && (
                  <div className="mt-2 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900">
                    {cardActionMsg}
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-3 pt-1">
                {transactions.slice(0, 6).map((t) => (
                  <div
                    key={t.id}
                    className="p-3 rounded-xl bg-neutral-50 border border-neutral-100 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-bold text-neutral-950 truncate">
                        {t.counterparty}
                      </p>
                      <p className="text-[11px] text-neutral-500">
                        {t.channel} · {t.reference}
                      </p>
                    </div>
                    <span className="font-mono font-bold tabular-nums shrink-0">
                      {formatMoney(t.currency, t.amount)}
                    </span>
                  </div>
                ))}
                {transactions.length === 0 && (
                  <p className="text-xs text-neutral-500 text-center py-4">
                    No card activities recorded yet.
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      );
    }

    // 5. Contact Us Subpage (photo_1)
    if (workbench.type === 'help' && workbench.helpId === 'contact') {
      return (
        <div className="bg-white rounded-2xl lg:rounded-none overflow-hidden flex flex-col">
          {renderSubpageHeader('Contact Us', closeBack)}
          <div className="bg-white rounded-t-[24px] -mt-5 relative z-10 px-4 sm:px-5 pt-5 pb-6 space-y-4">
            <div className="space-y-2">
              <p className="text-sm font-bold text-neutral-950">
                Call Us (Office Lines)
              </p>
              <div className="p-4 bg-white rounded-2xl border border-neutral-100 shadow-sm flex items-center gap-4">
                <span className="w-10 h-10 rounded-full bg-[#FEF3C7] text-[#B45309] flex items-center justify-center shrink-0">
                  <Phone className="w-5 h-5" />
                </span>
                <div className="space-y-1 text-sm font-medium text-[#1976D2]">
                  <a href="tel:0302634922" className="block hover:underline">
                    0302-634922
                  </a>
                  <a href="tel:0307084534" className="block hover:underline">
                    0307-084534
                  </a>
                  <a href="tel:0800422422" className="block hover:underline">
                    0800422422 (Toll Free)
                  </a>
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-sm font-bold text-neutral-950">Mobile</p>
              <div className="p-4 bg-white rounded-2xl border border-neutral-100 shadow-sm flex items-center gap-4">
                <span className="w-10 h-10 rounded-full bg-[#E0F2FE] text-[#0369A1] flex items-center justify-center shrink-0">
                  <Smartphone className="w-5 h-5" />
                </span>
                <div className="space-y-1 text-sm font-medium text-[#1976D2]">
                  <a href="tel:0531026100" className="block hover:underline">
                    0531026100
                  </a>
                  <a href="tel:0531026111" className="block hover:underline">
                    0531026111
                  </a>
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-sm font-bold text-neutral-950">WhatsApp</p>
              <div className="p-4 bg-white rounded-2xl border border-neutral-100 shadow-sm flex items-center gap-4">
                <span className="w-10 h-10 rounded-full bg-[#E2E8F0] text-[#334155] flex items-center justify-center shrink-0">
                  <MessageCircle className="w-5 h-5" />
                </span>
                <a
                  href="https://wa.me/233202422422"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sm font-medium text-[#1976D2] hover:underline"
                >
                  0202422422
                </a>
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-sm font-bold text-neutral-950">Email</p>
              <div className="p-4 bg-white rounded-2xl border border-neutral-100 shadow-sm flex items-center gap-4">
                <span className="w-10 h-10 rounded-full bg-[#FFEDD5] text-[#C2410C] flex items-center justify-center shrink-0">
                  <Mail className="w-5 h-5" />
                </span>
                <a
                  href="mailto:customerservice@gcb.com.gh"
                  className="text-sm font-medium text-[#1976D2] hover:underline truncate"
                >
                  customerservice@gcb.com.gh
                </a>
              </div>
            </div>

            <div className="pt-2 text-center space-y-4">
              <p className="text-xs sm:text-sm text-neutral-800">
                We are available on social media platforms (Select below to access)
              </p>
              <div className="flex items-center justify-center gap-5">
                {[
                  { label: 'TikTok', href: 'https://www.tiktok.com/@gcbbankplc' },
                  { label: 'YouTube', href: 'https://www.youtube.com/@gcbbankplc' },
                  { label: 'Instagram', href: 'https://www.instagram.com/gcbbankplc' },
                  { label: 'LinkedIn', href: 'https://www.linkedin.com/company/gcbbankplc' },
                ].map((soc) => (
                  <a
                    key={soc.label}
                    href={soc.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-10 h-10 rounded-full bg-neutral-950 text-white text-[11px] font-bold flex items-center justify-center hover:bg-[#43525E] transition-colors"
                    aria-label={`GCB Bank on ${soc.label}`}
                    title={soc.label}
                  >
                    {soc.label.slice(0, 2)}
                  </a>
                ))}
              </div>
              <div className="flex justify-center pt-1">
                {logoFailed ? (
                  <GcbLogo variant="light" showSubtitle />
                ) : (
                  <img
                    src={logoSrc}
                    alt="GCB your bank for life"
                    onError={() => setLogoFailed(true)}
                    className="h-16 object-contain"
                  />
                )}
              </div>
            </div>
          </div>
        </div>
      );
    }

    // 6. Standard Bill / Airtime / ECG / PAPSS / Receive Transaction UI (using photo_4/5 card style!)
    if (workbench.type === 'tx') {
      const channels =
        txDirection === 'send' ? SEND_CHANNELS : RECEIVE_CHANNELS;
      return (
        <div className="bg-white rounded-2xl lg:rounded-none overflow-hidden flex flex-col">
          {renderSubpageHeader(workbench.title, closeBack)}
          <div className="bg-white rounded-t-[24px] -mt-5 relative z-10 px-4 sm:px-5 pt-5 pb-6 space-y-4">
            {renderFromAccountCard()}

            <div className="grid grid-cols-2 gap-1 p-1 bg-neutral-100 rounded-xl">
              <button
                type="button"
                onClick={() => {
                  setTxDirection('send');
                  if (!SEND_CHANNELS.includes(txChannel)) {
                    setTxChannel('GCB Instant');
                  }
                }}
                className={`min-h-[40px] rounded-lg text-xs font-semibold transition-colors ${
                  txDirection === 'send'
                    ? 'bg-[#43525E] text-white'
                    : 'text-neutral-700'
                }`}
              >
                Send / Pay
              </button>
              <button
                type="button"
                onClick={() => {
                  setTxDirection('receive');
                  if (!RECEIVE_CHANNELS.includes(txChannel)) {
                    setTxChannel('Account Deposit');
                  }
                }}
                className={`min-h-[40px] rounded-lg text-xs font-semibold transition-colors ${
                  txDirection === 'receive'
                    ? 'bg-[#F5B316] text-neutral-950'
                    : 'text-neutral-700'
                }`}
              >
                Receive / Deposit
              </button>
            </div>

            {accounts.length > 0 && (
              <form onSubmit={handleSubmitTx} className="space-y-3.5">
                <div className="text-center">
                  <h3 className="font-display text-sm font-bold text-neutral-950">
                    Beneficiary Details
                  </h3>
                </div>

                <div>
                  <label
                    htmlFor="dash-tx-counterparty"
                    className="block text-xs font-bold text-neutral-950 mb-1.5"
                  >
                    {workbench.counterpartyLabel}
                  </label>
                  <input
                    id="dash-tx-counterparty"
                    type="text"
                    value={txCounterparty}
                    onChange={(e) => setTxCounterparty(e.target.value)}
                    placeholder={workbench.counterpartyPlaceholder}
                    maxLength={80}
                    className="w-full min-h-[46px] px-4 py-2.5 bg-white border border-neutral-100 shadow-sm rounded-2xl text-sm text-neutral-950 focus:outline-none focus:ring-2 focus:ring-[#F5B316]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="dash-tx-channel"
                      className="block text-xs font-semibold text-neutral-700 mb-1"
                    >
                      Channel
                    </label>
                    <select
                      id="dash-tx-channel"
                      value={txChannel}
                      onChange={(e) =>
                        setTxChannel(e.target.value as SandboxChannel)
                      }
                      className="w-full min-h-[44px] px-3 py-2.5 bg-white border border-neutral-100 shadow-sm rounded-2xl text-sm text-neutral-900 focus:outline-none focus:ring-2 focus:ring-[#F5B316]"
                    >
                      {channels.map((ch) => (
                        <option key={ch} value={ch}>
                          {ch}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="dash-tx-amount"
                      className="block text-xs font-semibold text-neutral-700 mb-1"
                    >
                      Amount ({activeTxAccount?.currency ?? 'GHS'})
                    </label>
                    <input
                      id="dash-tx-amount"
                      type="number"
                      step="0.01"
                      min="0.01"
                      max="1000000"
                      value={txAmount}
                      onChange={(e) => setTxAmount(e.target.value)}
                      className="w-full min-h-[44px] px-3 py-2.5 bg-white border border-neutral-100 shadow-sm rounded-2xl text-sm font-mono text-neutral-950 focus:outline-none focus:ring-2 focus:ring-[#F5B316]"
                    />
                  </div>
                </div>

                {/* Quick Amount Presets */}
                <div className="flex flex-wrap items-center gap-1.5">
                  {[10, 20, 50, 100, 200, 500].map((presetAmt) => (
                    <button
                      key={presetAmt}
                      type="button"
                      onClick={() => setTxAmount(presetAmt.toFixed(2))}
                      className={`min-h-[36px] px-3 py-1 rounded-xl text-xs font-mono font-semibold border transition-colors ${
                        Number(txAmount) === presetAmt
                          ? 'bg-[#43525E] text-white border-[#43525E]'
                          : 'bg-neutral-50 hover:bg-neutral-100 text-neutral-800 border-neutral-200'
                      }`}
                    >
                      {presetAmt}
                    </button>
                  ))}
                </div>

                <div>
                  <label
                    htmlFor="dash-tx-note"
                    className="block text-xs font-semibold text-neutral-700 mb-1"
                  >
                    Reference Note
                  </label>
                  <input
                    id="dash-tx-note"
                    type="text"
                    value={txNote}
                    onChange={(e) => setTxNote(e.target.value)}
                    maxLength={140}
                    className="w-full min-h-[44px] px-3.5 py-2.5 bg-white border border-neutral-100 shadow-sm rounded-2xl text-sm text-neutral-900 focus:outline-none focus:ring-2 focus:ring-[#F5B316]"
                  />
                </div>

                {txError && (
                  <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 space-y-2">
                    <div className="flex items-start gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{txError}</span>
                    </div>
                    {txError.includes('Insufficient balance') && (
                      <button
                        type="button"
                        onClick={() => {
                          setTxDirection('receive');
                          setTxChannel('Account Deposit');
                          setTxCounterparty('Account Deposit');
                          setTxAmount('250.00');
                          setTxError(null);
                        }}
                        className="text-xs font-bold text-[#B45309] underline"
                      >
                        Switch to Receive / Deposit to add funds
                      </button>
                    )}
                  </div>
                )}

                {txReceipt && (
                  <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-bold flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                        <span>
                          {txReceipt.direction === 'send'
                            ? 'Payment Completed'
                            : 'Account Credited'}
                        </span>
                      </p>
                      <button
                        type="button"
                        onClick={() => setDetailTxn(txReceipt)}
                        className="font-bold text-[#1D4ED8] hover:underline shrink-0"
                      >
                        View Full Receipt
                      </button>
                    </div>
                    <p className="font-mono text-[11px] text-emerald-800">
                      {txReceipt.reference} ·{' '}
                      {formatMoney(txReceipt.currency, txReceipt.amount)}
                    </p>
                    {txReceipt.note &&
                      (txReceipt.note.includes('Token:') ||
                        txReceipt.note.includes('ECG Token:')) && (
                        <p className="p-2.5 rounded-lg bg-white border border-emerald-200 font-mono text-xs font-bold text-neutral-950 break-all">
                          {txReceipt.note}
                        </p>
                      )}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submittingTx}
                  className={`min-h-[48px] w-full rounded-xl text-sm font-bold transition-colors disabled:opacity-60 ${
                    txDirection === 'send'
                      ? 'bg-[#43525E] hover:bg-[#34414B] text-white'
                      : 'bg-[#F5B316] hover:bg-[#E0A10B] text-neutral-950'
                  }`}
                >
                  {submittingTx ? 'Submitting...' : 'Submit'}
                </button>
              </form>
            )}
          </div>
        </div>
      );
    }

    // 7. Remaining Tools (Open Free Account, View Accounts, Share Details, Last 10, Notifications, QR, Help subpages, More subpages)
    if (workbench.type === 'open-account') {
      if (!isSignedUpWithGcb) {
        return wrapSubpageShell(
          'GCB Onboarding',
          <div className="space-y-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#B45309]">
                GCB Onboarding Required
              </p>
              <h3 className="mt-0.5 font-display text-lg font-bold text-neutral-950">
                Sign Up to Open Start-Up Account
              </h3>
            </div>

            <GcbSignUpFlow
              compact
              defaultFullName=""
              onSignUp={onSignUpWithGcb}
              onCompleted={(res) => {
                setSelectedAccountId(res.startupAccount.id);
                setTxAccountId(res.startupAccount.id);
                onSignUpCompleted?.(res);
              }}
            />
          </div>
        );
      }

      return wrapSubpageShell(
        'Open Free Account',
        <div className="space-y-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#B45309]">
              Free Online Account
            </p>
            <h3 className="mt-0.5 font-display text-lg font-bold text-neutral-950">
              Open a Zero-Deposit Account
            </h3>
          </div>

          {customerProfile && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-950 flex flex-wrap items-center justify-between gap-2">
              <span className="font-bold flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                <span>Verified Profile: {customerProfile.fullName}</span>
              </span>
              <span className="font-mono text-[11px] text-emerald-800">
                {maskGhanaCardNumber(customerProfile.ghanaCardNumber)}
              </span>
            </div>
          )}

          <p className="text-xs text-neutral-600">
            Online accounts require no opening deposit (0.00) and start as Pending Verification until approved by Admin.
          </p>

          <form onSubmit={handleCreateFreeAccount} className="space-y-3.5">
            <div>
              <label
                htmlFor="dash-acc-type"
                className="block text-xs font-semibold text-neutral-700 mb-1"
              >
                Account Type
              </label>
              <select
                id="dash-acc-type"
                value={newAccType}
                onChange={(e) =>
                  setNewAccType(e.target.value as SandboxAccountType)
                }
                className="w-full min-h-[44px] px-3 py-2.5 bg-white border border-neutral-300 rounded-xl text-sm text-neutral-900 focus:outline-none focus:ring-2 focus:ring-[#F5B316]"
              >
                {ACCOUNT_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="dash-acc-currency"
                  className="block text-xs font-semibold text-neutral-700 mb-1"
                >
                  Currency
                </label>
                <select
                  id="dash-acc-currency"
                  value={newAccCurrency}
                  onChange={(e) =>
                    setNewAccCurrency(e.target.value as SandboxCurrency)
                  }
                  className="w-full min-h-[44px] px-3 py-2.5 bg-white border border-neutral-300 rounded-xl text-sm text-neutral-900 focus:outline-none focus:ring-2 focus:ring-[#F5B316]"
                >
                  {CURRENCIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  Opening Balance
                </label>
                <div className="min-h-[44px] px-3 py-2.5 bg-neutral-100 border border-neutral-200 rounded-xl text-sm font-mono font-semibold text-neutral-700 flex items-center justify-between">
                  <span>{formatMoney(newAccCurrency, 0)}</span>
                  <span className="text-[11px] text-emerald-700 font-sans">
                    Free
                  </span>
                </div>
              </div>
            </div>

            <div>
              <label
                htmlFor="dash-acc-label"
                className="block text-xs font-semibold text-neutral-700 mb-1"
              >
                Account Name
              </label>
              <input
                id="dash-acc-label"
                type="text"
                value={newAccLabel}
                onChange={(e) => setNewAccLabel(e.target.value)}
                maxLength={60}
                placeholder="e.g. Instant Account"
                className="w-full min-h-[44px] px-3 py-2.5 bg-white border border-neutral-300 rounded-xl text-sm text-neutral-900 focus:outline-none focus:ring-2 focus:ring-[#F5B316]"
              />
            </div>

            {accError && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{accError}</span>
              </div>
            )}

            {accFeedback && (
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                <span>{accFeedback}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={creatingAcc}
              className="min-h-[44px] w-full px-4 py-3 bg-[#F5B316] hover:bg-[#E0A10B] text-neutral-950 text-sm font-bold rounded-xl transition-colors disabled:opacity-60"
            >
              {creatingAcc ? 'Opening...' : 'Create Free Account (0.00)'}
            </button>
          </form>
        </div>
      );
    }

    if (workbench.type === 'accounts') {
      return wrapSubpageShell(
        `My Accounts (${accounts.length})`,
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-lg font-bold text-neutral-950">
                My Accounts ({accounts.length})
              </h3>
              <p className="text-xs text-neutral-500">
                Tap an account to select it on your Home screen.
              </p>
            </div>
            <button
              type="button"
              onClick={() => openAction({ type: 'open-account' })}
              className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-2 bg-[#F5B316] hover:bg-[#E0A10B] text-neutral-950 text-xs font-bold rounded-xl"
            >
              <Plus className="w-4 h-4" />
              <span>{isSignedUpWithGcb ? 'Open Free' : 'Sign Up'}</span>
            </button>
          </div>

          {accounts.length === 0 ? (
            <div className="p-4 rounded-xl bg-neutral-50 border border-neutral-200 text-xs text-neutral-600 space-y-3">
              <p>
                {isSignedUpWithGcb
                  ? 'No accounts yet. Open a free online account with a 0.00 opening balance.'
                  : 'Sign up with GCB (Name, Birthdate, Live Face & Ghana Card) to automatically open your Start-Up Account.'}
              </p>
              <button
                type="button"
                onClick={() => openAction({ type: 'open-account' })}
                className="min-h-[44px] w-full px-4 py-2.5 bg-[#43525E] text-white text-xs font-semibold rounded-xl"
              >
                {isSignedUpWithGcb
                  ? 'Open Free Online Account'
                  : 'Sign Up with GCB & Open Start-Up Account'}
              </button>
            </div>
          ) : (
            <div className="space-y-2.5">
              {accounts.map((acc) => {
                const isSelected = activeAccount?.id === acc.id;
                const badge = verificationBadgeProps(acc.verificationStatus);
                const BadgeIcon = badge.Icon;
                return (
                  <button
                    key={acc.id}
                    type="button"
                    onClick={() => {
                      setSelectedAccountId(acc.id);
                      setTxAccountId(acc.id);
                      setMobileSubpageOpen(false);
                    }}
                    className={`w-full text-left p-3.5 rounded-xl border transition-colors ${
                      isSelected
                        ? 'bg-[#FEF3C7]/45 border-[#F5B316]'
                        : 'bg-white border-neutral-200 hover:bg-neutral-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs text-neutral-500">
                      <span>{acc.accountType}</span>
                      <span className="font-mono">{acc.accountNumber}</span>
                    </div>
                    <div className="mt-1 flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-neutral-950 truncate">
                        {acc.accountLabel}
                      </span>
                      <span className="font-mono text-sm font-extrabold text-neutral-950 tabular-nums">
                        {formatMoney(acc.currency, acc.balance)}
                      </span>
                    </div>
                    <p
                      className={`mt-1 inline-flex items-center gap-1 text-[11px] font-semibold ${badge.textClass}`}
                    >
                      <BadgeIcon className="w-3.5 h-3.5" />
                      <span>{badge.label}</span>
                    </p>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      );
    }

    if (workbench.type === 'share-details') {
      return wrapSubpageShell(
        'Share Account Details',
        <div className="space-y-4">
          <h3 className="font-display text-lg font-bold text-neutral-950">
            Share Account Details
          </h3>
          {activeAccount ? (
            <div className="p-4 rounded-xl bg-neutral-50 border border-neutral-200 space-y-2.5 text-xs">
              <div className="flex justify-between gap-2">
                <span className="text-neutral-500">Account Holder</span>
                <span className="font-bold text-neutral-950">
                  {safeCustomerName}
                </span>
              </div>
              {(customerPhone ?? customerProfile?.phoneNumber) && (
                <div className="flex justify-between gap-2">
                  <span className="text-neutral-500">Registered Mobile</span>
                  <span className="font-mono font-bold text-neutral-950">
                    {customerPhone ?? customerProfile?.phoneNumber}
                  </span>
                </div>
              )}
              <div className="flex justify-between gap-2">
                <span className="text-neutral-500">Account Type</span>
                <span className="font-semibold text-neutral-900">
                  {activeAccount.accountType}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-neutral-500">Account Number</span>
                <span className="font-mono font-bold text-neutral-950">
                  {activeAccount.accountNumber}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-neutral-500">Verification Status</span>
                <span className="font-semibold capitalize text-neutral-900">
                  {activeAccount.verificationStatus}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-neutral-500">Bank &amp; SWIFT</span>
                <span className="font-mono font-semibold text-neutral-900">
                  GCB Bank PLC · GHCBGHAC
                </span>
              </div>
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => void handleCopyAccountDetails()}
                  className="min-h-[44px] w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-[#43525E] hover:bg-[#34414B] text-white text-xs font-semibold rounded-xl"
                >
                  <Share2 className="w-4 h-4 text-[#F5B316]" />
                  <span>Copy Details to Clipboard</span>
                </button>
              </div>
              {copyToast && (
                <p className="text-[11px] font-medium text-emerald-700 text-center">
                  {copyToast}
                </p>
              )}
            </div>
          ) : (
            <p className="text-xs text-neutral-600">
              Open a free online account first to share account details.
            </p>
          )}
        </div>
      );
    }

    if (workbench.type === 'last-10') {
      const latest10 = accountTransactions.slice(0, 10);
      return wrapSubpageShell(
        'Last 10 Transactions',
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-lg font-bold text-neutral-950">
                Last 10 Transactions
              </h3>
              <p className="text-xs text-neutral-500">
                {activeAccount
                  ? `${activeAccount.accountType} · ${activeAccount.accountNumber}`
                  : 'All Accounts'}
              </p>
            </div>
            <div className="flex items-center gap-2">
              {latest10.length > 0 && (
                <button
                  type="button"
                  onClick={() => handleExportStatementCsv(latest10, 'last-10')}
                  className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 bg-neutral-100 hover:bg-neutral-200 text-neutral-900 text-xs font-semibold rounded-xl"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>CSV</span>
                </button>
              )}
              <button
                type="button"
                onClick={() =>
                  openAction({ type: 'gcb-transfer', initialRail: 'receive' })
                }
                className="min-h-[40px] px-3 py-1.5 bg-[#F5B316] hover:bg-[#E0A10B] text-neutral-950 text-xs font-bold rounded-xl"
              >
                + Receive
              </button>
            </div>
          </div>

          {latest10.length === 0 ? (
            <p className="p-4 rounded-xl bg-neutral-50 border border-neutral-200 text-xs text-neutral-600">
              No transactions recorded yet. Use Receive / Deposit to credit this account.
            </p>
          ) : (
            <div className="divide-y divide-neutral-200 border border-neutral-200 rounded-xl bg-white overflow-hidden">
              {latest10.map((txn) => {
                const isSend = txn.direction === 'send';
                const txnStatus = txn.status ?? 'completed';
                return (
                  <button
                    key={txn.id}
                    type="button"
                    onClick={() => setDetailTxn(txn)}
                    className="w-full text-left px-3.5 py-3 flex items-center justify-between gap-3 hover:bg-neutral-50 transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-neutral-950 truncate">
                        {txn.counterparty}
                      </p>
                      <p className="text-[11px] text-neutral-500 truncate">
                        {txn.transferType || txn.channel}
                        {txn.recipientBank ? ` · ${txn.recipientBank}` : ''} ·{' '}
                        {txn.reference}
                        {txnStatus === 'pending' && (
                          <span className="ml-1 font-bold text-amber-700">
                            · Pending
                          </span>
                        )}
                        {txnStatus === 'cancelled' && (
                          <span className="ml-1 font-bold text-red-700">
                            · Refunded
                          </span>
                        )}
                      </p>
                    </div>
                    <span
                      className={`font-mono text-xs font-bold tabular-nums shrink-0 ${
                        txnStatus === 'pending'
                          ? 'text-amber-700'
                          : isSend
                          ? 'text-neutral-950'
                          : 'text-emerald-700'
                      }`}
                    >
                      {isSend ? '-' : '+'} {formatMoney(txn.currency, txn.amount)}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      );
    }

    if (workbench.type === 'notifications') {
      return wrapSubpageShell(
        'Alerts & Notifications',
        <div className="space-y-3">
          <h3 className="font-display text-lg font-bold text-neutral-950">
            Alerts &amp; Notifications
          </h3>
          <div className="space-y-2.5 text-xs">
            {serviceControls.bannerEnabled && serviceControls.bannerMessage.trim() && (
              <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-950">
                <p className="font-bold">
                  {serviceControls.bannerTitle || 'Service Maintenance Notice'}
                </p>
                <p className="mt-1 leading-relaxed">
                  {serviceControls.bannerMessage}
                </p>
              </div>
            )}
            {serviceControls.momoPaused && (
              <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-950">
                <p className="font-bold">Mobile Money Withdrawals Paused</p>
                <p className="mt-1 leading-relaxed">
                  {serviceControls.momoPauseReason ||
                    'New MoMo withdrawals are currently queued in Pending status pending Admin clearance.'}
                </p>
              </div>
            )}
            <div className="p-3.5 rounded-xl bg-neutral-50 border border-neutral-200">
              <p className="font-bold text-neutral-950">
                GCB-to-GCB Transfers Live
              </p>
              <p className="mt-1 text-neutral-600">
                Enter any registered GCB account number under Transfers to verify recipient name and send funds instantly.
              </p>
            </div>
            <div className="p-3.5 rounded-xl bg-neutral-50 border border-neutral-200">
              <p className="font-bold text-neutral-950">
                Free Online Accounts Enabled
              </p>
              <p className="mt-1 text-neutral-600">
                New accounts require 0.00 opening balance and can be verified by Admin.
              </p>
            </div>
          </div>
        </div>
      );
    }

    if (workbench.type === 'qr') {
      return wrapSubpageShell(
        'GCB-Pay QR',
        <div className="space-y-4">
          <div>
            <h3 className="font-display text-lg font-bold text-neutral-950">
              GCB-Pay QR Scan &amp; Receive
            </h3>
            <p className="text-xs text-neutral-600 mt-1">
              Scan a merchant QR to pay instantly or show your account QR to receive funds.
            </p>
          </div>

          <div className="flex justify-center">
            <QrCodeGraphic
              valueLabel={
                activeAccount ? activeAccount.accountNumber : 'GCB-PAY-QR'
              }
            />
          </div>

          <button
            type="button"
            onClick={() =>
              handleOpenTxPreset({
                title: 'Pay GCB-Pay QR Merchant',
                subtitle: 'Instant QR payment via GCB Instant rail',
                direction: 'send',
                channel: 'GCB Instant',
                defaultCounterparty: '',
                counterpartyLabel: 'Merchant Name / QR ID',
                counterpartyPlaceholder: 'Merchant Name or GCB-Pay QR ID',
                defaultNote: 'QR Merchant Payment',
              })
            }
            className="min-h-[44px] w-full px-4 py-3 bg-[#F5B316] hover:bg-[#E0A10B] text-neutral-950 text-xs font-bold rounded-xl"
          >
            Pay Merchant via QR
          </button>
        </div>
      );
    }

    if (workbench.type === 'help') {
      if (workbench.helpId === 'forex') {
        const selectedRate =
          FX_RATES.find((r) => r.code === fxCode) ?? FX_RATES[0];
        const converted = (Number(fxAmount) || 0) * selectedRate.buying;
        return wrapSubpageShell(
          'Forex Rates',
          <div className="space-y-4">
            <div>
              <h3 className="font-display text-lg font-bold text-neutral-950">
                Today&apos;s Indicative Forex Rates
              </h3>
              <p className="text-xs text-neutral-500">
                Indicative counter rates (GHS per foreign unit).
              </p>
            </div>
            <div className="border border-neutral-200 rounded-xl overflow-hidden">
              <table className="w-full text-left text-xs">
                <thead className="bg-neutral-100 text-neutral-700 border-b border-neutral-200">
                  <tr>
                    <th className="py-2 px-3">Currency</th>
                    <th className="py-2 px-3 text-right">Buying</th>
                    <th className="py-2 px-3 text-right">Selling</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-200 font-mono tabular-nums">
                  {FX_RATES.map((rate) => (
                    <tr key={rate.code}>
                      <td className="py-2.5 px-3 font-sans font-semibold text-neutral-900">
                        {rate.code} · {rate.currency}
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        {rate.buying.toFixed(2)}
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        {rate.selling.toFixed(2)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="p-3.5 rounded-xl bg-neutral-50 border border-neutral-200 space-y-2.5">
              <p className="text-xs font-bold text-neutral-900">
                Quick FX Converter
              </p>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  min="1"
                  value={fxAmount}
                  onChange={(e) => setFxAmount(e.target.value)}
                  aria-label="Foreign currency amount"
                  className="min-h-[40px] px-3 py-2 bg-white border border-neutral-300 rounded-lg text-sm font-mono"
                />
                <select
                  value={fxCode}
                  onChange={(e) => setFxCode(e.target.value)}
                  aria-label="Select currency"
                  className="min-h-[40px] px-3 py-2 bg-white border border-neutral-300 rounded-lg text-sm"
                >
                  {FX_RATES.map((r) => (
                    <option key={r.code} value={r.code}>
                      {r.code}
                    </option>
                  ))}
                </select>
              </div>
              <p className="text-xs text-neutral-700">
                Estimated Payout:{' '}
                <strong className="font-mono text-neutral-950">
                  GHS {converted.toFixed(2)}
                </strong>
              </p>
            </div>
          </div>
        );
      }

      if (workbench.helpId === 'faqs') {
        return wrapSubpageShell(
          'Frequently Asked Questions',
          <div className="space-y-3">
            <h3 className="font-display text-lg font-bold text-neutral-950">
              Frequently Asked Questions
            </h3>
            <div className="space-y-2">
              {DASHBOARD_FAQS.map((item, idx) => {
                const open = faqOpenIdx === idx;
                return (
                  <div
                    key={item.q}
                    className="border border-neutral-200 rounded-xl bg-white overflow-hidden"
                  >
                    <button
                      type="button"
                      onClick={() => setFaqOpenIdx(open ? null : idx)}
                      className="min-h-[44px] w-full px-3.5 py-2.5 text-left text-xs font-bold text-neutral-950 flex items-center justify-between gap-2"
                    >
                      <span>{item.q}</span>
                      <ChevronDown
                        className={`w-4 h-4 shrink-0 transition-transform ${
                          open ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                    {open && (
                      <p className="px-3.5 pb-3 text-xs text-neutral-600 leading-relaxed">
                        {item.a}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        );
      }

      const filteredBranches =
        branchRegionFilter === 'All'
          ? BRANCH_DIRECTORY
          : BRANCH_DIRECTORY.filter((b) => b.region === branchRegionFilter);

      return wrapSubpageShell(
        'Locate Branches & ATMs',
        <div className="space-y-3">
          <div>
            <h3 className="font-display text-lg font-bold text-neutral-950">
              Locate Branches &amp; ATMs
            </h3>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {branchRegions.map((reg) => (
                <button
                  key={reg}
                  type="button"
                  onClick={() => setBranchRegionFilter(reg)}
                  className={`min-h-[34px] px-2.5 py-1 rounded-lg text-[11px] font-semibold border ${
                    branchRegionFilter === reg
                      ? 'bg-[#43525E] text-white border-[#43525E]'
                      : 'bg-white text-neutral-700 border-neutral-300'
                  }`}
                >
                  {reg}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
            {filteredBranches.map((branch) => (
              <div
                key={branch.id}
                className="p-3 rounded-xl bg-neutral-50 border border-neutral-200 text-xs space-y-1"
              >
                <p className="font-bold text-neutral-950">{branch.name}</p>
                <p className="text-neutral-600 flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-[#B45309] shrink-0" />
                  <span>{branch.address}</span>
                </p>
                <p className="text-[11px] text-neutral-500">
                  {branch.hours} · {branch.atmNote}
                </p>
              </div>
            ))}
          </div>
        </div>
      );
    }

    if (workbench.type === 'more') {
      if (workbench.moreId === 'history') {
        return wrapSubpageShell(
          'Transaction History',
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-lg font-bold text-neutral-950">
                Transaction History
              </h3>
              {filteredHistory.length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    handleExportStatementCsv(filteredHistory, 'statement')
                  }
                  className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#43525E] hover:bg-[#34414B] text-white text-xs font-semibold rounded-xl"
                >
                  <Download className="w-3.5 h-3.5 text-[#F5B316]" />
                  <span>Export CSV</span>
                </button>
              )}
            </div>

            <div className="relative">
              <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={historySearch}
                onChange={(e) => setHistorySearch(e.target.value)}
                placeholder="Search recipient, channel, or ref..."
                className="w-full min-h-[44px] pl-9 pr-3 py-2 bg-white border border-neutral-300 rounded-xl text-xs"
              />
            </div>

            <div className="grid grid-cols-3 gap-1 p-1 bg-neutral-100 rounded-xl">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'send', label: 'Outgoing' },
                  { id: 'receive', label: 'Received' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setHistoryDirectionFilter(opt.id)}
                  className={`min-h-[38px] rounded-lg text-xs font-semibold transition-colors ${
                    historyDirectionFilter === opt.id
                      ? 'bg-white text-neutral-950 shadow-xs'
                      : 'text-neutral-600 hover:text-neutral-950'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {filteredHistory.length === 0 ? (
              <p className="p-4 rounded-xl bg-neutral-50 border border-neutral-200 text-xs text-neutral-600">
                No matching transactions found.
              </p>
            ) : (
              <div className="divide-y divide-neutral-200 border border-neutral-200 rounded-xl bg-white max-h-[420px] overflow-y-auto">
                {filteredHistory.map((txn) => {
                  const isSend = txn.direction === 'send';
                  const txnStatus = txn.status ?? 'completed';
                  return (
                    <button
                      key={txn.id}
                      type="button"
                      onClick={() => setDetailTxn(txn)}
                      className="w-full text-left px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs hover:bg-neutral-50 transition-colors"
                    >
                      <div className="min-w-0">
                        <p className="font-bold text-neutral-950 truncate">
                          {txn.counterparty}
                        </p>
                        <p className="text-[11px] text-neutral-500 truncate">
                          {txn.transferType || txn.channel}
                          {txn.recipientBank ? ` · ${txn.recipientBank}` : ''} ·{' '}
                          {txn.reference}
                          {txnStatus === 'pending' && (
                            <span className="ml-1 font-bold text-amber-700">
                              · Pending
                            </span>
                          )}
                          {txnStatus === 'cancelled' && (
                            <span className="ml-1 font-bold text-red-700">
                              · Refunded
                            </span>
                          )}
                        </p>
                      </div>
                      <span
                        className={`font-mono font-bold tabular-nums shrink-0 ${
                          txnStatus === 'pending'
                            ? 'text-amber-700'
                            : isSend
                            ? 'text-neutral-950'
                            : 'text-emerald-700'
                        }`}
                      >
                        {isSend ? '-' : '+'}{' '}
                        {formatMoney(txn.currency, txn.amount)}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        );
      }

      if (workbench.moreId === 'investments') {
        const principal = Math.max(0, Number(tdAmount) || 0);
        const ratePct = tdTenor === 91 ? 24.5 : tdTenor === 182 ? 26.0 : 27.5;
        const grossInterest = principal * (ratePct / 100) * (tdTenor / 365);
        const maturityValue = principal + grossInterest;

        return wrapSubpageShell(
          'Investments & Deposits',
          <div className="space-y-4">
            <div>
              <h3 className="font-display text-lg font-bold text-neutral-950">
                Investments &amp; Term Deposits
              </h3>
              <p className="text-xs text-neutral-500 mt-0.5">
                Calculate indicative returns on GCB Fixed Deposits &amp; Treasury Bills.
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-neutral-50 border border-neutral-200 space-y-3">
              <div>
                <label
                  htmlFor="td-amount-input"
                  className="block text-xs font-semibold text-neutral-700 mb-1"
                >
                  Deposit Principal (GHS)
                </label>
                <input
                  id="td-amount-input"
                  type="number"
                  min="100"
                  step="100"
                  value={tdAmount}
                  onChange={(e) => setTdAmount(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 bg-white border border-neutral-300 rounded-xl text-sm font-mono text-neutral-950"
                />
              </div>

              <div>
                <p className="text-xs font-semibold text-neutral-700 mb-1.5">
                  Investment Tenor
                </p>
                <div className="grid grid-cols-3 gap-2">
                  {([91, 182, 364] as const).map((days) => (
                    <button
                      key={days}
                      type="button"
                      onClick={() => setTdTenor(days)}
                      className={`min-h-[40px] rounded-xl text-xs font-bold border transition-colors ${
                        tdTenor === days
                          ? 'bg-[#43525E] text-white border-[#43525E]'
                          : 'bg-white text-neutral-800 border-neutral-300 hover:bg-neutral-50'
                      }`}
                    >
                      {days} Days
                    </button>
                  ))}
                </div>
              </div>

              <div className="pt-2 border-t border-neutral-200 space-y-1.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-neutral-500">Indicative Annual Rate</span>
                  <span className="font-mono font-bold text-neutral-950 tabular-nums">
                    {ratePct.toFixed(2)}% p.a.
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-neutral-500">Estimated Interest</span>
                  <span className="font-mono font-bold text-emerald-700 tabular-nums">
                    + GHS {grossInterest.toFixed(2)}
                  </span>
                </div>
                <div className="flex justify-between pt-1 border-t border-neutral-200 text-sm">
                  <span className="font-bold text-neutral-950">Maturity Value</span>
                  <span className="font-mono font-extrabold text-neutral-950 tabular-nums">
                    GHS {maturityValue.toFixed(2)}
                  </span>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => openAction({ type: 'open-account' })}
              className="min-h-[44px] w-full px-4 py-3 bg-[#F5B316] hover:bg-[#E0A10B] text-neutral-950 text-xs font-bold rounded-xl"
            >
              Open Free Savings Account
            </button>
          </div>
        );
      }

      if (workbench.moreId === 'loans') {
        const principal = Math.max(0, Number(loanAmount) || 0);
        const annualRate = 0.255;
        const monthlyRate = annualRate / 12;
        const n = loanMonths;
        const monthlyInstallment =
          principal > 0
            ? (principal * monthlyRate * Math.pow(1 + monthlyRate, n)) /
              (Math.pow(1 + monthlyRate, n) - 1)
            : 0;
        const totalRepayment = monthlyInstallment * n;

        return wrapSubpageShell(
          'Loans & Advances',
          <div className="space-y-4">
            <div>
              <h3 className="font-display text-lg font-bold text-neutral-950">
                Loans &amp; Advances Estimator
              </h3>
              <p className="text-xs text-neutral-500 mt-0.5">
                Estimate monthly repayments for GCB Personal Salaried Loans (25.5% p.a. indicative GRR).
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-neutral-50 border border-neutral-200 space-y-3">
              <div>
                <label
                  htmlFor="loan-amount-input"
                  className="block text-xs font-semibold text-neutral-700 mb-1"
                >
                  Loan Amount (GHS)
                </label>
                <input
                  id="loan-amount-input"
                  type="number"
                  min="500"
                  step="500"
                  value={loanAmount}
                  onChange={(e) => setLoanAmount(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 bg-white border border-neutral-300 rounded-xl text-sm font-mono text-neutral-950"
                />
              </div>

              <div>
                <p className="text-xs font-semibold text-neutral-700 mb-1.5">
                  Repayment Duration
                </p>
                <div className="grid grid-cols-4 gap-1.5">
                  {[6, 12, 24, 36].map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setLoanMonths(m)}
                      className={`min-h-[40px] rounded-xl text-xs font-bold border transition-colors ${
                        loanMonths === m
                          ? 'bg-[#43525E] text-white border-[#43525E]'
                          : 'bg-white text-neutral-800 border-neutral-300 hover:bg-neutral-50'
                      }`}
                    >
                      {m}m
                    </button>
                  ))}
                </div>
              </div>

              <div className="pt-2 border-t border-neutral-200 space-y-1.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-neutral-500">Est. Monthly Repayment</span>
                  <span className="font-mono font-extrabold text-neutral-950 tabular-nums">
                    GHS {monthlyInstallment.toFixed(2)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-neutral-500">Total Payable ({loanMonths} mos)</span>
                  <span className="font-mono font-semibold text-neutral-800 tabular-nums">
                    GHS {totalRepayment.toFixed(2)}
                  </span>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => openAction({ type: 'help', helpId: 'contact' })}
              className="min-h-[44px] w-full px-4 py-3 bg-[#43525E] hover:bg-[#34414B] text-white text-xs font-bold rounded-xl"
            >
              Speak with Loan Advisory Desk
            </button>
          </div>
        );
      }

      if (workbench.moreId === 'service-requests') {
        const handleSubmitServiceRequest = (e: React.FormEvent) => {
          e.preventDefault();
          setServiceReqFeedback(null);
          const accountLabel = activeAccount
            ? `${activeAccount.accountType} (${activeAccount.accountNumber})`
            : 'General Customer Profile';
          const newEntry = {
            id: `REQ-${Date.now().toString().slice(-6)}`,
            type: serviceReqType,
            account: accountLabel,
            date: new Date().toLocaleDateString('en-GB'),
            status: 'Submitted',
          };
          const updated = [newEntry, ...submittedServiceRequests].slice(0, 10);
          setSubmittedServiceRequests(updated);
          try {
            localStorage.setItem(
              'gcb_service_requests_v1',
              JSON.stringify(updated)
            );
          } catch {
            // ignore storage errors
          }
          setServiceReqNote('');
          setServiceReqFeedback(
            `${serviceReqType} (${newEntry.id}) logged for ${accountLabel}.`
          );
        };

        return wrapSubpageShell(
          'Service Requests',
          <div className="space-y-4">
            <div>
              <h3 className="font-display text-lg font-bold text-neutral-950">
                Cheques, Statements &amp; Standing Orders
              </h3>
              <p className="text-xs text-neutral-500 mt-0.5">
                Submit a banking service request directly to your branch queue.
              </p>
            </div>

            <form onSubmit={handleSubmitServiceRequest} className="space-y-3">
              <div>
                <label
                  htmlFor="service-req-type"
                  className="block text-xs font-semibold text-neutral-700 mb-1"
                >
                  Request Type
                </label>
                <select
                  id="service-req-type"
                  value={serviceReqType}
                  onChange={(e) => setServiceReqType(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2.5 bg-white border border-neutral-300 rounded-xl text-sm text-neutral-900"
                >
                  <option value="Chequebook Request (25 Leaves)">
                    Chequebook Request (25 Leaves)
                  </option>
                  <option value="Certified Bank Statement">
                    Certified Bank Statement
                  </option>
                  <option value="Standing Order Setup">
                    Standing Order Setup
                  </option>
                  <option value="Stop Cheque Instruction">
                    Stop Cheque Instruction
                  </option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="service-req-note"
                  className="block text-xs font-semibold text-neutral-700 mb-1"
                >
                  Branch / Instructions (Optional)
                </label>
                <input
                  id="service-req-note"
                  type="text"
                  value={serviceReqNote}
                  onChange={(e) => setServiceReqNote(e.target.value)}
                  maxLength={100}
                  placeholder="Preferred pickup branch or statement period"
                  className="w-full min-h-[44px] px-3 py-2.5 bg-white border border-neutral-300 rounded-xl text-sm text-neutral-900"
                />
              </div>

              {serviceReqFeedback && (
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                  <span>{serviceReqFeedback}</span>
                </div>
              )}

              <button
                type="submit"
                className="min-h-[44px] w-full px-4 py-3 bg-[#F5B316] hover:bg-[#E0A10B] text-neutral-950 text-xs font-bold rounded-xl"
              >
                Submit Service Request
              </button>
            </form>

            {submittedServiceRequests.length > 0 && (
              <div className="pt-3 border-t border-neutral-200 space-y-2">
                <p className="text-xs font-bold text-neutral-900">
                  Recent Requests ({submittedServiceRequests.length})
                </p>
                <div className="space-y-2 max-h-[220px] overflow-y-auto">
                  {submittedServiceRequests.map((req) => (
                    <div
                      key={req.id}
                      className="p-3 rounded-xl bg-neutral-50 border border-neutral-200 text-xs flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <p className="font-bold text-neutral-950 truncate">
                          {req.type}
                        </p>
                        <p className="text-[11px] text-neutral-500 truncate">
                          {req.id} · {req.account} · {req.date}
                        </p>
                      </div>
                      <span className="text-[11px] font-bold text-emerald-700 shrink-0">
                        {req.status}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        );
      }

      if (workbench.moreId === 'lifestyle') {
        return wrapSubpageShell(
          'GCB Lifestyle',
          <div className="space-y-4">
            <div>
              <h3 className="font-display text-lg font-bold text-neutral-950">
                GCB Lifestyle &amp; Daily Utilities
              </h3>
              <p className="text-xs text-neutral-500 mt-0.5">
                Quick access to everyday power, water, telecom, and QR payments.
              </p>
            </div>
            <div className="space-y-2.5">
              {[
                {
                  label: 'ECG Prepaid Power',
                  sub: 'Instant meter credit purchase',
                  icon: Zap,
                  onClick: () =>
                    handleOpenTxPreset({
                      title: 'ECG Prepaid',
                      subtitle: 'Pay or purchase prepaid credit',
                      direction: 'send',
                      channel: 'GCB Instant',
                      defaultCounterparty: '',
                      counterpartyLabel: 'ECG Meter Reference',
                      counterpartyPlaceholder: 'Enter ECG meter number',
                      defaultNote: 'ECG prepaid power token',
                    }),
                },
                {
                  label: 'Utility & TV Bills',
                  sub: 'Ghana Water, DSTV & school fees',
                  icon: Receipt,
                  onClick: () =>
                    handleOpenTxPreset({
                      title: 'Pay Bills',
                      subtitle: 'Make payments for bills and fees',
                      direction: 'send',
                      channel: 'GCB Instant',
                      defaultCounterparty: '',
                      counterpartyLabel: 'Biller Name',
                      counterpartyPlaceholder: 'Ghana Water / DSTV / School Fees',
                      defaultNote: 'Utility bill payment',
                    }),
                },
                {
                  label: 'Airtime & Data Bundles',
                  sub: 'MTN, Telecel & AT top-ups',
                  icon: Smartphone,
                  onClick: () =>
                    handleOpenTxPreset({
                      title: 'Buy Airtime',
                      subtitle: 'Make payments to top up airtime',
                      direction: 'send',
                      channel: 'GCB Instant',
                      defaultCounterparty: '',
                      counterpartyLabel: 'Network & Mobile Number',
                      counterpartyPlaceholder: 'e.g. MTN 024 000 0000',
                      defaultNote: 'Airtime recharge',
                    }),
                },
                {
                  label: 'GCB-Pay Merchant QR',
                  sub: 'Scan or enter merchant QR code',
                  icon: QrCode,
                  onClick: () => openAction({ type: 'qr' }),
                },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.label}
                    type="button"
                    onClick={item.onClick}
                    className="w-full min-h-[60px] p-3.5 rounded-2xl bg-white hover:bg-neutral-50 border border-neutral-200 flex items-center justify-between gap-3 text-left transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-9 h-9 rounded-full bg-[#FEF3C7] text-[#B45309] flex items-center justify-center shrink-0">
                        <Icon className="w-4 h-4" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-neutral-950">
                          {item.label}
                        </p>
                        <p className="text-[11px] text-neutral-500">
                          {item.sub}
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-neutral-500 shrink-0" />
                  </button>
                );
              })}
            </div>
          </div>
        );
      }

      return wrapSubpageShell(
        'Legal, Privacy & Terms',
        <div className="space-y-3">
          <h3 className="font-display text-lg font-bold text-neutral-950">
            Legal, Privacy &amp; Security Terms
          </h3>
          <ul className="space-y-2.5 text-xs text-neutral-700">
            {[
              'GCB Bank PLC operates under the Bank of Ghana Digital Financial Services & Data Protection frameworks.',
              'Your Ghana Card, date of birth, mobile number, and live face capture remain strictly confidential during verification.',
              'Never share one-time passcodes (OTPs), ATM PINs, card CVVs, or mobile banking credentials with anyone.',
              'Report lost cards or suspicious activity immediately via 0800 422 422 or Help → Contact Us.',
            ].map((pt) => (
              <li
                key={pt}
                className="p-3.5 rounded-xl bg-neutral-50 border border-neutral-200 flex items-start gap-2.5"
              >
                <ShieldCheck className="w-4 h-4 text-[#D97706] shrink-0 mt-0.5" />
                <span className="leading-relaxed">{pt}</span>
              </li>
            ))}
          </ul>
        </div>
      );
    }

    // Default desktop workbench view
    return (
      <div className="space-y-4 p-6">
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#B45309]">
              Instant Banking Workbench
            </p>
            <h3 className="font-display text-lg font-bold text-neutral-950">
              Free Online Accounts &amp; Actions
            </h3>
          </div>
          <button
            type="button"
            onClick={() => openAction({ type: 'open-account' })}
            className="min-h-[38px] inline-flex items-center gap-1 px-3 py-1.5 bg-[#F5B316] hover:bg-[#E0A10B] text-neutral-950 text-xs font-bold rounded-xl"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Open Free (0.00)</span>
          </button>
        </div>

        <p className="text-xs text-neutral-600 leading-relaxed">
          Select Transfers, Mobile Money, Cards, or Help on the left—or use these shortcuts to open free accounts, transfer between GCB accounts, and manage Mobile Money.
        </p>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() =>
              openAction({ type: 'gcb-transfer', initialRail: 'gcb' })
            }
            className="min-h-[44px] p-3 rounded-xl bg-[#43525E] hover:bg-[#34414B] text-left text-xs font-bold text-white flex items-center gap-2"
          >
            <ArrowLeftRight className="w-4 h-4 text-[#F5B316] shrink-0" />
            <span>Transfer Money</span>
          </button>

          <button
            type="button"
            onClick={() => openAction({ type: 'momo-hub' })}
            className="min-h-[44px] p-3 rounded-xl bg-[#FEF3C7]/60 hover:bg-[#FEF3C7] border border-[#F5B316] text-left text-xs font-bold text-neutral-950 flex items-center gap-2"
          >
            <Wallet className="w-4 h-4 text-[#B45309] shrink-0" />
            <span>Mobile Money</span>
          </button>
        </div>

        <div className="pt-3 border-t border-neutral-200 space-y-2">
          <p className="text-xs font-bold text-neutral-900">
            Active Accounts ({accounts.length})
          </p>
          {accounts.length === 0 ? (
            <p className="text-xs text-neutral-500">
              No accounts created yet. Click &ldquo;Open Free (0.00)&rdquo; above to create one with zero opening deposit.
            </p>
          ) : (
            <div className="space-y-2">
              {accounts.map((acc) => {
                const badge = verificationBadgeProps(acc.verificationStatus);
                const BadgeIcon = badge.Icon;
                return (
                  <button
                    key={acc.id}
                    type="button"
                    onClick={() => setSelectedAccountId(acc.id)}
                    className={`w-full p-3 rounded-xl border text-left transition-colors ${
                      activeAccount?.id === acc.id
                        ? 'bg-[#FEF3C7]/40 border-[#F5B316]'
                        : 'bg-neutral-50 border-neutral-200 hover:bg-neutral-100'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[11px] text-neutral-500">
                      <span>{acc.accountType}</span>
                      <span className="font-mono">{acc.accountNumber}</span>
                    </div>
                    <div className="mt-0.5 flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-neutral-950 truncate">
                        {acc.accountLabel}
                      </span>
                      <span className="font-mono text-xs font-extrabold text-neutral-950 tabular-nums">
                        {balanceHidden
                          ? `${acc.currency} XXXX.XX`
                          : formatMoney(acc.currency, acc.balance)}
                      </span>
                    </div>
                    <p
                      className={`mt-1 inline-flex items-center gap-1 text-[11px] font-semibold ${badge.textClass}`}
                    >
                      <BadgeIcon className="w-3.5 h-3.5" />
                      <span>{badge.label}</span>
                    </p>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-[#F3F5F7] text-neutral-950 flex flex-col">
      {/* Desktop Top Utility Bar */}
      <div className="hidden lg:block bg-white border-b border-neutral-200">
        <div className="max-w-[1160px] mx-auto px-6 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg overflow-hidden bg-white border border-neutral-200 p-0.5 flex items-center justify-center">
              {logoFailed ? (
                <GcbLogo variant="light" />
              ) : (
                <img
                  src={logoSrc}
                  alt="GCB Bank PLC"
                  onError={() => setLogoFailed(true)}
                  className="w-full h-full object-contain"
                />
              )}
            </div>
            <span className="font-display text-sm font-bold text-neutral-950">
              GCB Mobile Banking Web App
            </span>
            <span className="text-xs text-neutral-500">
              {isCloudSynced && userEmail ? `Synced: ${userEmail}` : 'Web Customer Session'}
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            {onOpenAdminAccounts && (
              <button
                type="button"
                onClick={onOpenAdminAccounts}
                className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#FEF3C7] hover:bg-[#FDE68A] text-neutral-950 text-xs font-semibold rounded-lg border border-[#F5B316]"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-[#B45309]" />
                <span>
                  {isVerifiedAdmin ? 'Admin Accounts Manager' : 'Admin Login'}
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={onExitToWebsite}
              className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 bg-neutral-100 hover:bg-neutral-200 text-neutral-900 text-xs font-semibold rounded-lg"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Public GCB Site</span>
            </button>
            <button
              type="button"
              onClick={() => void onLogout()}
              className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#43525E] hover:bg-[#34414B] text-white text-xs font-semibold rounded-lg"
            >
              <LogOut className="w-3.5 h-3.5 text-[#F5B316]" />
              <span>Log Out</span>
            </button>
          </div>
        </div>
      </div>

      {/* Admin Statement Banner Shown Immediately Upon Opening Banking Dashboard */}
      {(() => {
        const bannerKey = `${serviceControls.updatedAtMs}:${serviceControls.bannerMessage}`;
        const showStatementBanner =
          serviceControls.bannerEnabled &&
          Boolean(serviceControls.bannerMessage.trim()) &&
          dismissedBannerKey !== bannerKey;
        if (!showStatementBanner) return null;
        return (
          <div className="w-full lg:max-w-[1160px] lg:mx-auto px-3 sm:px-4 lg:px-6 pt-3 lg:pt-4">
            <div
              role="status"
              aria-live="polite"
              className={`p-3.5 sm:p-4 rounded-2xl border flex items-start justify-between gap-3 shadow-xs ${
                serviceControls.bannerSeverity === 'critical'
                  ? 'bg-red-50 border-red-200 text-red-950'
                  : serviceControls.bannerSeverity === 'info'
                  ? 'bg-sky-50 border-sky-200 text-sky-950'
                  : 'bg-amber-50 border-amber-300 text-amber-950'
              }`}
            >
              <div className="flex items-start gap-2.5 min-w-0">
                <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <p className="font-display text-xs sm:text-sm font-bold">
                    {serviceControls.bannerTitle || 'Service Maintenance Notice'}
                  </p>
                  <p className="mt-0.5 text-xs sm:text-sm leading-relaxed">
                    {serviceControls.bannerMessage}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDismissedBannerKey(bannerKey)}
                aria-label="Dismiss statement notice"
                className="w-10 h-10 rounded-xl hover:bg-black/10 flex items-center justify-center shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        );
      })()}

      {/* Main Responsive Container */}
      <div className="flex-1 w-full lg:max-w-[1160px] lg:mx-auto lg:px-6 lg:py-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left / Primary Mobile Banking App Shell */}
        <div className="lg:col-span-7 bg-white lg:rounded-3xl lg:border lg:border-neutral-200 lg:shadow-lg overflow-hidden flex flex-col min-h-screen lg:min-h-[760px] relative">
          {/* App Scrollable Body */}
          <div className="flex-1 pb-24 bg-[#FFFFFF]">
            {/* ==================== TAB 1: HOME ==================== */}
            {activeTab === 'home' && (
              <div>
                <div className="bg-gradient-to-b from-[#43525E] to-[#3B4954] text-white px-4 sm:px-6 pt-4 pb-20">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-12 h-12 rounded-full border-2 border-[#F5B316] bg-[#33404B] flex items-center justify-center shrink-0">
                        <User className="w-7 h-7 text-[#F5B316]" />
                      </div>
                      <div className="min-w-0 leading-tight">
                        <p className="text-xs text-neutral-200">Welcome,</p>
                        <p className="font-display text-base sm:text-lg font-bold text-white truncate">
                          {safeCustomerName}
                        </p>
                        <p className="text-[11px] text-neutral-300 mt-0.5 truncate">
                          Last Login date: {lastLoginLabel}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openAction({ type: 'qr' })}
                        className="w-11 h-11 rounded-full hover:bg-white/10 flex items-center justify-center text-[#F5B316] transition-colors"
                        aria-label="Open GCB-Pay QR"
                        title="GCB-Pay QR"
                      >
                        <QrCode className="w-5 h-5" />
                      </button>
                      {onOpenAdminAccounts && (
                        <button
                          type="button"
                          onClick={onOpenAdminAccounts}
                          className="lg:hidden w-11 h-11 rounded-full hover:bg-white/10 flex items-center justify-center text-[#F5B316] transition-colors"
                          aria-label="Admin Account Management"
                          title="Admin Account Management"
                        >
                          <ShieldCheck className="w-5 h-5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => openAction({ type: 'notifications' })}
                        className="w-11 h-11 rounded-full hover:bg-white/10 flex items-center justify-center text-white transition-colors"
                        aria-label="Notifications"
                      >
                        <Bell className="w-5 h-5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void onLogout()}
                        className="w-11 h-11 rounded-full hover:bg-white/10 flex items-center justify-center text-white transition-colors"
                        aria-label="Log out"
                        title="Log out"
                      >
                        <LogOut className="w-5 h-5" />
                      </button>
                    </div>
                  </div>

                  <div className="mt-5 flex items-center justify-between gap-2">
                    <h1 className="font-display text-sm sm:text-base font-bold text-white">
                      My Accounts
                    </h1>
                    <button
                      type="button"
                      onClick={() => openAction({ type: 'accounts' })}
                      className="min-h-[36px] text-xs sm:text-sm font-medium text-white underline underline-offset-4 hover:text-[#F5B316]"
                    >
                      View Accounts
                    </button>
                  </div>
                </div>

                {/* Overlapping Floating Account Balance Card */}
                <div className="px-4 sm:px-6 -mt-14">
                  <div className="bg-white rounded-2xl shadow-md border border-neutral-100 px-4 py-5 text-center">
                    {activeAccount ? (
                      <>
                        <div className="flex items-center justify-center gap-1.5 sm:gap-2.5 text-xs sm:text-sm text-neutral-800">
                          {accounts.length > 1 && (
                            <button
                              type="button"
                              onClick={() => handleCycleAccount(-1)}
                              className="w-11 h-11 rounded-full hover:bg-neutral-100 flex items-center justify-center text-neutral-600 shrink-0"
                              aria-label="Previous account"
                            >
                              <ChevronLeft className="w-4 h-4" />
                            </button>
                          )}
                          <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5 min-w-0">
                            <span className="font-medium">
                              {activeAccount.accountType}
                            </span>
                            <button
                              type="button"
                              onClick={() => void handleQuickCopyAccountNumber()}
                              title="Tap to copy account number"
                              aria-label={`Copy account number ${activeAccount.accountNumber}`}
                              className="inline-flex items-center gap-1.5 font-mono text-neutral-900 hover:text-[#B45309] min-h-[32px] px-1.5 rounded-lg hover:bg-neutral-100 transition-colors"
                            >
                              <span>{activeAccount.accountNumber}</span>
                              {accountCopied ? (
                                <Check className="w-3.5 h-3.5 text-emerald-700" />
                              ) : (
                                <Copy className="w-3.5 h-3.5 text-neutral-400" />
                              )}
                            </button>
                            {accounts.length > 1 && (
                              <span className="text-[11px] font-mono text-neutral-400 tabular-nums">
                                ({accounts.findIndex((a) => a.id === activeAccount.id) + 1}/{accounts.length})
                              </span>
                            )}
                          </div>
                          {accounts.length > 1 && (
                            <button
                              type="button"
                              onClick={() => handleCycleAccount(1)}
                              className="w-11 h-11 rounded-full hover:bg-neutral-100 flex items-center justify-center text-neutral-600 shrink-0"
                              aria-label="Next account"
                            >
                              <ChevronRight className="w-4 h-4" />
                            </button>
                          )}
                        </div>

                        <div className="mt-2.5 flex items-center justify-center gap-2.5">
                          <span className="font-display text-lg sm:text-xl font-extrabold tracking-tight text-neutral-950 tabular-nums">
                            {balanceHidden
                              ? `${activeAccount.currency === 'GHS' ? 'GHS' : activeAccount.currency} XXXX.XX`
                              : formatMoney(
                                  activeAccount.currency,
                                  activeAccount.balance
                                )}
                          </span>
                          <button
                            type="button"
                            onClick={() => setBalanceHidden((prev) => !prev)}
                            className="w-11 h-11 rounded-full hover:bg-neutral-100 flex items-center justify-center text-neutral-700"
                            aria-label={
                              balanceHidden ? 'Show balance' : 'Hide balance'
                            }
                          >
                            {balanceHidden ? (
                              <EyeOff className="w-5 h-5" />
                            ) : (
                              <Eye className="w-5 h-5" />
                            )}
                          </button>
                        </div>

                        {(() => {
                          const badge = verificationBadgeProps(
                            activeAccount.verificationStatus
                          );
                          const BadgeIcon = badge.Icon;
                          return (
                            <p
                              className={`mt-1 inline-flex items-center justify-center gap-1 text-[11px] font-semibold ${badge.textClass}`}
                            >
                              <BadgeIcon className="w-3.5 h-3.5" />
                              <span>{badge.label}</span>
                            </p>
                          );
                        })()}

                        <div className="mt-4 grid grid-cols-3 gap-2 max-w-[300px] mx-auto">
                          <button
                            type="button"
                            onClick={() =>
                              openAction({
                                type: 'gcb-transfer',
                                initialRail: 'receive',
                              })
                            }
                            className="flex flex-col items-center gap-1.5 group"
                          >
                            <span className="w-12 h-12 rounded-full bg-[#F5B316] group-hover:bg-[#E0A10B] flex items-center justify-center text-neutral-950 shadow-xs transition-colors">
                              <ArrowDownLeft className="w-5 h-5" />
                            </span>
                            <span className="text-xs font-medium text-neutral-800 leading-tight">
                              Deposit /
                              <br />
                              Receive
                            </span>
                          </button>

                          <button
                            type="button"
                            onClick={() => openAction({ type: 'share-details' })}
                            className="flex flex-col items-center gap-1.5 group"
                          >
                            <span className="w-12 h-12 rounded-full bg-[#43525E] group-hover:bg-[#35424D] flex items-center justify-center text-[#F5B316] shadow-xs transition-colors">
                              <Share2 className="w-5 h-5" />
                            </span>
                            <span className="text-xs font-medium text-neutral-800 leading-tight">
                              Share
                              <br />
                              Details
                            </span>
                          </button>

                          <button
                            type="button"
                            onClick={() => openAction({ type: 'last-10' })}
                            className="flex flex-col items-center gap-1.5 group"
                          >
                            <span className="w-12 h-12 rounded-full bg-[#43525E] group-hover:bg-[#35424D] flex items-center justify-center text-[#F5B316] shadow-xs transition-colors">
                              <Receipt className="w-5 h-5" />
                            </span>
                            <span className="text-xs font-medium text-neutral-800 leading-tight">
                              Last 10
                              <br />
                              History
                            </span>
                          </button>
                        </div>
                      </>
                    ) : (
                      <div className="py-2 space-y-3">
                        <p className="text-sm font-bold text-neutral-950">
                          Open Your Free Online Account
                        </p>
                        <p className="text-xs text-neutral-600">
                          Free online accounts require no opening deposit (0.00).
                        </p>
                        <button
                          type="button"
                          onClick={() => openAction({ type: 'open-account' })}
                          className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-[#F5B316] hover:bg-[#E0A10B] text-neutral-950 text-xs font-bold rounded-xl"
                        >
                          <Plus className="w-4 h-4" />
                          <span>Open Free Account (0.00)</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {/* Quick Access Row */}
                <div className="px-4 sm:px-6 mt-6">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-display text-sm sm:text-base font-bold text-neutral-950">
                      Quick Access
                    </h2>
                    <button
                      type="button"
                      onClick={() => setActiveTab('payments')}
                      className="min-h-[36px] text-xs sm:text-sm font-medium text-[#1976D2] underline underline-offset-4"
                    >
                      View All
                    </button>
                  </div>

                  <div className="mt-3 grid grid-cols-4 gap-2 sm:gap-4 text-center">
                    <button
                      type="button"
                      onClick={() =>
                        openAction({ type: 'gcb-transfer', initialRail: 'gcb' })
                      }
                      className="flex flex-col items-center gap-1.5 min-h-[44px] group"
                    >
                      <span className="w-12 h-12 rounded-full bg-[#43525E] group-hover:bg-[#34414B] flex items-center justify-center text-[#F5B316] transition-colors">
                        <ArrowLeftRight className="w-5 h-5" />
                      </span>
                      <span className="text-xs font-medium text-neutral-800 leading-tight">
                        Transfers
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        handleOpenTxPreset({
                          title: 'Pay Bills',
                          subtitle: 'Pay ECG, Ghana Water, or utility bills',
                          direction: 'send',
                          channel: 'GCB Instant',
                          defaultCounterparty: 'ECG Prepaid',
                          counterpartyLabel: 'Biller Name',
                          counterpartyPlaceholder: 'e.g. ECG / Ghana Water',
                          defaultNote: 'Bill payment',
                        })
                      }
                      className="flex flex-col items-center gap-1.5 min-h-[44px] group"
                    >
                      <span className="w-12 h-12 rounded-full bg-[#43525E] group-hover:bg-[#34414B] flex items-center justify-center text-[#F5B316] transition-colors">
                        <Receipt className="w-5 h-5" />
                      </span>
                      <span className="text-xs font-medium text-neutral-800 leading-tight">
                        Pay
                        <br />
                        Bills
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        handleOpenTxPreset({
                          title: 'Buy Airtime',
                          subtitle: 'Top up airtime on any Ghana network',
                          direction: 'send',
                          channel: 'GCB Instant',
                          defaultCounterparty: 'MTN Airtime Top-up',
                          counterpartyLabel: 'Mobile Number / Network',
                          counterpartyPlaceholder: 'e.g. MTN 024 000 0000',
                          defaultNote: 'Airtime purchase',
                        })
                      }
                      className="flex flex-col items-center gap-1.5 min-h-[44px] group"
                    >
                      <span className="w-12 h-12 rounded-full bg-[#43525E] group-hover:bg-[#34414B] flex items-center justify-center text-[#F5B316] transition-colors">
                        <Smartphone className="w-5 h-5" />
                      </span>
                      <span className="text-xs font-medium text-neutral-800 leading-tight">
                        Buy
                        <br />
                        Airtime
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => openAction({ type: 'momo-hub' })}
                      className="flex flex-col items-center gap-1.5 min-h-[44px] group"
                    >
                      <span className="w-12 h-12 rounded-full bg-[#43525E] group-hover:bg-[#34414B] flex items-center justify-center text-[#F5B316] transition-colors">
                        <Wallet className="w-5 h-5" />
                      </span>
                      <span className="text-xs font-medium text-neutral-800 leading-tight">
                        Mobile
                        <br />
                        Money
                      </span>
                    </button>
                  </div>
                </div>

                {/* Recent Activities | GCB Flash Segmented Toggle */}
                <div className="px-4 sm:px-6 mt-6">
                  <div className="flex items-center gap-2">
                    <div className="flex-1 grid grid-cols-2 p-1 rounded-full bg-[#5D6A75]/25">
                      <button
                        type="button"
                        onClick={() => setHomeFeedTab('recent')}
                        className={`min-h-[40px] rounded-full text-xs sm:text-sm font-semibold transition-colors ${
                          homeFeedTab === 'recent'
                            ? 'bg-[#43525E] text-white shadow-xs'
                            : 'text-[#43525E] hover:text-neutral-950'
                        }`}
                      >
                        Recent Activities
                      </button>
                      <button
                        type="button"
                        onClick={() => setHomeFeedTab('flash')}
                        className={`min-h-[40px] rounded-full text-xs sm:text-sm font-semibold transition-colors ${
                          homeFeedTab === 'flash'
                            ? 'bg-[#43525E] text-white shadow-xs'
                            : 'text-[#43525E] hover:text-neutral-950'
                        }`}
                      >
                        GCB Flash
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => setActivityExpanded((prev) => !prev)}
                      className="w-11 h-11 rounded-full hover:bg-neutral-100 flex items-center justify-center text-[#1976D2]"
                      aria-label="Toggle activity list"
                    >
                      <ChevronDown
                        className={`w-5 h-5 transition-transform ${
                          activityExpanded ? '' : '-rotate-90'
                        }`}
                      />
                    </button>
                  </div>

                  {activityExpanded && (
                    <div className="mt-3">
                      {homeFeedTab === 'recent' ? (
                        accountTransactions.length === 0 ? (
                          <div className="p-4 rounded-xl bg-neutral-50 border border-neutral-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <p className="text-xs text-neutral-600">
                              No transactions yet on this free 0.00 account. Add funds anytime using Receive / Deposit.
                            </p>
                            <button
                              type="button"
                              onClick={() =>
                                openAction({
                                  type: 'gcb-transfer',
                                  initialRail: 'receive',
                                })
                              }
                              className="min-h-[40px] px-3.5 py-2 bg-[#F5B316] text-neutral-950 text-xs font-bold rounded-xl shrink-0"
                            >
                              Receive / Deposit
                            </button>
                          </div>
                        ) : (
                          <div className="divide-y divide-neutral-100">
                            {accountTransactions.slice(0, 6).map((txn) => {
                              const isSend = txn.direction === 'send';
                              const txnStatus = txn.status ?? 'completed';
                              return (
                                <button
                                  key={txn.id}
                                  type="button"
                                  onClick={() => setDetailTxn(txn)}
                                  className="w-full text-left py-3 px-1 flex items-center justify-between gap-3 hover:bg-neutral-50 rounded-xl transition-colors"
                                >
                                  <div className="flex items-center gap-3 min-w-0">
                                    <span className="w-9 h-9 rounded-full bg-[#E0F2FE] flex items-center justify-center text-[#0369A1] shrink-0">
                                      {isSend ? (
                                        <ArrowUpRight className="w-4 h-4" />
                                      ) : (
                                        <ArrowDownLeft className="w-4 h-4" />
                                      )}
                                    </span>
                                    <div className="min-w-0">
                                      <p className="text-xs sm:text-sm font-medium text-neutral-900 truncate">
                                        {txn.counterparty}
                                      </p>
                                      <p className="text-[11px] text-neutral-500 truncate">
                                        {txn.transferType || txn.channel}
                                        {txn.recipientBank
                                          ? ` · ${txn.recipientBank}`
                                          : ''}
                                        {txnStatus === 'pending' && (
                                          <span className="ml-1 font-bold text-amber-700">
                                            · Pending
                                          </span>
                                        )}
                                        {txnStatus === 'cancelled' && (
                                          <span className="ml-1 font-bold text-red-700">
                                            · Refunded
                                          </span>
                                        )}
                                      </p>
                                    </div>
                                  </div>

                                  <span
                                    className={`font-mono text-xs sm:text-sm font-semibold tabular-nums shrink-0 ${
                                      txnStatus === 'pending'
                                        ? 'text-amber-700'
                                        : isSend
                                        ? 'text-neutral-950'
                                        : 'text-emerald-700'
                                    }`}
                                  >
                                    {isSend ? '-' : '+'}{' '}
                                    {formatMoney(txn.currency, txn.amount)}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        )
                      ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <button
                            type="button"
                            onClick={() => openAction({ type: 'open-account' })}
                            className="p-3.5 rounded-xl bg-neutral-50 hover:bg-neutral-100 border border-neutral-200 text-left"
                          >
                            <p className="text-xs font-bold text-neutral-950">
                              Open Free Online Account
                            </p>
                            <p className="text-[11px] text-neutral-600 mt-0.5">
                              Zero opening balance required (0.00)
                            </p>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              openAction({
                                type: 'gcb-transfer',
                                initialRail: 'gcb',
                              })
                            }
                            className="p-3.5 rounded-xl bg-neutral-50 hover:bg-neutral-100 border border-neutral-200 text-left"
                          >
                            <p className="text-xs font-bold text-neutral-950">
                              Send &amp; Transfer Hub
                            </p>
                            <p className="text-[11px] text-neutral-600 mt-0.5">
                              GCB, MoMo, Other Banks &amp; SWIFT
                            </p>
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* ==================== TAB 2: PAYMENTS ==================== */}
            {activeTab === 'payments' && (
              <div>
                <div className="bg-gradient-to-b from-[#43525E] to-[#3B4954] text-white px-5 pt-7 pb-10 relative overflow-hidden">
                  <div className="absolute right-3 top-2">
                    <GcbHeaderWatermark />
                  </div>
                  <h1 className="font-display text-lg font-medium text-center">
                    Payments
                  </h1>
                </div>

                <div className="bg-white rounded-t-[24px] -mt-5 relative z-10 px-4 sm:px-5 pt-4 divide-y divide-neutral-100">
                  {paymentsMenu.map((item) => {
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={item.onClick}
                        className="w-full min-h-[64px] py-3.5 flex items-center justify-between gap-3 text-left hover:bg-neutral-50 rounded-xl px-1.5 transition-colors"
                      >
                        <div className="flex items-center gap-3.5 min-w-0">
                          <span
                            className={`w-10 h-10 rounded-full ${item.bg} ${item.fg} flex items-center justify-center shrink-0`}
                          >
                            <Icon className="w-5 h-5" />
                          </span>
                          <div className="min-w-0">
                            <p className="text-sm sm:text-base font-semibold text-neutral-950 truncate">
                              {item.title}
                            </p>
                            <p className="text-xs text-neutral-500 truncate">
                              {item.subtitle}
                            </p>
                          </div>
                        </div>
                        <ChevronRight className="w-5 h-5 text-neutral-600 shrink-0" />
                      </button>
                    );
                  })}

                  <button
                    type="button"
                    onClick={() =>
                      openAction({ type: 'gcb-transfer', initialRail: 'receive' })
                    }
                    className="w-full min-h-[64px] py-3.5 flex items-center justify-between gap-3 text-left hover:bg-neutral-50 rounded-xl px-1.5 transition-colors"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <span className="w-10 h-10 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                        <ArrowDownLeft className="w-5 h-5" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm sm:text-base font-semibold text-neutral-950 truncate">
                          Receive / Deposit Funds
                        </p>
                        <p className="text-xs text-neutral-500 truncate">
                          Credit your free online account balance
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="w-5 h-5 text-neutral-600 shrink-0" />
                  </button>
                </div>
              </div>
            )}

            {/* ==================== TAB 3: CARDS ==================== */}
            {activeTab === 'cards' && (
              <div>
                <div className="bg-gradient-to-b from-[#43525E] to-[#3B4954] text-white px-5 pt-7 pb-10 relative overflow-hidden">
                  <div className="absolute right-3 top-2">
                    <GcbHeaderWatermark />
                  </div>
                  <h1 className="font-display text-lg font-medium text-center">
                    Cards
                  </h1>
                </div>

                <div className="bg-white rounded-t-[24px] -mt-5 relative z-10 px-4 sm:px-5 pt-4 divide-y divide-neutral-100">
                  {cardsMenu.map((card) => {
                    const Icon = card.icon;
                    return (
                      <button
                        key={card.id}
                        type="button"
                        onClick={() =>
                          openAction({ type: 'card', cardKind: card.id })
                        }
                        className="w-full min-h-[68px] py-4 flex items-center justify-between gap-3 text-left hover:bg-neutral-50 rounded-xl px-1.5 transition-colors"
                      >
                        <div className="flex items-center gap-3.5 min-w-0">
                          <span
                            className={`w-10 h-10 rounded-full ${card.bg} ${card.fg} flex items-center justify-center shrink-0`}
                          >
                            <Icon className="w-5 h-5" />
                          </span>
                          <div className="min-w-0">
                            <p className="text-sm sm:text-base font-semibold text-neutral-950 truncate">
                              {card.title}
                            </p>
                            <p className="text-xs text-neutral-500 leading-snug">
                              {card.subtitle}
                            </p>
                          </div>
                        </div>
                        <ChevronRight className="w-5 h-5 text-neutral-600 shrink-0" />
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* ==================== TAB 4: HELP ==================== */}
            {activeTab === 'help' && (
              <div>
                <div className="bg-gradient-to-b from-[#43525E] to-[#3B4954] text-white px-5 pt-7 pb-10 relative overflow-hidden">
                  <div className="absolute right-3 top-2">
                    <GcbHeaderWatermark />
                  </div>
                  <h1 className="font-display text-lg font-medium text-center">
                    Help
                  </h1>
                </div>

                <div className="bg-white rounded-t-[24px] -mt-5 relative z-10 px-4 sm:px-5 pt-5 space-y-4">
                  <div className="flex items-center gap-3">
                    <HelpSupportAvatar />
                    <div className="flex-1 bg-[#FDF7E7] rounded-2xl px-4 py-3.5 border border-[#F5E6C4] relative">
                      <p className="font-display text-sm sm:text-base font-bold text-neutral-950">
                        Hi {safeCustomerName}!
                      </p>
                      <p className="text-xs sm:text-sm text-neutral-700 mt-0.5">
                        How can we help?
                      </p>
                    </div>
                  </div>

                  <div className="space-y-3 pt-1">
                    <button
                      type="button"
                      onClick={() =>
                        openAction({ type: 'help', helpId: 'contact' })
                      }
                      className="w-full min-h-[68px] p-4 bg-white hover:bg-neutral-50 rounded-2xl border border-neutral-100 shadow-sm flex items-center justify-between gap-3 text-left transition-colors"
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <span className="w-10 h-10 rounded-full bg-[#FEF3C7] text-[#B45309] flex items-center justify-center shrink-0">
                          <Headphones className="w-5 h-5" />
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm sm:text-base font-semibold text-neutral-950">
                            Contact Us
                          </p>
                          <p className="text-xs text-neutral-500">
                            Reach us on your preferred medium
                          </p>
                        </div>
                      </div>
                      <ChevronRight className="w-5 h-5 text-neutral-600 shrink-0" />
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        openAction({ type: 'help', helpId: 'forex' })
                      }
                      className="w-full min-h-[68px] p-4 bg-white hover:bg-neutral-50 rounded-2xl border border-neutral-100 shadow-sm flex items-center justify-between gap-3 text-left transition-colors"
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <span className="w-10 h-10 rounded-full bg-[#FFEDD5] text-[#C2410C] flex items-center justify-center shrink-0">
                          <Globe className="w-5 h-5" />
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm sm:text-base font-semibold text-neutral-950">
                            Forex Rates
                          </p>
                          <p className="text-xs text-neutral-500">
                            View today&apos;s forex rates
                          </p>
                        </div>
                      </div>
                      <ChevronRight className="w-5 h-5 text-neutral-600 shrink-0" />
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        openAction({ type: 'help', helpId: 'faqs' })
                      }
                      className="w-full min-h-[68px] p-4 bg-white hover:bg-neutral-50 rounded-2xl border border-neutral-100 shadow-sm flex items-center justify-between gap-3 text-left transition-colors"
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <span className="w-10 h-10 rounded-full bg-[#E2E8F0] text-[#334155] flex items-center justify-center shrink-0">
                          <HelpCircle className="w-5 h-5" />
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm sm:text-base font-semibold text-neutral-950">
                            Frequently Asked Questions (FAQs)
                          </p>
                          <p className="text-xs text-neutral-500">
                            Your typical questions with answers
                          </p>
                        </div>
                      </div>
                      <ChevronRight className="w-5 h-5 text-neutral-600 shrink-0" />
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        openAction({ type: 'help', helpId: 'locate' })
                      }
                      className="w-full min-h-[68px] p-4 bg-white hover:bg-neutral-50 rounded-2xl border border-neutral-100 shadow-sm flex items-center justify-between gap-3 text-left transition-colors"
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <span className="w-10 h-10 rounded-full bg-[#E0F2FE] text-[#0369A1] flex items-center justify-center shrink-0">
                          <MapPin className="w-5 h-5" />
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm sm:text-base font-semibold text-neutral-950">
                            Locate Us
                          </p>
                          <p className="text-xs text-neutral-500">
                            Locate our branches, ATMs and G-Money agents.
                          </p>
                        </div>
                      </div>
                      <ChevronRight className="w-5 h-5 text-neutral-600 shrink-0" />
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* ==================== TAB 5: MORE SERVICES ==================== */}
            {activeTab === 'more' && (
              <div>
                <div className="bg-gradient-to-b from-[#43525E] to-[#3B4954] text-white px-5 pt-7 pb-10 relative overflow-hidden">
                  <div className="absolute right-3 top-2">
                    <GcbHeaderWatermark />
                  </div>
                  <h1 className="font-display text-lg font-medium text-center">
                    More Services
                  </h1>
                </div>

                <div className="bg-white rounded-t-[24px] -mt-5 relative z-10 px-4 sm:px-5 pt-4 divide-y divide-neutral-100">
                  {moreMenu.map((item) => {
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() =>
                          openAction({ type: 'more', moreId: item.id })
                        }
                        className="w-full min-h-[64px] py-3.5 flex items-center justify-between gap-3 text-left hover:bg-neutral-50 rounded-xl px-1.5 transition-colors"
                      >
                        <div className="flex items-center gap-3.5 min-w-0">
                          <span
                            className={`w-10 h-10 rounded-full ${item.bg} ${item.fg} flex items-center justify-center shrink-0`}
                          >
                            <Icon className="w-5 h-5" />
                          </span>
                          <div className="min-w-0">
                            <p className="text-sm sm:text-base font-semibold text-neutral-950 truncate">
                              {item.title}
                            </p>
                            <p className="text-xs text-neutral-500 truncate">
                              {item.subtitle}
                            </p>
                          </div>
                        </div>
                        <ChevronRight className="w-5 h-5 text-neutral-600 shrink-0" />
                      </button>
                    );
                  })}

                  <div className="pt-4 pb-2 flex flex-col sm:flex-row gap-2.5">
                    <button
                      type="button"
                      onClick={() => openAction({ type: 'open-account' })}
                      className="min-h-[44px] flex-1 px-4 py-2.5 bg-[#F5B316] hover:bg-[#E0A10B] text-neutral-950 text-xs font-bold rounded-xl"
                    >
                      Open Free Account (0.00)
                    </button>
                    {onOpenAdminAccounts && (
                      <button
                        type="button"
                        onClick={onOpenAdminAccounts}
                        className="min-h-[44px] flex-1 px-4 py-2.5 bg-[#43525E] hover:bg-[#34414B] text-white text-xs font-semibold rounded-xl"
                      >
                        Admin Account Manager
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={onExitToWebsite}
                      className="min-h-[44px] flex-1 px-4 py-2.5 bg-neutral-100 hover:bg-neutral-200 text-neutral-900 text-xs font-semibold rounded-xl"
                    >
                      Public GCB Site
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Clean 5-Tab Bottom Navigation (Zero Overlap on All Viewports) */}
          <nav
            aria-label="Mobile banking navigation"
            className="fixed lg:sticky bottom-0 left-0 right-0 z-30 bg-white border-t border-neutral-200 px-1.5 h-16 grid grid-cols-5 items-center"
          >
            {(
              [
                { id: 'home', label: 'Home', icon: Home },
                { id: 'payments', label: 'Payments', icon: ArrowLeftRight },
                { id: 'cards', label: 'Cards', icon: CreditCard },
                { id: 'help', label: 'Help', icon: HelpCircle },
                { id: 'more', label: 'More', icon: LayoutGrid },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`relative min-h-[48px] flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${
                    isActive
                      ? 'text-neutral-950 font-bold'
                      : 'text-neutral-500 hover:text-neutral-800'
                  }`}
                >
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute top-0 left-1/2 -translate-x-1/2 w-8 h-0.5 rounded-full bg-[#F5B316]"
                    />
                  )}
                  <Icon
                    className={`w-5 h-5 ${
                      isActive ? 'text-neutral-950' : 'text-neutral-500'
                    }`}
                  />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Right Companion Workbench (Desktop Always Visible) */}
        <aside className="hidden lg:block lg:col-span-5 bg-white rounded-3xl border border-neutral-200 shadow-sm overflow-hidden sticky top-6">
          {renderActiveSubpageContent(true)}
          <div className="px-6 py-4 border-t border-neutral-100 flex items-start gap-2 text-[11px] text-neutral-500">
            <ShieldCheck className="w-4 h-4 text-[#D97706] shrink-0 mt-0.5" />
            <span>
              GCB Mobile Banking · Zero-deposit online accounts with instant transfers, MoMo, cards &amp; bill payments.
            </span>
          </div>
        </aside>
      </div>

      {/* Mobile Full Subpage Overlay matching attached screenshots */}
      {mobileSubpageOpen && workbench.type !== 'none' && (
        <div
          className="lg:hidden fixed inset-0 z-50 bg-white overflow-y-auto flex flex-col"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile banking transaction view"
        >
          {renderActiveSubpageContent(false)}
        </div>
      )}

      <TransactionDetailModal
        transaction={detailTxn}
        accountNumber={
          detailTxn
            ? accounts.find((a) => a.id === detailTxn.accountId)?.accountNumber
            : undefined
        }
        customerName={safeCustomerName}
        onClose={() => setDetailTxn(null)}
        onRepeatTransfer={(txn) => {
          setDetailTxn(null);
          if (txn.accountId) {
            setTxAccountId(txn.accountId);
            setSelectedAccountId(txn.accountId);
          }
          const ch = txn.channel;
          const tType = (txn.transferType || '').toLowerCase();
          let rail: TransferRail = 'gcb';
          if (txn.direction === 'receive') rail = 'receive';
          else if (tType.includes('own')) rail = 'own';
          else if (ch === 'G-Money' || tType.includes('mobile money')) rail = 'momo';
          else if (tType.includes('other local') || tType.includes('gip'))
            rail = 'local_bank';
          else if (ch === 'PAPSS Cross-Border' || ch === 'SWIFT Wire')
            rail = 'international';

          openAction({
            type: 'gcb-transfer',
            initialRail: rail,
            prefillRecipient: {
              name: txn.counterparty,
              accountNumber: txn.recipientAccount || '',
              bankName: txn.recipientBank || '',
              routingCode: txn.routingCode || '',
            },
          });
        }}
      />
    </div>
  );
}
