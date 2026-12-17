import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowDownLeft,
  ArrowLeft,
  ArrowLeftRight,
  ArrowRight,
  BadgeCheck,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Copy,
  Globe,
  Landmark,
  Printer,
  RotateCcw,
  ShieldCheck,
  Smartphone,
  UserPlus,
  Users,
  Wallet,
} from 'lucide-react';
import {
  CURRENCY_SYMBOL,
  ExecuteTransactionInput,
  GcbAccountLookupResult,
  GcbTransferInput,
  SandboxAccount,
  SandboxChannel,
  SandboxCurrency,
  SandboxTransaction,
} from '../hooks/useBankingSandbox';
import {
  isValidWalletPhone,
  MAX_ACCOUNT_BALANCE,
  MAX_TRANSACTION_AMOUNT,
  normalizeAccountNumber,
  normalizeWalletPhone,
  round2,
} from '../utils/transactionEngine';

export type TransferRail =
  | 'gcb'
  | 'own'
  | 'momo'
  | 'local_bank'
  | 'international'
  | 'receive';

export interface SavedTransferBeneficiary {
  id: string;
  rail: Exclude<TransferRail, 'own' | 'receive'>;
  name: string;
  accountNumber: string;
  bankName: string;
  routingCode?: string;
}

interface TransferSystemProps {
  variant?: 'mobile' | 'web';
  accounts: SandboxAccount[];
  selectedAccountId: string;
  onSelectAccountId: (id: string) => void;
  customerName?: string;
  customerPhone?: string;
  momoPaused?: boolean;
  momoPauseReason?: string;
  initialRail?: TransferRail;
  initialMomoMode?: 'self' | 'other';
  prefillRecipient?: {
    name?: string;
    accountNumber?: string;
    bankName?: string;
    routingCode?: string;
    amount?: number;
    note?: string;
  } | null;
  onLookupGcbAccount: (
    accountNumber: string
  ) => Promise<GcbAccountLookupResult | null>;
  onExecuteGcbTransfer: (input: GcbTransferInput) => Promise<SandboxTransaction>;
  onExecuteTransaction: (
    input: ExecuteTransactionInput
  ) => Promise<SandboxTransaction>;
  onNeedAccount?: () => void;
  onOpenReceiptModal?: (txn: SandboxTransaction) => void;
  onDone?: () => void;
}

const BENEFICIARIES_STORAGE_KEY = 'gcb_saved_beneficiaries_v2';

const DEFAULT_SAVED_BENEFICIARIES: SavedTransferBeneficiary[] = [];

const GHANA_LOCAL_BANKS = [
  { name: 'Ecobank Ghana', sortCode: '130100' },
  { name: 'Stanbic Bank Ghana', sortCode: '190100' },
  { name: 'Absa Bank Ghana', sortCode: '030100' },
  { name: 'Fidelity Bank Ghana', sortCode: '240100' },
  { name: 'CalBank PLC', sortCode: '140100' },
  { name: 'Zenith Bank Ghana', sortCode: '120100' },
  { name: 'Access Bank Ghana', sortCode: '280100' },
  { name: 'Republic Bank Ghana', sortCode: '110100' },
  { name: 'UBA Ghana', sortCode: '060100' },
  { name: 'Consolidated Bank Ghana (CBG)', sortCode: '340100' },
];

const MOMO_PROVIDERS = [
  { name: 'MTN Mobile Money', code: 'MTN-MOMO', fee: 1.0 },
  { name: 'Telecel Cash', code: 'TELECEL', fee: 1.0 },
  { name: 'AT Money', code: 'AT-MONEY', fee: 1.0 },
  { name: 'G-Money Wallet', code: 'G-MONEY', fee: 0.0 },
];

const RECEIVE_SOURCES = [
  { label: 'Mobile Money Cash-In', channel: 'Account Deposit' as SandboxChannel },
  { label: 'WorldRemit / Remitly', channel: 'WorldRemit / Remitly' as SandboxChannel },
  { label: 'Salary / Employer Credit', channel: 'Account Deposit' as SandboxChannel },
  { label: 'Inward SWIFT Wire', channel: 'SWIFT Wire' as SandboxChannel },
  { label: 'PAPSS Cross-Border Inward', channel: 'PAPSS Cross-Border' as SandboxChannel },
];

const TRANSFER_PURPOSES = [
  'Family & Personal Support',
  'Bills & Rent',
  'Trade & Supplier Payment',
  'Tuition & Education',
  'Savings & Investment',
];

const QUICK_AMOUNTS = [50, 100, 250, 500, 1000];

const RAIL_META: Array<{
  id: TransferRail;
  label: string;
  shortDesc: string;
  eta: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    id: 'gcb',
    label: 'GCB to GCB',
    shortDesc: 'Instant · Free',
    eta: 'Instant (< 10s)',
    icon: ArrowLeftRight,
  },
  {
    id: 'own',
    label: 'Own Account',
    shortDesc: 'Between my accounts',
    eta: 'Instant (< 5s)',
    icon: RotateCcw,
  },
  {
    id: 'momo',
    label: 'Mobile Money',
    shortDesc: 'MTN · Telecel · G-Money',
    eta: 'Instant (24/7)',
    icon: Smartphone,
  },
  {
    id: 'local_bank',
    label: 'Other Banks',
    shortDesc: 'GhIPSS GIP Instant',
    eta: 'Instant (GhIPSS GIP)',
    icon: Landmark,
  },
  {
    id: 'international',
    label: 'International',
    shortDesc: 'PAPSS & SWIFT Wire',
    eta: 'Instant – 3 Days',
    icon: Globe,
  },
  {
    id: 'receive',
    label: 'Receive / Deposit',
    shortDesc: 'Credit my account',
    eta: 'Instant Credit',
    icon: ArrowDownLeft,
  },
];

function formatMoney(currency: SandboxCurrency, amount: number): string {
  const symbol = currency === 'GHS' ? 'GHS' : CURRENCY_SYMBOL[currency];
  return `${symbol} ${amount.toLocaleString('en-GH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function loadSavedBeneficiaries(): SavedTransferBeneficiary[] {
  try {
    const raw = localStorage.getItem(BENEFICIARIES_STORAGE_KEY);
    if (!raw) return DEFAULT_SAVED_BENEFICIARIES;
    const parsed = JSON.parse(raw) as SavedTransferBeneficiary[];
    return Array.isArray(parsed) && parsed.length > 0
      ? parsed
      : DEFAULT_SAVED_BENEFICIARIES;
  } catch {
    return DEFAULT_SAVED_BENEFICIARIES;
  }
}

export function TransferSystem({
  variant = 'web',
  accounts,
  selectedAccountId,
  onSelectAccountId,
  customerName = 'GCB Customer',
  customerPhone,
  momoPaused = false,
  momoPauseReason = '',
  initialRail = 'gcb',
  initialMomoMode = 'other',
  prefillRecipient = null,
  onLookupGcbAccount,
  onExecuteGcbTransfer,
  onExecuteTransaction,
  onNeedAccount,
  onOpenReceiptModal,
  onDone,
}: TransferSystemProps) {
  const [stage, setStage] = useState<'form' | 'review' | 'receipt'>('form');
  const [rail, setRail] = useState<TransferRail>(initialRail);
  const [accountDropdownOpen, setAccountDropdownOpen] = useState(false);

  // Saved beneficiaries
  const [beneficiaries, setBeneficiaries] = useState<SavedTransferBeneficiary[]>(
    () => loadSavedBeneficiaries()
  );
  const [saveBeneficiary, setSaveBeneficiary] = useState(true);

  // GCB-to-GCB fields
  const [gcbTargetNumber, setGcbTargetNumber] = useState('');
  const [gcbLookupBusy, setGcbLookupBusy] = useState(false);
  const [gcbLookupResult, setGcbLookupResult] =
    useState<GcbAccountLookupResult | null>(null);
  const [gcbLookupError, setGcbLookupError] = useState<string | null>(null);

  // Own account target
  const [ownTargetId, setOwnTargetId] = useState('');

  // Mobile money fields
  const [momoMode, setMomoMode] = useState<'self' | 'other'>(initialMomoMode);
  const [momoProvider, setMomoProvider] = useState(MOMO_PROVIDERS[0].name);
  const [momoPhone, setMomoPhone] = useState('');
  const [momoName, setMomoName] = useState('');

  // Local Ghana Bank (GhIPSS GIP) fields
  const [localBankName, setLocalBankName] = useState(GHANA_LOCAL_BANKS[0].name);
  const [localBankAccount, setLocalBankAccount] = useState('');
  const [localBankHolder, setLocalBankHolder] = useState('');
  const [localBankSpeed, setLocalBankSpeed] = useState<'gip' | 'ach'>('gip');

  // International (PAPSS / SWIFT) fields
  const [intlCorridor, setIntlCorridor] = useState<'PAPSS' | 'SWIFT'>('PAPSS');
  const [intlBankName, setIntlBankName] = useState('');
  const [intlSwiftCode, setIntlSwiftCode] = useState('');
  const [intlAccountIban, setIntlAccountIban] = useState('');
  const [intlHolderName, setIntlHolderName] = useState('');
  const [intlCountry, setIntlCountry] = useState('Nigeria / West Africa');

  // Receive / Deposit fields
  const [receiveSource, setReceiveSource] = useState(RECEIVE_SOURCES[0].label);
  const [receiveSenderName, setReceiveSenderName] = useState('Mobile Money Wallet');
  const [receiveRefAccount, setReceiveRefAccount] = useState('');

  // Common Payment Fields
  const [amountInput, setAmountInput] = useState('100');
  const [purpose, setPurpose] = useState(TRANSFER_PURPOSES[0]);
  const [narration, setNarration] = useState('');
  const [confirmedReview, setConfirmedReview] = useState(false);

  // Execution state
  const [reviewing, setReviewing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [receiptTxn, setReceiptTxn] = useState<SandboxTransaction | null>(null);
  const [copiedReceipt, setCopiedReceipt] = useState(false);

  const sourceAccount =
    accounts.find((a) => a.id === selectedAccountId) ?? accounts[0] ?? null;

  const matchingOwnTargets = useMemo(() => {
    if (!sourceAccount) return [];
    return accounts.filter(
      (a) => a.id !== sourceAccount.id && a.currency === sourceAccount.currency
    );
  }, [accounts, sourceAccount]);

  useEffect(() => {
    try {
      localStorage.setItem(BENEFICIARIES_STORAGE_KEY, JSON.stringify(beneficiaries));
    } catch {
      // Ignore storage errors
    }
  }, [beneficiaries]);

  useEffect(() => {
    setRail(initialRail);
    setStage('form');
    setErrorMsg(null);
    setConfirmedReview(false);
  }, [initialRail]);

  useEffect(() => {
    setMomoMode(initialMomoMode);
  }, [initialMomoMode]);

  useEffect(() => {
    if (rail === 'momo' && momoMode === 'self' && customerPhone) {
      setMomoPhone((prev) => (prev.trim() ? prev : customerPhone));
    }
  }, [rail, momoMode, customerPhone]);

  useEffect(() => {
    if (!prefillRecipient) return;
    if (typeof prefillRecipient.amount === 'number' && prefillRecipient.amount > 0) {
      setAmountInput(prefillRecipient.amount.toFixed(2));
    }
    if (typeof prefillRecipient.note === 'string' && prefillRecipient.note.trim()) {
      setNarration(prefillRecipient.note.trim().slice(0, 100));
    }
    if (initialRail === 'momo') {
      setMomoMode('other');
      setMomoName(prefillRecipient.name ?? '');
      setMomoPhone(prefillRecipient.accountNumber ?? '');
      if (prefillRecipient.bankName) {
        setMomoProvider(prefillRecipient.bankName);
      }
    } else if (initialRail === 'gcb') {
      const accNum = prefillRecipient.accountNumber ?? '';
      setGcbTargetNumber(accNum);
      setGcbLookupResult(null);
      if (accNum.trim()) {
        void onLookupGcbAccount(accNum.trim()).then((res) => {
          if (res) setGcbLookupResult(res);
        });
      }
    } else if (initialRail === 'local_bank') {
      setLocalBankHolder(prefillRecipient.name ?? '');
      setLocalBankAccount(prefillRecipient.accountNumber ?? '');
      if (prefillRecipient.bankName) {
        setLocalBankName(prefillRecipient.bankName);
      }
    } else if (initialRail === 'international') {
      setIntlHolderName(prefillRecipient.name ?? '');
      setIntlAccountIban(prefillRecipient.accountNumber ?? '');
      setIntlBankName(prefillRecipient.bankName ?? '');
      setIntlSwiftCode(prefillRecipient.routingCode ?? '');
    } else if (initialRail === 'receive') {
      if (prefillRecipient.name) setReceiveSenderName(prefillRecipient.name);
      if (prefillRecipient.accountNumber) {
        setReceiveRefAccount(prefillRecipient.accountNumber);
      }
      if (
        prefillRecipient.bankName &&
        RECEIVE_SOURCES.some((s) => s.label === prefillRecipient.bankName)
      ) {
        setReceiveSource(prefillRecipient.bankName);
      }
    }
  }, [prefillRecipient, initialRail, onLookupGcbAccount]);

  useEffect(() => {
    if (
      matchingOwnTargets.length > 0 &&
      !matchingOwnTargets.some((a) => a.id === ownTargetId)
    ) {
      setOwnTargetId(matchingOwnTargets[0].id);
    } else if (matchingOwnTargets.length === 0) {
      setOwnTargetId('');
    }
  }, [matchingOwnTargets, ownTargetId]);

  const parsedAmount = useMemo(() => {
    const n = Number.parseFloat(amountInput);
    return Number.isFinite(n) && n > 0 ? round2(n) : 0;
  }, [amountInput]);

  const activeFee = useMemo(() => {
    if (rail === 'gcb' || rail === 'own' || rail === 'receive') return 0;
    if (rail === 'momo') {
      const found = MOMO_PROVIDERS.find((p) => p.name === momoProvider);
      return found?.fee ?? 1.0;
    }
    if (rail === 'local_bank') {
      return localBankSpeed === 'gip' ? 2.5 : 0;
    }
    if (rail === 'international') {
      return intlCorridor === 'PAPSS' ? 5.0 : 15.0;
    }
    return 0;
  }, [rail, momoProvider, localBankSpeed, intlCorridor]);

  const totalDebit =
    rail === 'receive' ? parsedAmount : round2(parsedAmount + activeFee);

  const remainingBalance = useMemo(() => {
    if (!sourceAccount) return 0;
    if (rail === 'receive') return round2(sourceAccount.balance + parsedAmount);
    return round2(sourceAccount.balance - totalDebit);
  }, [sourceAccount, rail, parsedAmount, totalDebit]);

  const handleLookupGcb = async (overrideNumber?: string) => {
    const queryNum = (overrideNumber ?? gcbTargetNumber).trim();
    setGcbLookupError(null);
    setGcbLookupResult(null);
    if (!queryNum) {
      setGcbLookupError('Enter a 13-digit GCB account number.');
      return;
    }
    setGcbLookupBusy(true);
    try {
      const result = await onLookupGcbAccount(queryNum);
      if (!result) {
        setGcbLookupError(
          'Account not found in the GCB directory. Check the digits or pick one of your accounts below.'
        );
      } else {
        setGcbLookupResult(result);
      }
    } catch (err) {
      setGcbLookupError(
        err instanceof Error ? err.message : 'Unable to look up GCB account.'
      );
    } finally {
      setGcbLookupBusy(false);
    }
  };

  const applySavedBeneficiary = (ben: SavedTransferBeneficiary) => {
    setRail(ben.rail);
    setErrorMsg(null);
    setStage('form');
    if (ben.rail === 'gcb') {
      setGcbTargetNumber(ben.accountNumber);
      void handleLookupGcb(ben.accountNumber);
    } else if (ben.rail === 'momo') {
      setMomoMode('other');
      setMomoName(ben.name);
      setMomoPhone(ben.accountNumber);
      setMomoProvider(ben.bankName);
    } else if (ben.rail === 'local_bank') {
      setLocalBankHolder(ben.name);
      setLocalBankAccount(ben.accountNumber);
      setLocalBankName(ben.bankName);
    } else if (ben.rail === 'international') {
      setIntlHolderName(ben.name);
      setIntlAccountIban(ben.accountNumber);
      setIntlBankName(ben.bankName);
      setIntlSwiftCode(ben.routingCode ?? '');
    }
  };

  const buildReviewSummary = (
    resolvedGcbLookup: GcbAccountLookupResult | null = gcbLookupResult
  ) => {
    if (!sourceAccount) {
      throw new Error('Select or open a GCB account first.');
    }
    if (rail !== 'receive' && sourceAccount.verificationStatus === 'rejected') {
      throw new Error(
        'This account verification was restricted by Admin and cannot send transfers.'
      );
    }
    if (parsedAmount <= 0 || parsedAmount > MAX_TRANSACTION_AMOUNT) {
      throw new Error('Enter a valid amount between 0.01 and 1,000,000.');
    }
    if (rail === 'receive' && remainingBalance > MAX_ACCOUNT_BALANCE) {
      throw new Error(
        'This deposit would exceed the maximum account balance limit of 10,000,000.'
      );
    }
    if (rail !== 'receive' && totalDebit > sourceAccount.balance) {
      throw new Error(
        `Insufficient balance in ${sourceAccount.accountLabel}. Total needed (${formatMoney(
          sourceAccount.currency,
          totalDebit
        )}) exceeds available (${formatMoney(
          sourceAccount.currency,
          sourceAccount.balance
        )}).`
      );
    }

    if (rail === 'gcb') {
      const cleaned = normalizeAccountNumber(gcbTargetNumber);
      if (cleaned.length < 10) {
        throw new Error('Enter a valid beneficiary GCB account number.');
      }
      if (cleaned === normalizeAccountNumber(sourceAccount.accountNumber)) {
        throw new Error('From Account and To Account must be different.');
      }
      if (
        resolvedGcbLookup &&
        resolvedGcbLookup.currency !== sourceAccount.currency
      ) {
        throw new Error(
          `Currency mismatch: destination account is ${resolvedGcbLookup.currency}, source is ${sourceAccount.currency}.`
        );
      }
      if (resolvedGcbLookup?.verificationStatus === 'rejected') {
        throw new Error('Destination GCB account is currently restricted.');
      }
      return {
        railLabel: 'GCB-to-GCB Instant Transfer',
        recipientName: resolvedGcbLookup?.ownerName || 'GCB Account Holder',
        recipientBank: 'GCB Bank PLC',
        recipientAccount: cleaned,
        routingCode: 'GHCBGHAC',
        eta: 'Instant (< 10 seconds)',
        channel: 'GCB Instant' as SandboxChannel,
      };
    }

    if (rail === 'own') {
      const target = matchingOwnTargets.find((a) => a.id === ownTargetId);
      if (!target) {
        throw new Error(
          'No matching-currency destination account available. Open another free account or use GCB-to-GCB.'
        );
      }
      if (target.verificationStatus === 'rejected') {
        throw new Error('Destination GCB account is currently restricted.');
      }
      if (round2(target.balance + parsedAmount) > MAX_ACCOUNT_BALANCE) {
        throw new Error(
          'Destination account balance would exceed the maximum limit of 10,000,000.'
        );
      }
      return {
        railLabel: 'Own Account Transfer',
        recipientName: target.accountLabel,
        recipientBank: 'GCB Bank PLC (Own Account)',
        recipientAccount: target.accountNumber,
        routingCode: 'INTERNAL',
        eta: 'Instant (< 5 seconds)',
        channel: 'GCB Instant' as SandboxChannel,
        targetAccountId: target.id,
      };
    }

    if (rail === 'momo') {
      const cleanedPhone = normalizeWalletPhone(momoPhone);
      if (!isValidWalletPhone(cleanedPhone)) {
        throw new Error('Enter a valid mobile money wallet number (e.g. 0241234567).');
      }
      const holder =
        momoMode === 'self'
          ? customerName.trim() || sourceAccount.ownerName || 'My MoMo Wallet'
          : momoName.trim();
      if (holder.length < 2) {
        throw new Error('Enter the Mobile Money beneficiary full name.');
      }
      const selectedNet =
        MOMO_PROVIDERS.find((p) => p.name === momoProvider) ?? MOMO_PROVIDERS[0];
      return {
        railLabel:
          momoMode === 'self'
            ? 'Mobile Money Self Transfer'
            : 'Mobile Money Wallet Transfer',
        recipientName: holder,
        recipientBank: selectedNet.name,
        recipientAccount: cleanedPhone,
        routingCode: selectedNet.code,
        eta: 'Instant 24/7',
        channel: 'G-Money' as SandboxChannel,
      };
    }

    if (rail === 'local_bank') {
      const cleanedAcc = localBankAccount.trim().replace(/\s+/g, '');
      if (!/^[A-Z0-9]{8,20}$/i.test(cleanedAcc)) {
        throw new Error('Enter a valid 8–20 character bank account number.');
      }
      if (localBankHolder.trim().length < 2) {
        throw new Error('Enter the beneficiary account holder name.');
      }
      const bankMeta =
        GHANA_LOCAL_BANKS.find((b) => b.name === localBankName) ??
        GHANA_LOCAL_BANKS[0];
      return {
        railLabel:
          localBankSpeed === 'gip'
            ? 'Other Local Bank (GhIPSS GIP)'
            : 'Other Local Bank (ACH Clearing)',
        recipientName: localBankHolder.trim(),
        recipientBank: bankMeta.name,
        recipientAccount: cleanedAcc,
        routingCode: `GIP-${bankMeta.sortCode}`,
        eta: localBankSpeed === 'gip' ? 'Instant (GhIPSS GIP)' : 'Same / Next Business Day',
        channel: 'GCB Instant' as SandboxChannel,
      };
    }

    if (rail === 'international') {
      if (intlHolderName.trim().length < 2) {
        throw new Error('Enter the international beneficiary full name.');
      }
      if (intlBankName.trim().length < 2) {
        throw new Error('Enter the destination bank name.');
      }
      if (intlSwiftCode.trim().length < 6) {
        throw new Error('Enter a valid SWIFT / BIC or PAPSS institution code (6–11 chars).');
      }
      if (intlAccountIban.trim().length < 6) {
        throw new Error('Enter the beneficiary IBAN or account number.');
      }
      return {
        railLabel:
          intlCorridor === 'PAPSS'
            ? 'PAPSS Cross-Border Transfer'
            : 'SWIFT International Wire',
        recipientName: intlHolderName.trim(),
        recipientBank: `${intlBankName.trim()} (${intlCountry})`.slice(0, 80),
        recipientAccount: intlAccountIban.trim().toUpperCase(),
        routingCode: intlSwiftCode.trim().toUpperCase(),
        eta: intlCorridor === 'PAPSS' ? 'Instant – Real-Time' : '1 – 3 Business Days',
        channel:
          intlCorridor === 'PAPSS'
            ? ('PAPSS Cross-Border' as SandboxChannel)
            : ('SWIFT Wire' as SandboxChannel),
      };
    }

    // Receive / Deposit
    if (receiveSenderName.trim().length < 2) {
      throw new Error('Enter the sender or funding source name.');
    }
    const sourceMeta =
      RECEIVE_SOURCES.find((s) => s.label === receiveSource) ?? RECEIVE_SOURCES[0];
    return {
      railLabel: 'Inward Deposit / Credit',
      recipientName: receiveSenderName.trim(),
      recipientBank: sourceMeta.label,
      recipientAccount: receiveRefAccount.trim() || sourceAccount.accountNumber,
      routingCode: 'INWARD-CR',
      eta: 'Instant Account Credit',
      channel: sourceMeta.channel,
    };
  };

  const handleProceedToReview = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setReviewing(true);
    try {
      let activeLookup = gcbLookupResult;
      if (rail === 'gcb') {
        const normalizedTarget = normalizeAccountNumber(gcbTargetNumber);
        if (normalizedTarget.length < 10) {
          throw new Error('Enter a valid beneficiary GCB account number.');
        }
        if (
          !activeLookup ||
          normalizeAccountNumber(activeLookup.accountNumber) !== normalizedTarget
        ) {
          const lookedUp = await onLookupGcbAccount(normalizedTarget);
          if (!lookedUp) {
            setGcbLookupResult(null);
            throw new Error(
              'Beneficiary GCB account not found. Enter an active 13-digit GCB or WEB account number.'
            );
          }
          setGcbLookupResult(lookedUp);
          setGcbLookupError(null);
          activeLookup = lookedUp;
        }
      }
      buildReviewSummary(activeLookup);
      setConfirmedReview(false);
      setStage('review');
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Check your transfer details.'
      );
    } finally {
      setReviewing(false);
    }
  };

  const handleConfirmExecute = async () => {
    if (!confirmedReview) {
      setErrorMsg('Confirm that the beneficiary details and amount are accurate.');
      return;
    }

    setErrorMsg(null);
    setSubmitting(true);

    try {
      const summary = buildReviewSummary();
      if (!sourceAccount) {
        throw new Error('Select a valid source account.');
      }

      const finalNote = [purpose, narration.trim()]
        .filter(Boolean)
        .join(' · ')
        .slice(0, 140);

      let resultTxn: SandboxTransaction;

      if (rail === 'gcb') {
        resultTxn = await onExecuteGcbTransfer({
          sourceAccountId: sourceAccount.id,
          targetAccountNumber: summary.recipientAccount,
          amount: parsedAmount,
          note: finalNote || 'GCB-to-GCB Transfer',
          senderName: customerName,
        });
      } else if (rail === 'own') {
        resultTxn = await onExecuteTransaction({
          accountId: sourceAccount.id,
          direction: 'send',
          channel: 'GCB Instant',
          counterparty: `${summary.recipientName} (${summary.recipientAccount})`,
          amount: parsedAmount,
          note: finalNote || 'Own account transfer',
          targetAccountId: summary.targetAccountId,
          transferType: summary.railLabel,
          recipientBank: summary.recipientBank,
          recipientAccount: summary.recipientAccount,
          routingCode: summary.routingCode,
          fee: 0,
        });
      } else if (rail === 'receive') {
        resultTxn = await onExecuteTransaction({
          accountId: sourceAccount.id,
          direction: 'receive',
          channel: summary.channel,
          counterparty: summary.recipientName,
          amount: parsedAmount,
          note: finalNote || `${summary.recipientBank} deposit`,
          transferType: 'Inward Deposit',
          recipientBank: summary.recipientBank,
          recipientAccount: summary.recipientAccount,
          routingCode: summary.routingCode,
          fee: 0,
        });
      } else {
        resultTxn = await onExecuteTransaction({
          accountId: sourceAccount.id,
          direction: 'send',
          channel: summary.channel,
          counterparty: `${summary.recipientName} (${summary.recipientAccount})`.slice(
            0,
            80
          ),
          amount: parsedAmount,
          note: finalNote || summary.railLabel,
          transferType: summary.railLabel,
          recipientBank: summary.recipientBank,
          recipientAccount: summary.recipientAccount,
          routingCode: summary.routingCode,
          fee: activeFee,
        });
      }

      if (
        saveBeneficiary &&
        rail !== 'own' &&
        rail !== 'receive' &&
        !(rail === 'momo' && momoMode === 'self')
      ) {
        const newBen: SavedTransferBeneficiary = {
          id: `ben-${Date.now()}`,
          rail,
          name: summary.recipientName.toUpperCase(),
          accountNumber: summary.recipientAccount,
          bankName: summary.recipientBank,
          routingCode: summary.routingCode,
        };
        setBeneficiaries((prev) => {
          const filtered = prev.filter(
            (b) =>
              !(
                b.rail === newBen.rail &&
                b.accountNumber.toUpperCase() ===
                  newBen.accountNumber.toUpperCase()
              )
          );
          return [newBen, ...filtered].slice(0, 12);
        });
      }

      setReceiptTxn(resultTxn);
      setStage('receipt');
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to complete transfer.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyReceipt = async () => {
    if (!receiptTxn) return;
    const isSend = receiptTxn.direction === 'send';
    const txnStatus = receiptTxn.status ?? 'completed';
    const fee = receiptTxn.fee ?? 0;
    const lines = [
      'GCB BANK PLC — TRANSFER RECEIPT',
      `Reference: ${receiptTxn.reference}`,
      `Status: ${
        txnStatus === 'pending'
          ? 'Pending Admin Clearance'
          : txnStatus === 'cancelled'
          ? 'Cancelled & Refunded'
          : isSend
          ? 'Completed'
          : 'Credited'
      }`,
      `Type: ${receiptTxn.transferType || receiptTxn.channel}`,
      `From Account: ${receiptTxn.accountLabel} (${receiptTxn.senderAccountNumber || sourceAccount?.accountNumber || ''})`,
      `${isSend ? 'Recipient' : 'Sender'}: ${receiptTxn.counterparty}`,
      `Bank / Network: ${receiptTxn.recipientBank || receiptTxn.channel}`,
      ...(receiptTxn.recipientAccount
        ? [`Destination Account: ${receiptTxn.recipientAccount}`]
        : []),
      `Amount: ${formatMoney(receiptTxn.currency, receiptTxn.amount)}`,
      `Fee: ${formatMoney(receiptTxn.currency, fee)}`,
      `Total ${isSend ? 'Debited' : 'Credited'}: ${formatMoney(
        receiptTxn.currency,
        isSend ? receiptTxn.amount + fee : receiptTxn.amount
      )}`,
      ...(receiptTxn.note ? [`Narration: ${receiptTxn.note}`] : []),
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopiedReceipt(true);
      setTimeout(() => setCopiedReceipt(false), 2000);
    } catch {
      // Ignore clipboard errors in restricted frames
    }
  };

  if (accounts.length === 0) {
    return (
      <div className="p-5 rounded-2xl bg-neutral-50 border border-neutral-200 space-y-3">
        <p className="font-display text-base font-bold text-neutral-950">
          No Active GCB Account Found
        </p>
        <p className="text-xs sm:text-sm text-neutral-600 leading-relaxed">
          Complete GCB Sign-Up first (name, date of birth, live face check, and Ghana Card number) to automatically open your Start-Up Account and enable transfers.
        </p>
        {onNeedAccount && (
          <button
            type="button"
            onClick={onNeedAccount}
            className="min-h-[44px] px-4 py-2.5 bg-[#F5B316] hover:bg-[#E0A10B] text-neutral-950 text-xs sm:text-sm font-bold rounded-xl"
          >
            Sign Up &amp; Open Start-Up Account
          </button>
        )}
      </div>
    );
  }

  let reviewData: ReturnType<typeof buildReviewSummary> | null = null;
  if (stage === 'review') {
    try {
      reviewData = buildReviewSummary();
    } catch {
      reviewData = null;
    }
  }

  const activeRailInfo = RAIL_META.find((r) => r.id === rail) ?? RAIL_META[0];

  // Stage 3: Full Transfer Receipt
  if (stage === 'receipt' && receiptTxn) {
    const isSend = receiptTxn.direction === 'send';
    const isPending = receiptTxn.status === 'pending';
    const fee = receiptTxn.fee ?? 0;
    const total = isSend ? receiptTxn.amount + fee : receiptTxn.amount;

    return (
      <div className="gcb-printable-receipt space-y-4">
        <div
          className={`p-5 rounded-2xl border text-center space-y-2 ${
            isPending
              ? 'bg-amber-50 border-amber-200'
              : 'bg-emerald-50 border-emerald-200'
          }`}
        >
          <div
            className={`w-12 h-12 rounded-full text-white flex items-center justify-center mx-auto ${
              isPending ? 'bg-amber-600' : 'bg-emerald-700'
            }`}
          >
            {isPending ? (
              <Clock className="w-6 h-6" />
            ) : (
              <CheckCircle2 className="w-6 h-6" />
            )}
          </div>
          <p
            className={`text-xs font-bold uppercase tracking-wider ${
              isPending ? 'text-amber-800' : 'text-emerald-800'
            }`}
          >
            {isPending
              ? 'MoMo Withdrawal On Pending'
              : isSend
              ? 'Transfer Successful'
              : 'Deposit Credited'}
          </p>
          <p className="font-mono text-2xl sm:text-3xl font-extrabold text-neutral-950 tabular-nums">
            {formatMoney(receiptTxn.currency, receiptTxn.amount)}
          </p>
          {isPending && (
            <p className="text-xs text-amber-900">
              Funds are held and awaiting Admin release or Mobile Money recovery.
            </p>
          )}
          <p
            className={`text-xs ${
              isPending ? 'text-amber-900' : 'text-emerald-900'
            }`}
          >
            Ref: <span className="font-mono font-bold">{receiptTxn.reference}</span>
          </p>
        </div>

        <div className="bg-white border border-neutral-200 rounded-2xl p-4 sm:p-5">
          <p className="text-xs font-bold uppercase tracking-wider text-neutral-500 pb-3 border-b border-neutral-100">
            Official Transfer Receipt Details
          </p>
          <dl className="divide-y divide-neutral-100 text-xs sm:text-sm">
            <div className="py-2.5 flex items-start justify-between gap-3">
              <dt className="text-neutral-500">Transfer Type</dt>
              <dd className="font-semibold text-neutral-950 text-right">
                {receiptTxn.transferType || receiptTxn.channel}
              </dd>
            </div>
            <div className="py-2.5 flex items-start justify-between gap-3">
              <dt className="text-neutral-500">
                {isSend ? 'From Account' : 'Credited Account'}
              </dt>
              <dd className="text-right">
                <p className="font-semibold text-neutral-950">
                  {receiptTxn.accountLabel}
                </p>
                <p className="font-mono text-xs text-neutral-500 tabular-nums">
                  {receiptTxn.senderAccountNumber || sourceAccount?.accountNumber}
                </p>
              </dd>
            </div>
            <div className="py-2.5 flex items-start justify-between gap-3">
              <dt className="text-neutral-500">
                {isSend ? 'Beneficiary' : 'Funding Source'}
              </dt>
              <dd className="font-semibold text-neutral-950 text-right max-w-[230px] break-words">
                {receiptTxn.counterparty}
              </dd>
            </div>
            {receiptTxn.recipientBank && (
              <div className="py-2.5 flex items-start justify-between gap-3">
                <dt className="text-neutral-500">Bank / Network</dt>
                <dd className="font-medium text-neutral-900 text-right">
                  {receiptTxn.recipientBank}
                </dd>
              </div>
            )}
            {receiptTxn.recipientAccount && (
              <div className="py-2.5 flex items-start justify-between gap-3">
                <dt className="text-neutral-500">Destination Account</dt>
                <dd className="font-mono font-semibold text-neutral-950 text-right tabular-nums">
                  {receiptTxn.recipientAccount}
                </dd>
              </div>
            )}
            <div className="py-2.5 flex items-start justify-between gap-3">
              <dt className="text-neutral-500">Fee</dt>
              <dd className="font-mono text-neutral-900 text-right tabular-nums">
                {fee === 0 ? 'Free (0.00)' : formatMoney(receiptTxn.currency, fee)}
              </dd>
            </div>
            <div className="py-2.5 flex items-start justify-between gap-3">
              <dt className="font-semibold text-neutral-800">
                {isSend ? 'Total Debited' : 'Total Credited'}
              </dt>
              <dd className="font-mono font-bold text-neutral-950 text-right tabular-nums">
                {formatMoney(receiptTxn.currency, total)}
              </dd>
            </div>
            {typeof receiptTxn.balanceAfter === 'number' && (
              <div className="py-2.5 flex items-start justify-between gap-3">
                <dt className="text-neutral-500">Balance After</dt>
                <dd className="font-mono font-bold text-neutral-950 text-right tabular-nums">
                  {formatMoney(receiptTxn.currency, receiptTxn.balanceAfter)}
                </dd>
              </div>
            )}
            <div className="py-2.5 flex items-start justify-between gap-3">
              <dt className="text-neutral-500">Narration</dt>
              <dd className="text-neutral-800 text-right max-w-[230px] break-words">
                {receiptTxn.note || '—'}
              </dd>
            </div>
          </dl>
          <p className="hidden print:block pt-4 mt-2 border-t border-neutral-200 text-[11px] text-neutral-500 text-center">
            Generated by GCB Bank PLC Digital Banking · Toll-Free: 0800 422 422 · SWIFT: GHCBGHAC
          </p>
        </div>

        <div className="print:hidden grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => void handleCopyReceipt()}
            className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2.5 bg-neutral-100 hover:bg-neutral-200 text-neutral-950 text-xs font-semibold rounded-xl"
          >
            {copiedReceipt ? (
              <>
                <Check className="w-4 h-4 text-emerald-700" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-4 h-4" />
                <span>Copy Receipt</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2.5 bg-neutral-100 hover:bg-neutral-200 text-neutral-950 text-xs font-semibold rounded-xl"
          >
            <Printer className="w-4 h-4" />
            <span>Print Receipt</span>
          </button>
        </div>

        <div className="print:hidden flex flex-col sm:flex-row gap-2.5">
          <button
            type="button"
            onClick={() => {
              setReceiptTxn(null);
              setConfirmedReview(false);
              setStage('form');
            }}
            className="min-h-[46px] flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#F5B316] hover:bg-[#E0A10B] text-neutral-950 text-xs sm:text-sm font-bold rounded-xl"
          >
            <ArrowLeftRight className="w-4 h-4" />
            <span>Make Another Transfer</span>
          </button>
          {onOpenReceiptModal && (
            <button
              type="button"
              onClick={() => onOpenReceiptModal(receiptTxn)}
              className="min-h-[46px] px-4 py-2.5 bg-white border border-neutral-300 hover:bg-neutral-50 text-neutral-900 text-xs font-semibold rounded-xl"
            >
              Open Full Receipt
            </button>
          )}
          {onDone && (
            <button
              type="button"
              onClick={onDone}
              className="min-h-[46px] px-4 py-2.5 bg-[#43525E] hover:bg-[#34414B] text-white text-xs sm:text-sm font-semibold rounded-xl"
            >
              Done
            </button>
          )}
        </div>
      </div>
    );
  }

  // Stage 2: Review & Confirm Summary
  if (stage === 'review' && reviewData && sourceAccount) {
    const isReceive = rail === 'receive';
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-neutral-200">
          <button
            type="button"
            onClick={() => {
              setStage('form');
              setErrorMsg(null);
            }}
            className="min-h-[40px] inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-700 hover:text-neutral-950"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Edit Transfer Details</span>
          </button>
          <span className="text-xs font-mono font-semibold text-neutral-500">
            Step 2 of 2 · Confirm
          </span>
        </div>

        <div className="bg-neutral-950 text-white rounded-2xl p-4 sm:p-5 space-y-1">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#F5B316]">
            {reviewData.railLabel}
          </p>
          <p className="font-mono text-2xl sm:text-3xl font-extrabold tabular-nums">
            {formatMoney(sourceAccount.currency, parsedAmount)}
          </p>
          <p className="text-xs text-neutral-300 flex items-center gap-1.5 pt-0.5">
            <Clock className="w-3.5 h-3.5 text-[#F5B316]" />
            <span>Estimated Settlement: {reviewData.eta}</span>
          </p>
        </div>

        <div className="bg-white border border-neutral-200 rounded-2xl p-4 sm:p-5">
          <dl className="divide-y divide-neutral-100 text-xs sm:text-sm">
            <div className="py-2.5 flex items-start justify-between gap-3">
              <dt className="text-neutral-500">
                {isReceive ? 'To Account' : 'From Account'}
              </dt>
              <dd className="text-right">
                <p className="font-semibold text-neutral-950">
                  {sourceAccount.accountLabel}
                </p>
                <p className="font-mono text-xs text-neutral-500 tabular-nums">
                  {sourceAccount.accountNumber} ·{' '}
                  {formatMoney(sourceAccount.currency, sourceAccount.balance)}
                </p>
              </dd>
            </div>

            <div className="py-2.5 flex items-start justify-between gap-3">
              <dt className="text-neutral-500">
                {isReceive ? 'Sender / Source' : 'Recipient Name'}
              </dt>
              <dd className="font-bold text-neutral-950 text-right">
                {reviewData.recipientName}
              </dd>
            </div>

            <div className="py-2.5 flex items-start justify-between gap-3">
              <dt className="text-neutral-500">Bank / Network</dt>
              <dd className="font-medium text-neutral-900 text-right">
                {reviewData.recipientBank}
              </dd>
            </div>

            <div className="py-2.5 flex items-start justify-between gap-3">
              <dt className="text-neutral-500">
                {isReceive ? 'Reference / Source Acc' : 'Destination Account'}
              </dt>
              <dd className="font-mono font-semibold text-neutral-950 text-right tabular-nums">
                {reviewData.recipientAccount}
              </dd>
            </div>

            <div className="py-2.5 flex items-start justify-between gap-3">
              <dt className="text-neutral-500">Routing / Channel</dt>
              <dd className="font-mono text-xs text-neutral-800 text-right">
                {reviewData.channel} · {reviewData.routingCode}
              </dd>
            </div>

            <div className="py-2.5 flex items-start justify-between gap-3">
              <dt className="text-neutral-500">Transfer Amount</dt>
              <dd className="font-mono font-semibold text-neutral-950 text-right tabular-nums">
                {formatMoney(sourceAccount.currency, parsedAmount)}
              </dd>
            </div>

            <div className="py-2.5 flex items-start justify-between gap-3">
              <dt className="text-neutral-500">Transfer Fee</dt>
              <dd className="font-mono text-neutral-900 text-right tabular-nums">
                {activeFee === 0
                  ? 'Free (0.00)'
                  : formatMoney(sourceAccount.currency, activeFee)}
              </dd>
            </div>

            <div className="py-2.5 flex items-start justify-between gap-3">
              <dt className="font-bold text-neutral-950">
                {isReceive ? 'Total Credit' : 'Total Debit'}
              </dt>
              <dd className="font-mono font-extrabold text-neutral-950 text-right tabular-nums">
                {formatMoney(sourceAccount.currency, totalDebit)}
              </dd>
            </div>

            <div className="py-2.5 flex items-start justify-between gap-3">
              <dt className="text-neutral-500">Projected Balance After</dt>
              <dd className="font-mono font-bold text-emerald-800 text-right tabular-nums">
                {formatMoney(sourceAccount.currency, remainingBalance)}
              </dd>
            </div>

            <div className="py-2.5 flex items-start justify-between gap-3">
              <dt className="text-neutral-500">Purpose &amp; Note</dt>
              <dd className="text-neutral-800 text-right max-w-[230px] break-words">
                {[purpose, narration.trim()].filter(Boolean).join(' · ') || '—'}
              </dd>
            </div>
          </dl>
        </div>

        <label className="p-3.5 rounded-xl bg-neutral-50 border border-neutral-200 flex items-start gap-3 cursor-pointer">
          <input
            type="checkbox"
            checked={confirmedReview}
            onChange={(e) => setConfirmedReview(e.target.checked)}
            className="mt-0.5 w-4 h-4 accent-[#43525E]"
          />
          <span className="text-xs text-neutral-800 leading-relaxed">
            I verify that the beneficiary bank, account/wallet number, and total {isReceive ? 'credit' : 'debit'} amount above are correct.
          </span>
        </label>

        {errorMsg && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        {rail === 'momo' && momoPaused && (
          <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950 flex items-start gap-2.5">
            <Clock className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
            <div>
              <p className="font-bold">MoMo Withdrawals Are Currently Paused</p>
              <p className="mt-0.5 leading-relaxed">
                {momoPauseReason ||
                  'Submitting this transfer will place your Mobile Money withdrawal on Pending until released by Admin.'}
              </p>
            </div>
          </div>
        )}

        <div className="flex flex-col sm:flex-row gap-2.5">
          <button
            type="button"
            onClick={() => setStage('form')}
            className="min-h-[46px] px-4 py-2.5 bg-neutral-100 hover:bg-neutral-200 text-neutral-900 text-xs sm:text-sm font-semibold rounded-xl"
          >
            Back
          </button>
          <button
            type="button"
            disabled={submitting || !confirmedReview}
            onClick={() => void handleConfirmExecute()}
            className="min-h-[48px] flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#43525E] hover:bg-[#34414B] disabled:opacity-50 text-white text-xs sm:text-sm font-bold rounded-xl transition-colors"
          >
            <ShieldCheck className="w-4 h-4 text-[#F5B316]" />
            <span>
              {submitting
                ? 'Authorizing Transfer...'
                : isReceive
                ? 'Confirm & Credit Account'
                : rail === 'momo' && momoPaused
                ? 'Submit to Pending Queue'
                : 'Confirm & Send Money'}
            </span>
          </button>
        </div>
      </div>
    );
  }

  // Stage 1: Transfer Setup & Details Form
  const railBeneficiaries = beneficiaries.filter((b) =>
    rail === 'own' || rail === 'receive' ? true : b.rail === rail
  );

  return (
    <form onSubmit={handleProceedToReview} className="space-y-4">
      {/* 1. Source Account Selector */}
      {sourceAccount && (
        <div className="relative">
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <label className="text-xs sm:text-sm font-bold text-neutral-950">
              {rail === 'receive' ? 'Credit Into Account' : 'From Account'}
            </label>
            {rail !== 'receive' && sourceAccount.balance <= 0 && (
              <button
                type="button"
                onClick={() => {
                  setRail('receive');
                  setErrorMsg(null);
                }}
                className="text-[11px] font-bold text-[#B45309] hover:underline"
              >
                + Deposit Funds First
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => setAccountDropdownOpen((prev) => !prev)}
            className="w-full p-3.5 bg-white rounded-2xl border border-neutral-200 hover:bg-neutral-50 flex items-center justify-between gap-3 text-left transition-colors"
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-10 h-10 rounded-xl bg-[#FEF3C7] text-[#B45309] flex items-center justify-center shrink-0">
                <Wallet className="w-5 h-5" />
              </span>
              <div className="min-w-0">
                <p className="text-xs sm:text-sm font-bold text-neutral-950 truncate">
                  {sourceAccount.accountLabel} · {sourceAccount.accountType}
                </p>
                <p className="text-[11px] font-mono text-neutral-500 truncate">
                  {sourceAccount.accountNumber} · {sourceAccount.currency}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <div className="text-right">
                <p className="text-[10px] text-neutral-500">Available</p>
                <p className="font-mono text-xs sm:text-sm font-extrabold text-neutral-950 tabular-nums">
                  {formatMoney(sourceAccount.currency, sourceAccount.balance)}
                </p>
              </div>
              <ChevronDown
                className={`w-4 h-4 text-neutral-600 transition-transform ${
                  accountDropdownOpen ? 'rotate-180' : ''
                }`}
              />
            </div>
          </button>

          {accountDropdownOpen && accounts.length > 0 && (
            <div className="mt-1.5 bg-white border border-neutral-200 rounded-2xl shadow-lg divide-y divide-neutral-100 overflow-hidden">
              {accounts.map((acc) => (
                <button
                  key={acc.id}
                  type="button"
                  onClick={() => {
                    onSelectAccountId(acc.id);
                    setAccountDropdownOpen(false);
                  }}
                  className={`w-full px-4 py-3 text-left flex items-center justify-between gap-2 text-xs hover:bg-neutral-50 ${
                    acc.id === sourceAccount.id ? 'bg-[#FEF3C7]/35' : ''
                  }`}
                >
                  <div className="min-w-0">
                    <p className="font-bold text-neutral-950 truncate">
                      {acc.accountLabel}
                    </p>
                    <p className="font-mono text-[11px] text-neutral-500">
                      {acc.accountNumber} · {acc.accountType}
                    </p>
                  </div>
                  <span className="font-mono font-bold text-neutral-950 tabular-nums shrink-0">
                    {formatMoney(acc.currency, acc.balance)}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 2. Transfer Type / Rail Selector */}
      <div>
        <div className="flex items-center justify-between gap-2 mb-2">
          <p className="text-xs sm:text-sm font-bold text-neutral-950">
            Transfer Type
          </p>
          <span className="text-[11px] text-neutral-500">
            {activeRailInfo.eta}
          </span>
        </div>

        <div
          className={`grid gap-2 ${
            variant === 'mobile'
              ? 'grid-cols-2 sm:grid-cols-3'
              : 'grid-cols-2 sm:grid-cols-3'
          }`}
        >
          {RAIL_META.map((item) => {
            const Icon = item.icon;
            const active = rail === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setRail(item.id);
                  setErrorMsg(null);
                }}
                className={`min-h-[54px] p-2.5 rounded-xl border text-left transition-colors flex items-start gap-2.5 ${
                  active
                    ? 'bg-[#43525E] text-white border-[#43525E]'
                    : 'bg-white text-neutral-900 border-neutral-200 hover:bg-neutral-50'
                }`}
              >
                <span
                  className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                    active
                      ? 'bg-[#F5B316] text-neutral-950'
                      : 'bg-neutral-100 text-neutral-700'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                </span>
                <span className="min-w-0">
                  <span className="block text-xs font-bold leading-tight truncate">
                    {item.label}
                  </span>
                  <span
                    className={`block text-[10px] leading-tight mt-0.5 truncate ${
                      active ? 'text-neutral-200' : 'text-neutral-500'
                    }`}
                  >
                    {item.shortDesc}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 3. Saved Beneficiaries Quick-Pick Strip */}
      {railBeneficiaries.length > 0 && rail !== 'own' && rail !== 'receive' && (
        <div className="space-y-1.5">
          <p className="text-[11px] font-semibold text-neutral-500 flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5 text-[#D97706]" />
            <span>Saved Beneficiaries (1-Tap Fill)</span>
          </p>
          <div className="flex flex-wrap gap-1.5">
            {railBeneficiaries.slice(0, 4).map((ben) => (
              <button
                key={ben.id}
                type="button"
                onClick={() => applySavedBeneficiary(ben)}
                className="min-h-[36px] px-2.5 py-1.5 bg-neutral-100 hover:bg-[#FEF3C7]/60 border border-neutral-200 rounded-lg text-left text-[11px] transition-colors"
              >
                <span className="font-bold text-neutral-950">{ben.name}</span>
                <span className="text-neutral-500 font-mono ml-1.5">
                  {ben.accountNumber}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* 4. Structured Rail-Specific Beneficiary Details */}
      <div className="p-4 rounded-2xl bg-neutral-50 border border-neutral-200 space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-display text-xs sm:text-sm font-bold text-neutral-950">
            {rail === 'receive'
              ? 'Funding Source Details'
              : 'Beneficiary & Destination Details'}
          </h3>
          <span className="text-[11px] font-mono text-neutral-500">
            {activeRailInfo.shortDesc}
          </span>
        </div>

        {/* RAIL A: GCB TO GCB */}
        {rail === 'gcb' && (
          <div className="space-y-3">
            <div>
              <label
                htmlFor="ts-gcb-account"
                className="block text-xs font-semibold text-neutral-800 mb-1"
              >
                Beneficiary GCB Account Number
              </label>
              <div className="flex items-center gap-2">
                <input
                  id="ts-gcb-account"
                  type="text"
                  value={gcbTargetNumber}
                  onChange={(e) => {
                    setGcbTargetNumber(e.target.value);
                    setGcbLookupResult(null);
                    setGcbLookupError(null);
                  }}
                  placeholder="Enter 13-digit GCB account (e.g. 101110...)"
                  className="flex-1 min-w-0 min-h-[44px] px-3.5 py-2.5 bg-white border border-neutral-300 rounded-xl font-mono text-sm text-neutral-950 focus:outline-none focus:ring-2 focus:ring-[#F5B316]"
                />
                <button
                  type="button"
                  disabled={gcbLookupBusy}
                  onClick={() => void handleLookupGcb()}
                  className="min-h-[44px] px-3.5 py-2 bg-[#43525E] hover:bg-[#34414B] text-white text-xs font-bold rounded-xl shrink-0 disabled:opacity-60"
                >
                  {gcbLookupBusy ? 'Checking...' : 'Verify Name'}
                </button>
              </div>
            </div>

            {accounts.filter((a) => a.id !== sourceAccount?.id).length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] text-neutral-500">My accounts:</span>
                {accounts
                  .filter((a) => a.id !== sourceAccount?.id)
                  .map((acc) => (
                    <button
                      key={acc.id}
                      type="button"
                      onClick={() => {
                        setGcbTargetNumber(acc.accountNumber);
                        void handleLookupGcb(acc.accountNumber);
                      }}
                      className="px-2.5 py-1 bg-white border border-neutral-200 hover:border-[#F5B316] rounded-lg text-[11px] font-mono text-neutral-800"
                    >
                      {acc.accountNumber}
                    </button>
                  ))}
              </div>
            )}

            {gcbLookupError && (
              <p className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800">
                {gcbLookupError}
              </p>
            )}

            {gcbLookupResult && (
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-950 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-bold truncate">
                    {gcbLookupResult.ownerName}
                  </p>
                  <p className="text-[11px] text-emerald-800 truncate">
                    GCB Bank PLC · {gcbLookupResult.accountType} ·{' '}
                    {gcbLookupResult.currency}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 font-bold text-emerald-800 shrink-0">
                  <BadgeCheck className="w-4 h-4" />
                  <span>
                    {gcbLookupResult.verificationStatus === 'verified'
                      ? 'Verified'
                      : 'Active'}
                  </span>
                </span>
              </div>
            )}
          </div>
        )}

        {/* RAIL B: OWN ACCOUNT */}
        {rail === 'own' && (
          <div>
            {matchingOwnTargets.length === 0 ? (
              <p className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
                You need at least two {sourceAccount?.currency} accounts to transfer between your own accounts. Open another free account or switch to GCB to GCB.
              </p>
            ) : (
              <div>
                <label
                  htmlFor="ts-own-target"
                  className="block text-xs font-semibold text-neutral-800 mb-1"
                >
                  Destination GCB Account
                </label>
                <select
                  id="ts-own-target"
                  value={ownTargetId}
                  onChange={(e) => setOwnTargetId(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2.5 bg-white border border-neutral-300 rounded-xl text-sm font-medium text-neutral-950 focus:outline-none focus:ring-2 focus:ring-[#F5B316]"
                >
                  {matchingOwnTargets.map((acc) => (
                    <option key={acc.id} value={acc.id}>
                      {acc.accountLabel} ({acc.accountNumber}) —{' '}
                      {formatMoney(acc.currency, acc.balance)}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
        )}

        {/* RAIL C: MOBILE MONEY */}
        {rail === 'momo' && (
          <div className="space-y-3">
            {momoPaused && (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950 flex items-start gap-2">
                <Clock className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
                <div>
                  <p className="font-bold">MoMo Withdrawals Paused (Pending Mode)</p>
                  <p className="mt-0.5 leading-relaxed">
                    {momoPauseReason ||
                      'MoMo withdrawals are currently placed on Pending until Admin resumes service.'}
                  </p>
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-1 p-1 bg-neutral-200/70 rounded-xl">
              <button
                type="button"
                onClick={() => setMomoMode('other')}
                className={`min-h-[38px] rounded-lg text-xs font-bold transition-colors ${
                  momoMode === 'other'
                    ? 'bg-white text-neutral-950 shadow-xs'
                    : 'text-neutral-600'
                }`}
              >
                Another Wallet
              </button>
              <button
                type="button"
                onClick={() => {
                  setMomoMode('self');
                  if (customerPhone) {
                    setMomoPhone(customerPhone);
                  }
                }}
                className={`min-h-[38px] rounded-lg text-xs font-bold transition-colors ${
                  momoMode === 'self'
                    ? 'bg-white text-neutral-950 shadow-xs'
                    : 'text-neutral-600'
                }`}
              >
                To Myself
              </button>
            </div>

            {customerPhone && momoMode === 'self' && (
              <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-[11px] text-emerald-900">
                <span>
                  Recognized GCB registered number:{' '}
                  <strong className="font-mono">{customerPhone}</strong>
                </span>
                {momoPhone !== customerPhone && (
                  <button
                    type="button"
                    onClick={() => setMomoPhone(customerPhone)}
                    className="font-bold underline"
                  >
                    Use registered number
                  </button>
                )}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="ts-momo-provider"
                  className="block text-xs font-semibold text-neutral-800 mb-1"
                >
                  Mobile Network / Wallet
                </label>
                <select
                  id="ts-momo-provider"
                  value={momoProvider}
                  onChange={(e) => setMomoProvider(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2.5 bg-white border border-neutral-300 rounded-xl text-sm font-medium text-neutral-950 focus:outline-none focus:ring-2 focus:ring-[#F5B316]"
                >
                  {MOMO_PROVIDERS.map((p) => (
                    <option key={p.code} value={p.name}>
                      {p.name} ({p.fee === 0 ? 'Free' : `Fee ${p.fee.toFixed(2)}`})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="ts-momo-phone"
                  className="block text-xs font-semibold text-neutral-800 mb-1"
                >
                  Mobile Number
                </label>
                <input
                  id="ts-momo-phone"
                  type="tel"
                  value={momoPhone}
                  onChange={(e) => setMomoPhone(e.target.value)}
                  placeholder="024XXXXXXXX"
                  maxLength={16}
                  className="w-full min-h-[44px] px-3.5 py-2.5 bg-white border border-neutral-300 rounded-xl font-mono text-sm text-neutral-950 focus:outline-none focus:ring-2 focus:ring-[#F5B316]"
                />
              </div>
            </div>

            {momoMode === 'other' && (
              <div>
                <label
                  htmlFor="ts-momo-name"
                  className="block text-xs font-semibold text-neutral-800 mb-1"
                >
                  Registered Wallet Name
                </label>
                <input
                  id="ts-momo-name"
                  type="text"
                  value={momoName}
                  onChange={(e) => setMomoName(e.target.value)}
                  placeholder="Recipient full wallet name"
                  maxLength={60}
                  className="w-full min-h-[44px] px-3.5 py-2.5 bg-white border border-neutral-300 rounded-xl text-sm text-neutral-950 focus:outline-none focus:ring-2 focus:ring-[#F5B316]"
                />
              </div>
            )}
          </div>
        )}

        {/* RAIL D: OTHER GHANA BANKS (GhIPSS GIP) */}
        {rail === 'local_bank' && (
          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="ts-local-bank"
                  className="block text-xs font-semibold text-neutral-800 mb-1"
                >
                  Destination Bank in Ghana
                </label>
                <select
                  id="ts-local-bank"
                  value={localBankName}
                  onChange={(e) => setLocalBankName(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2.5 bg-white border border-neutral-300 rounded-xl text-sm font-medium text-neutral-950 focus:outline-none focus:ring-2 focus:ring-[#F5B316]"
                >
                  {GHANA_LOCAL_BANKS.map((b) => (
                    <option key={b.sortCode} value={b.name}>
                      {b.name} (Sort: {b.sortCode})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="ts-local-speed"
                  className="block text-xs font-semibold text-neutral-800 mb-1"
                >
                  Settlement Rail
                </label>
                <select
                  id="ts-local-speed"
                  value={localBankSpeed}
                  onChange={(e) =>
                    setLocalBankSpeed(e.target.value as 'gip' | 'ach')
                  }
                  className="w-full min-h-[44px] px-3 py-2.5 bg-white border border-neutral-300 rounded-xl text-sm font-medium text-neutral-950 focus:outline-none focus:ring-2 focus:ring-[#F5B316]"
                >
                  <option value="gip">GhIPSS Instant Pay (GIP) · Fee 2.50</option>
                  <option value="ach">ACH Clearing (Next Day) · Free</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="ts-local-acc"
                  className="block text-xs font-semibold text-neutral-800 mb-1"
                >
                  Beneficiary Account Number
                </label>
                <input
                  id="ts-local-acc"
                  type="text"
                  value={localBankAccount}
                  onChange={(e) => setLocalBankAccount(e.target.value)}
                  placeholder="10–16 digit account number"
                  maxLength={20}
                  className="w-full min-h-[44px] px-3.5 py-2.5 bg-white border border-neutral-300 rounded-xl font-mono text-sm text-neutral-950 focus:outline-none focus:ring-2 focus:ring-[#F5B316]"
                />
              </div>
              <div>
                <label
                  htmlFor="ts-local-holder"
                  className="block text-xs font-semibold text-neutral-800 mb-1"
                >
                  Beneficiary Account Name
                </label>
                <input
                  id="ts-local-holder"
                  type="text"
                  value={localBankHolder}
                  onChange={(e) => setLocalBankHolder(e.target.value)}
                  placeholder="Beneficiary or business name"
                  maxLength={60}
                  className="w-full min-h-[44px] px-3.5 py-2.5 bg-white border border-neutral-300 rounded-xl text-sm text-neutral-950 focus:outline-none focus:ring-2 focus:ring-[#F5B316]"
                />
              </div>
            </div>
          </div>
        )}

        {/* RAIL E: INTERNATIONAL (PAPSS / SWIFT) */}
        {rail === 'international' && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-1 p-1 bg-neutral-200/70 rounded-xl">
              <button
                type="button"
                onClick={() => setIntlCorridor('PAPSS')}
                className={`min-h-[38px] rounded-lg text-xs font-bold transition-colors ${
                  intlCorridor === 'PAPSS'
                    ? 'bg-white text-neutral-950 shadow-xs'
                    : 'text-neutral-600'
                }`}
              >
                PAPSS (Africa · Instant)
              </button>
              <button
                type="button"
                onClick={() => setIntlCorridor('SWIFT')}
                className={`min-h-[38px] rounded-lg text-xs font-bold transition-colors ${
                  intlCorridor === 'SWIFT'
                    ? 'bg-white text-neutral-950 shadow-xs'
                    : 'text-neutral-600'
                }`}
              >
                SWIFT Wire (Global)
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="ts-intl-bank"
                  className="block text-xs font-semibold text-neutral-800 mb-1"
                >
                  Receiving Bank Name
                </label>
                <input
                  id="ts-intl-bank"
                  type="text"
                  value={intlBankName}
                  onChange={(e) => setIntlBankName(e.target.value)}
                  placeholder="e.g. Barclays UK / Access Nigeria"
                  maxLength={60}
                  className="w-full min-h-[44px] px-3.5 py-2.5 bg-white border border-neutral-300 rounded-xl text-sm text-neutral-950 focus:outline-none focus:ring-2 focus:ring-[#F5B316]"
                />
              </div>

              <div>
                <label
                  htmlFor="ts-intl-swift"
                  className="block text-xs font-semibold text-neutral-800 mb-1"
                >
                  SWIFT / BIC Code
                </label>
                <input
                  id="ts-intl-swift"
                  type="text"
                  value={intlSwiftCode}
                  onChange={(e) => setIntlSwiftCode(e.target.value.toUpperCase())}
                  placeholder="e.g. BARCGB22"
                  maxLength={14}
                  className="w-full min-h-[44px] px-3.5 py-2.5 bg-white border border-neutral-300 rounded-xl font-mono text-sm text-neutral-950 focus:outline-none focus:ring-2 focus:ring-[#F5B316]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="ts-intl-iban"
                  className="block text-xs font-semibold text-neutral-800 mb-1"
                >
                  IBAN / Account Number
                </label>
                <input
                  id="ts-intl-iban"
                  type="text"
                  value={intlAccountIban}
                  onChange={(e) =>
                    setIntlAccountIban(e.target.value.toUpperCase())
                  }
                  placeholder="Account number or IBAN"
                  maxLength={34}
                  className="w-full min-h-[44px] px-3.5 py-2.5 bg-white border border-neutral-300 rounded-xl font-mono text-sm text-neutral-950 focus:outline-none focus:ring-2 focus:ring-[#F5B316]"
                />
              </div>

              <div>
                <label
                  htmlFor="ts-intl-country"
                  className="block text-xs font-semibold text-neutral-800 mb-1"
                >
                  Destination Country
                </label>
                <input
                  id="ts-intl-country"
                  type="text"
                  value={intlCountry}
                  onChange={(e) => setIntlCountry(e.target.value)}
                  placeholder="e.g. United Kingdom"
                  maxLength={40}
                  className="w-full min-h-[44px] px-3.5 py-2.5 bg-white border border-neutral-300 rounded-xl text-sm text-neutral-950 focus:outline-none focus:ring-2 focus:ring-[#F5B316]"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="ts-intl-holder"
                className="block text-xs font-semibold text-neutral-800 mb-1"
              >
                Beneficiary Legal Name
              </label>
              <input
                id="ts-intl-holder"
                type="text"
                value={intlHolderName}
                onChange={(e) => setIntlHolderName(e.target.value)}
                placeholder="Full beneficiary name"
                maxLength={60}
                className="w-full min-h-[44px] px-3.5 py-2.5 bg-white border border-neutral-300 rounded-xl text-sm text-neutral-950 focus:outline-none focus:ring-2 focus:ring-[#F5B316]"
              />
            </div>
          </div>
        )}

        {/* RAIL F: RECEIVE / DEPOSIT */}
        {rail === 'receive' && (
          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="ts-rec-source"
                  className="block text-xs font-semibold text-neutral-800 mb-1"
                >
                  Funding Channel
                </label>
                <select
                  id="ts-rec-source"
                  value={receiveSource}
                  onChange={(e) => setReceiveSource(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2.5 bg-white border border-neutral-300 rounded-xl text-sm font-medium text-neutral-950 focus:outline-none focus:ring-2 focus:ring-[#F5B316]"
                >
                  {RECEIVE_SOURCES.map((s) => (
                    <option key={s.label} value={s.label}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="ts-rec-refacc"
                  className="block text-xs font-semibold text-neutral-800 mb-1"
                >
                  Sender Reference / Phone (Optional)
                </label>
                <input
                  id="ts-rec-refacc"
                  type="text"
                  value={receiveRefAccount}
                  onChange={(e) => setReceiveRefAccount(e.target.value)}
                  placeholder="e.g. 0241234567 / MTCN"
                  maxLength={32}
                  className="w-full min-h-[44px] px-3.5 py-2.5 bg-white border border-neutral-300 rounded-xl font-mono text-sm text-neutral-950 focus:outline-none focus:ring-2 focus:ring-[#F5B316]"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="ts-rec-sender"
                className="block text-xs font-semibold text-neutral-800 mb-1"
              >
                Sender / Payer Name
              </label>
              <input
                id="ts-rec-sender"
                type="text"
                value={receiveSenderName}
                onChange={(e) => setReceiveSenderName(e.target.value)}
                placeholder="e.g. UK Diaspora Remittance"
                maxLength={60}
                className="w-full min-h-[44px] px-3.5 py-2.5 bg-white border border-neutral-300 rounded-xl text-sm text-neutral-950 focus:outline-none focus:ring-2 focus:ring-[#F5B316]"
              />
            </div>
          </div>
        )}

        {rail !== 'own' &&
          rail !== 'receive' &&
          !(rail === 'momo' && momoMode === 'self') && (
            <label className="pt-1 flex items-center gap-2 text-xs text-neutral-700 cursor-pointer">
              <input
                type="checkbox"
                checked={saveBeneficiary}
                onChange={(e) => setSaveBeneficiary(e.target.checked)}
                className="w-4 h-4 accent-[#43525E]"
              />
              <UserPlus className="w-3.5 h-3.5 text-neutral-500" />
              <span>Save beneficiary for faster repeat transfers</span>
            </label>
          )}
      </div>

      {/* 5. Amount, Quick Chips, Purpose & Live Fee Breakdown */}
      <div className="p-4 rounded-2xl bg-white border border-neutral-200 space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <label
            htmlFor="ts-amount"
            className="text-xs sm:text-sm font-bold text-neutral-950"
          >
            Amount ({sourceAccount?.currency ?? 'GHS'})
          </label>
          {rail !== 'receive' && sourceAccount && sourceAccount.balance > activeFee && (
            <button
              type="button"
              onClick={() => {
                const maxSendable = round2(
                  Math.min(
                    MAX_TRANSACTION_AMOUNT,
                    Math.max(0, sourceAccount.balance - activeFee)
                  )
                );
                setAmountInput(maxSendable.toFixed(2));
              }}
              className="text-[11px] font-bold text-[#B45309] hover:underline"
            >
              Send Max (
              {formatMoney(
                sourceAccount.currency,
                round2(
                  Math.min(
                    MAX_TRANSACTION_AMOUNT,
                    Math.max(0, sourceAccount.balance - activeFee)
                  )
                )
              )}
              )
            </button>
          )}
        </div>

        <input
          id="ts-amount"
          type="number"
          step="0.01"
          min="0.01"
          max="1000000"
          value={amountInput}
          onChange={(e) => setAmountInput(e.target.value)}
          className="w-full min-h-[48px] px-4 py-2.5 bg-neutral-50 border border-neutral-300 rounded-xl font-mono text-lg font-extrabold text-neutral-950 tabular-nums focus:outline-none focus:ring-2 focus:ring-[#F5B316]"
        />

        <div className="flex flex-wrap gap-1.5">
          {QUICK_AMOUNTS.map((amt) => (
            <button
              key={amt}
              type="button"
              onClick={() => setAmountInput(String(amt))}
              className={`min-h-[34px] px-3 py-1 rounded-lg font-mono text-xs font-semibold border transition-colors ${
                Number(amountInput) === amt
                  ? 'bg-[#F5B316] border-[#F5B316] text-neutral-950'
                  : 'bg-neutral-50 border-neutral-200 text-neutral-800 hover:bg-neutral-100'
              }`}
            >
              {CURRENCY_SYMBOL[sourceAccount?.currency ?? 'GHS']} {amt}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="ts-purpose"
              className="block text-xs font-semibold text-neutral-700 mb-1"
            >
              Payment Purpose
            </label>
            <select
              id="ts-purpose"
              value={purpose}
              onChange={(e) => setPurpose(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2.5 bg-white border border-neutral-300 rounded-xl text-sm text-neutral-950 focus:outline-none focus:ring-2 focus:ring-[#F5B316]"
            >
              {TRANSFER_PURPOSES.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="ts-note"
              className="block text-xs font-semibold text-neutral-700 mb-1"
            >
              Reference / Narration (Optional)
            </label>
            <input
              id="ts-note"
              type="text"
              value={narration}
              onChange={(e) => setNarration(e.target.value)}
              placeholder="e.g. Monthly support"
              maxLength={100}
              className="w-full min-h-[44px] px-3.5 py-2.5 bg-white border border-neutral-300 rounded-xl text-sm text-neutral-950 focus:outline-none focus:ring-2 focus:ring-[#F5B316]"
            />
          </div>
        </div>

        {/* Live Fee & Balance Breakdown */}
        {sourceAccount && (
          <div className="pt-3 border-t border-neutral-100 grid grid-cols-3 gap-2 text-xs">
            <div>
              <p className="text-[11px] text-neutral-500">Fee</p>
              <p className="font-mono font-bold text-neutral-900 tabular-nums">
                {activeFee === 0
                  ? 'Free (0.00)'
                  : formatMoney(sourceAccount.currency, activeFee)}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-neutral-500">
                {rail === 'receive' ? 'Total Credit' : 'Total Debit'}
              </p>
              <p className="font-mono font-bold text-neutral-950 tabular-nums">
                {formatMoney(sourceAccount.currency, totalDebit)}
              </p>
            </div>
            <div className="text-right">
              <p className="text-[11px] text-neutral-500">Balance After</p>
              <p
                className={`font-mono font-bold tabular-nums ${
                  remainingBalance < 0 ? 'text-red-700' : 'text-emerald-800'
                }`}
              >
                {formatMoney(sourceAccount.currency, remainingBalance)}
              </p>
            </div>
          </div>
        )}
      </div>

      {errorMsg && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 space-y-1.5">
          <div className="flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
          {errorMsg.includes('Insufficient balance') && (
            <button
              type="button"
              onClick={() => {
                setRail('receive');
                setErrorMsg(null);
              }}
              className="text-xs font-bold text-[#B45309] underline"
            >
              Switch to Receive / Deposit to fund your account
            </button>
          )}
        </div>
      )}

      <button
        type="submit"
        disabled={reviewing}
        className="min-h-[48px] w-full inline-flex items-center justify-center gap-2 px-4 py-3 bg-[#43525E] hover:bg-[#34414B] disabled:opacity-60 text-white text-xs sm:text-sm font-bold rounded-xl transition-colors"
      >
        <span>
          {reviewing
            ? 'Verifying Account...'
            : rail === 'receive'
            ? 'Review Deposit Details'
            : 'Review Transfer Details'}
        </span>
        <ArrowRight className="w-4 h-4 text-[#F5B316]" />
      </button>
    </form>
  );
}
