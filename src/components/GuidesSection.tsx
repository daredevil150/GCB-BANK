import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  Building2,
  CheckCircle2,
  Cloud,
  Globe,
  IdCard,
  RotateCcw,
  ShieldCheck,
  Smartphone,
  Video,
} from 'lucide-react';
import {
  CURRENCY_SYMBOL,
  ExecuteTransactionInput,
  GcbAccountLookupResult,
  GcbTransferInput,
  SandboxAccount,
  SandboxTransaction,
} from '../hooks/useBankingSandbox';
import { TransferRail, TransferSystem } from './TransferSystem';
import { TransactionDetailModal } from './TransactionDetailModal';

interface GuidesSectionProps {
  onNavigate: (sectionId: string) => void;
  accounts: SandboxAccount[];
  transactions: SandboxTransaction[];
  selectedAccountIdForTx: string;
  onSelectAccountIdForTx: (accountId: string) => void;
  customerName?: string;
  customerPhone?: string;
  momoPaused?: boolean;
  momoPauseReason?: string;
  onLookupGcbAccount: (
    accountNumber: string
  ) => Promise<GcbAccountLookupResult | null>;
  onExecuteGcbTransfer: (input: GcbTransferInput) => Promise<SandboxTransaction>;
  onExecuteTransaction: (input: ExecuteTransactionInput) => Promise<SandboxTransaction>;
  onResetAccounts: () => Promise<void>;
  isCloudSynced: boolean;
  userEmail: string | null;
  onSignInToSync: () => Promise<void>;
  authBusy: boolean;
  loadingAccounts: boolean;
}

const ACCOUNT_STEPS = [
  {
    step: '01.',
    title: 'Prepare Your NIA Ghana Card',
    detail:
      'Have your valid National Identification Authority (NIA) Ghana Card ready. Under Bank of Ghana directives, your Ghana Card is the primary identity credential for new accounts and digital channel activation.',
  },
  {
    step: '02.',
    title: 'Complete Live Face Check & Mobile Verification',
    detail:
      'Complete a quick guided selfie liveness check right here during online sign-up, in the GCB Mobile App, or at any GCB branch biometric desk to match your identity before activating your Start-Up Account.',
  },
  {
    step: '03.',
    title: 'Choose Account Tier & Activate Cards',
    detail:
      'Select Standard Savings, Flexsave, Current, or Link2Home (Diaspora). Receive your account number, enable *422# USSD access, and request a Gh-link, Visa, or Mastercard debit card.',
  },
];

const TRANSFER_CHANNELS = {
  receive: {
    heading: 'Receiving Money in Ghana',
    subheading:
      'Receive international remittances and local transfers directly into your GCB account, G-Money wallet, or via cash pickup at 185+ branches.',
    methods: [
      {
        name: 'Direct to GCB Account / G-Money',
        partners: 'WorldRemit · Remitly · TapTap Send · PAPSS',
        timing: 'Instant – Same Day',
        requirement: 'Recipient GCB Account Number or G-Money Wallet + Name',
      },
      {
        name: 'Cash Pickup at Any GCB Branch',
        partners: 'Western Union · MoneyGram · Ria Money Transfer',
        timing: 'Minutes after transfer',
        requirement: 'MTCN / Reference Number + Original NIA Ghana Card',
      },
      {
        name: 'International SWIFT Wire',
        partners: 'Correspondent Global Banks',
        timing: '1 – 3 Business Days',
        requirement: 'SWIFT/BIC: GHCBGHAC · Branch Name · Account Number',
      },
    ],
  },
  send: {
    heading: 'Sending Money Locally & Cross-Border',
    subheading:
      'Send funds across Ghana or across Africa through official GCB digital banking channels and branch trade desks.',
    methods: [
      {
        name: 'GCB Mobile App & Internet Banking',
        partners: 'GhIPSS Instant Pay (GIP) · G-Money · Telco MoMo',
        timing: 'Instant 24/7',
        requirement: 'Registered GCB account with biometric or 2FA token approval',
      },
      {
        name: 'PAPSS Cross-Border Transfers',
        partners: 'Pan-African Payment & Settlement System',
        timing: 'Instant – Real-Time',
        requirement: 'Recipient African bank/wallet details in local currency',
      },
      {
        name: 'Zero-Data USSD (*422#)',
        partners: 'All Ghana Mobile Networks',
        timing: 'Instant 24/7',
        requirement: 'Active G-Money wallet or linked GCB account PIN',
      },
    ],
  },
};

export function GuidesSection({
  onNavigate,
  accounts,
  transactions,
  selectedAccountIdForTx,
  onSelectAccountIdForTx,
  customerName,
  customerPhone,
  momoPaused = false,
  momoPauseReason = '',
  onLookupGcbAccount,
  onExecuteGcbTransfer,
  onExecuteTransaction,
  onResetAccounts,
  isCloudSynced,
  userEmail,
  onSignInToSync,
  authBusy,
  loadingAccounts,
}: GuidesSectionProps) {
  // Web Transactions Workbench state
  const [ledgerFilter, setLedgerFilter] = useState<'all' | 'send' | 'receive'>('all');
  const [detailTxn, setDetailTxn] = useState<SandboxTransaction | null>(null);
  const [transferPreset, setTransferPreset] = useState<{
    rail: TransferRail;
    prefillRecipient?: {
      name?: string;
      accountNumber?: string;
      bankName?: string;
      routingCode?: string;
      amount?: number;
      note?: string;
    } | null;
    key: number;
  }>({ rail: 'gcb', prefillRecipient: null, key: 0 });

  // Official Guides tab state
  const [activeGuide, setActiveGuide] = useState<'account' | 'transfer'>('account');
  const [transferMode, setTransferMode] = useState<'receive' | 'send'>('receive');
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    if (!confirmReset) return;
    const timer = window.setTimeout(() => setConfirmReset(false), 5000);
    return () => window.clearTimeout(timer);
  }, [confirmReset]);

  const activeAccount =
    accounts.find((a) => a.id === selectedAccountIdForTx) ?? accounts[0] ?? null;

  useEffect(() => {
    if (accounts.length > 0 && !accounts.some((a) => a.id === selectedAccountIdForTx)) {
      onSelectAccountIdForTx(accounts[0].id);
    }
  }, [accounts, selectedAccountIdForTx, onSelectAccountIdForTx]);

  const filteredLedger = useMemo(() => {
    if (ledgerFilter === 'all') return transactions;
    return transactions.filter((t) => t.direction === ledgerFilter);
  }, [transactions, ledgerFilter]);

  const handleRepeatTransaction = (txn: SandboxTransaction) => {
    if (txn.accountId) {
      onSelectAccountIdForTx(txn.accountId);
    }
    const ch = txn.channel;
    const type = (txn.transferType || '').toLowerCase();
    let rail: TransferRail = 'gcb';
    if (txn.direction === 'receive') rail = 'receive';
    else if (type.includes('own')) rail = 'own';
    else if (ch === 'G-Money' || type.includes('mobile money')) rail = 'momo';
    else if (type.includes('other local') || type.includes('gip')) rail = 'local_bank';
    else if (ch === 'PAPSS Cross-Border' || ch === 'SWIFT Wire') rail = 'international';

    const cleanCounterparty = txn.counterparty
      .replace(/\s*\((WEB-[A-Z]{3}-[0-9]{4,8}|[0-9]{10,16})\)\s*$/i, '')
      .trim();

    setTransferPreset((prev) => ({
      rail,
      prefillRecipient: {
        name: cleanCounterparty || txn.counterparty,
        accountNumber: txn.recipientAccount || '',
        bankName: txn.recipientBank || '',
        routingCode: txn.routingCode || '',
        amount: txn.amount > 0 ? txn.amount : undefined,
        note: txn.note || '',
      },
      key: prev.key + 1,
    }));
    setDetailTxn(null);
    onNavigate('web-transactions');
  };

  const activeTransferData = TRANSFER_CHANNELS[transferMode];

  return (
    <section
      id="guides"
      className="scroll-mt-16 sm:scroll-mt-20 py-10 sm:py-16 bg-neutral-50 border-b border-neutral-200"
    >
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 space-y-12">
        {/* 1. Interactive Web Transactions Workbench */}
        <div id="web-transactions" className="scroll-mt-16 sm:scroll-mt-20">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
                Web Banking · Transfers &amp; Remittances
              </p>
              <h2 className="mt-1 font-display text-2xl sm:text-3xl font-bold tracking-tight text-neutral-950 text-balance">
                Send &amp; Receive Transactions in Web
              </h2>
              <p className="mt-1.5 text-sm text-neutral-600 max-w-2xl">
                Execute GCB-to-GCB transfers, Mobile Money payouts, local bank transfers, and inward remittances across your accounts with instant ledger updates.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              {isCloudSynced ? (
                <span className="inline-flex items-center gap-1.5 px-3 py-2 bg-emerald-50 border border-emerald-200 rounded-lg text-xs font-semibold text-emerald-800">
                  <Cloud className="w-3.5 h-3.5" />
                  <span>Synced: {userEmail}</span>
                </span>
              ) : (
                <button
                  type="button"
                  disabled={authBusy}
                  onClick={onSignInToSync}
                  className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2.5 bg-white hover:bg-neutral-100 border border-neutral-300 rounded-lg text-xs font-semibold text-neutral-900 transition-colors whitespace-nowrap"
                >
                  <Cloud className="w-3.5 h-3.5 text-[#D97706]" />
                  <span>Sign In with Google to Sync</span>
                </button>
              )}

              {accounts.length > 0 &&
                (confirmReset ? (
                  <div className="inline-flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmReset(false);
                        void onResetAccounts();
                      }}
                      className="min-h-[44px] inline-flex items-center gap-1.5 px-3 py-2.5 bg-red-600 hover:bg-red-700 text-white rounded-lg text-xs font-bold transition-colors whitespace-nowrap"
                    >
                      <span>Confirm Clear All</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmReset(false)}
                      className="min-h-[44px] inline-flex items-center px-3 py-2.5 bg-white hover:bg-neutral-100 border border-neutral-300 rounded-lg text-xs font-semibold text-neutral-700 transition-colors whitespace-nowrap"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmReset(true)}
                    className="min-h-[44px] inline-flex items-center gap-1.5 px-3 py-2.5 bg-white hover:bg-neutral-100 border border-neutral-300 rounded-lg text-xs font-semibold text-neutral-700 transition-colors whitespace-nowrap"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Clear All</span>
                  </button>
                ))}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left: Structured Multi-Rail Transfer System */}
            <div className="lg:col-span-5 bg-white border border-neutral-200 rounded-xl p-4 sm:p-6">
              <div className="flex items-center justify-between gap-2 pb-4 border-b border-neutral-200 mb-4">
                <div>
                  <h3 className="font-display text-base font-bold text-neutral-950">
                    Transfer &amp; Remittance Center
                  </h3>
                  <p className="text-[11px] text-neutral-500 mt-0.5">
                    3-step transfer flow: Setup → Review &amp; Confirm → Receipt
                  </p>
                </div>
                <span className="text-xs font-mono text-neutral-500">WEB</span>
              </div>

              {loadingAccounts ? (
                <p className="mt-4 text-xs text-neutral-500">
                  Loading your accounts...
                </p>
              ) : (
                <TransferSystem
                  key={transferPreset.key}
                  variant="web"
                  accounts={accounts}
                  selectedAccountId={activeAccount?.id ?? ''}
                  onSelectAccountId={onSelectAccountIdForTx}
                  customerName={customerName}
                  customerPhone={customerPhone}
                  momoPaused={momoPaused}
                  momoPauseReason={momoPauseReason}
                  initialRail={transferPreset.rail}
                  prefillRecipient={transferPreset.prefillRecipient}
                  onLookupGcbAccount={onLookupGcbAccount}
                  onExecuteGcbTransfer={onExecuteGcbTransfer}
                  onExecuteTransaction={onExecuteTransaction}
                  onNeedAccount={() => onNavigate('hero-account-creation')}
                  onOpenReceiptModal={(txn) => setDetailTxn(txn)}
                />
              )}
            </div>

            {/* Right: Accounts Summary + Live Transaction Ledger */}
            <div className="lg:col-span-7 bg-white border border-neutral-200 rounded-xl p-4 sm:p-6 flex flex-col justify-between gap-5">
              <div>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h3 className="font-display text-base sm:text-lg font-bold text-neutral-950">
                      Account Balances &amp; Transaction Ledger
                    </h3>
                    <p className="text-xs text-neutral-500 mt-0.5">
                      Balances update immediately after each web transfer or deposit.
                    </p>
                  </div>

                  <div className="grid grid-cols-3 sm:flex items-center gap-1 p-1 bg-neutral-100 rounded-lg w-full sm:w-auto">
                    {(['all', 'receive', 'send'] as const).map((tab) => (
                      <button
                        key={tab}
                        type="button"
                        onClick={() => setLedgerFilter(tab)}
                        className={`min-h-[40px] sm:min-h-0 px-3 py-2 sm:py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                          ledgerFilter === tab
                            ? 'bg-white text-neutral-950 shadow-xs'
                            : 'text-neutral-600 hover:text-neutral-950'
                        }`}
                      >
                        {tab === 'all'
                          ? 'All'
                          : tab === 'receive'
                          ? 'Received'
                          : 'Sent'}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Account Balance Tiles */}
                {accounts.length > 0 && (
                  <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {accounts.map((acc) => {
                      const isSelected = activeAccount?.id === acc.id;
                      return (
                        <button
                          key={acc.id}
                          type="button"
                          onClick={() => onSelectAccountIdForTx(acc.id)}
                          className={`text-left p-3.5 rounded-lg border transition-colors ${
                            isSelected
                              ? 'bg-[#F5B316]/15 border-[#F5B316]'
                              : 'bg-neutral-50 border-neutral-200 hover:bg-neutral-100'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 text-[11px] text-neutral-500">
                            <span>{acc.accountType}</span>
                            <span className="font-mono">{acc.accountNumber}</span>
                          </div>
                          <p className="mt-1 text-xs font-bold text-neutral-950 truncate">
                            {acc.accountLabel}
                          </p>
                          <p className="mt-1 font-mono text-base font-extrabold text-neutral-950 tabular-nums">
                            {CURRENCY_SYMBOL[acc.currency]}{' '}
                            {acc.balance.toLocaleString('en-GH', {
                              minimumFractionDigits: 2,
                              maximumFractionDigits: 2,
                            })}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Transaction History Cards (Mobile) & Table (Tablet/Desktop) */}
                <div className="mt-5">
                  {filteredLedger.length === 0 ? (
                    <div className="p-6 rounded-lg bg-neutral-50 border border-neutral-200 text-center text-xs text-neutral-500">
                      {accounts.length === 0
                        ? 'Create a web account above to view balances and ledger entries.'
                        : 'No transactions match this filter yet.'}
                    </div>
                  ) : (
                    <>
                      {/* Mobile Stacked Ledger Cards */}
                      <div className="sm:hidden divide-y divide-neutral-200 border border-neutral-200 rounded-lg bg-white">
                        {filteredLedger.slice(0, 12).map((txn) => {
                          const isSend = txn.direction === 'send';
                          const txnStatus = txn.status ?? 'completed';
                          return (
                            <button
                              key={txn.id}
                              type="button"
                              onClick={() => setDetailTxn(txn)}
                              className="w-full text-left p-3.5 space-y-1.5 hover:bg-neutral-50 transition-colors"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span
                                  className={`inline-flex items-center gap-1 text-xs font-semibold ${
                                    isSend ? 'text-neutral-900' : 'text-emerald-800'
                                  }`}
                                >
                                  {isSend ? (
                                    <ArrowUpRight className="w-3.5 h-3.5 text-neutral-700" />
                                  ) : (
                                    <ArrowDownLeft className="w-3.5 h-3.5 text-emerald-700" />
                                  )}
                                  <span>{txn.transferType || (isSend ? 'Sent' : 'Received')}</span>
                                  {txnStatus === 'pending' && (
                                    <span className="font-bold text-amber-700">· Pending</span>
                                  )}
                                  {txnStatus === 'cancelled' && (
                                    <span className="font-bold text-red-700">· Refunded</span>
                                  )}
                                </span>
                                <span
                                  className={`font-mono text-sm font-bold tabular-nums ${
                                    txnStatus === 'pending'
                                      ? 'text-amber-700'
                                      : isSend
                                      ? 'text-neutral-950'
                                      : 'text-emerald-800'
                                  }`}
                                >
                                  {isSend ? '-' : '+'} {CURRENCY_SYMBOL[txn.currency]}{' '}
                                  {txn.amount.toLocaleString('en-GH', {
                                    minimumFractionDigits: 2,
                                    maximumFractionDigits: 2,
                                  })}
                                </span>
                              </div>
                              <p className="text-sm font-semibold text-neutral-950 truncate">
                                {txn.counterparty}
                              </p>
                              <div className="flex items-center justify-between gap-2 text-[11px] text-neutral-500">
                                <span className="truncate">
                                  {txn.recipientBank || txn.channel}
                                  {txn.recipientAccount ? ` · ${txn.recipientAccount}` : ''}
                                </span>
                                <span className="font-mono shrink-0">{txn.reference}</span>
                              </div>
                            </button>
                          );
                        })}
                      </div>

                      {/* Desktop / Tablet Ledger Table */}
                      <div className="hidden sm:block overflow-x-auto border border-neutral-200 rounded-lg">
                        <table className="w-full text-left text-xs">
                          <thead className="bg-neutral-100 text-neutral-700 border-b border-neutral-200">
                            <tr>
                              <th className="py-2.5 px-3 font-semibold">Type</th>
                              <th className="py-2.5 px-3 font-semibold">Beneficiary &amp; Routing</th>
                              <th className="py-2.5 px-3 font-semibold">Reference</th>
                              <th className="py-2.5 px-3 font-semibold text-right">Amount</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-neutral-200 tabular-nums">
                            {filteredLedger.slice(0, 12).map((txn) => {
                              const isSend = txn.direction === 'send';
                              const txnStatus = txn.status ?? 'completed';
                              return (
                                <tr
                                  key={txn.id}
                                  onClick={() => setDetailTxn(txn)}
                                  className="hover:bg-neutral-50 cursor-pointer transition-colors"
                                >
                                  <td className="py-2.5 px-3 whitespace-nowrap">
                                    <span
                                      className={`inline-flex items-center gap-1 font-semibold ${
                                        isSend ? 'text-neutral-900' : 'text-emerald-800'
                                      }`}
                                    >
                                      {isSend ? (
                                        <ArrowUpRight className="w-3.5 h-3.5 text-neutral-700" />
                                      ) : (
                                        <ArrowDownLeft className="w-3.5 h-3.5 text-emerald-700" />
                                      )}
                                      <span>{isSend ? 'Sent' : 'Received'}</span>
                                      {txnStatus === 'pending' && (
                                        <span className="font-bold text-amber-700">
                                          · Pending
                                        </span>
                                      )}
                                      {txnStatus === 'cancelled' && (
                                        <span className="font-bold text-red-700">
                                          · Refunded
                                        </span>
                                      )}
                                    </span>
                                  </td>
                                  <td className="py-2.5 px-3">
                                    <p className="font-semibold text-neutral-950">
                                      {txn.counterparty}
                                    </p>
                                    <p className="text-[11px] text-neutral-500">
                                      {txn.transferType || txn.channel}
                                      {txn.recipientBank ? ` · ${txn.recipientBank}` : ''}
                                      {txn.recipientAccount ? ` (${txn.recipientAccount})` : ''}
                                    </p>
                                  </td>
                                  <td className="py-2.5 px-3 font-mono text-[11px] text-neutral-600 whitespace-nowrap">
                                    {txn.reference}
                                  </td>
                                  <td
                                    className={`py-2.5 px-3 font-mono font-bold text-right whitespace-nowrap ${
                                      txnStatus === 'pending'
                                        ? 'text-amber-700'
                                        : isSend
                                        ? 'text-neutral-950'
                                        : 'text-emerald-800'
                                    }`}
                                  >
                                    {isSend ? '-' : '+'} {CURRENCY_SYMBOL[txn.currency]}{' '}
                                    {txn.amount.toLocaleString('en-GH', {
                                      minimumFractionDigits: 2,
                                      maximumFractionDigits: 2,
                                    })}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </>
                  )}
                </div>
              </div>

              <p className="text-[11px] text-neutral-500 border-t border-neutral-100 pt-3">
                GCB Bank PLC web transfers operate with zero-deposit online accounts alongside the GCB Mobile App, ib.gcb.com.gh, and *422#.
              </p>
            </div>
          </div>
        </div>

        {/* 2. Official Account Registration, Ghana Card & Remittance Reference */}
        <div>
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
                Onboarding &amp; Remittance Reference
              </p>
              <h2 className="mt-1 font-display text-2xl sm:text-3xl font-bold tracking-tight text-neutral-950 text-balance">
                Account Registration, Ghana Card &amp; Money Transfer Guide
              </h2>
            </div>

            <div
              role="tablist"
              aria-label="Choose banking guide"
              className="grid grid-cols-2 sm:inline-flex items-center gap-1 p-1 bg-neutral-200/80 rounded-lg w-full md:w-auto"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeGuide === 'account'}
                onClick={() => setActiveGuide('account')}
                className={`min-h-[44px] sm:min-h-0 px-3 sm:px-3.5 py-2 text-xs font-semibold rounded-md transition-colors truncate ${
                  activeGuide === 'account'
                    ? 'bg-white text-neutral-950 shadow-xs'
                    : 'text-neutral-700 hover:text-neutral-950'
                }`}
              >
                Account &amp; Ghana Card
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeGuide === 'transfer'}
                onClick={() => setActiveGuide('transfer')}
                className={`min-h-[44px] sm:min-h-0 px-3 sm:px-3.5 py-2 text-xs font-semibold rounded-md transition-colors truncate ${
                  activeGuide === 'transfer'
                    ? 'bg-white text-neutral-950 shadow-xs'
                    : 'text-neutral-700 hover:text-neutral-950'
                }`}
              >
                Money Transfer &amp; Receiver
              </button>
            </div>
          </div>

          {activeGuide === 'account' ? (
            <div className="bg-white border border-neutral-200 rounded-xl overflow-hidden">
              <div className="grid grid-cols-1 lg:grid-cols-12">
                <div className="lg:col-span-5 bg-[#222222] text-white p-5 sm:p-8 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center gap-2 text-xs font-medium text-[#F5B316]">
                      <IdCard className="w-4 h-4" />
                      <span>Ghana Card &amp; Video Liveness Verification</span>
                    </div>
                    <h3 className="mt-3 font-display text-2xl font-bold tracking-tight text-balance">
                      Open Your GCB Account Online or in the Mobile App
                    </h3>
                    <p className="mt-3 text-sm text-neutral-300 leading-relaxed">
                      Sign up online above with your name, date of birth, mobile number, live face check, and Ghana Card number to automatically open your GCB Start-Up Account—or onboard at any GCB branch.
                    </p>
                  </div>

                  <div className="mt-6 pt-5 border-t border-white/10 space-y-2.5 text-xs text-neutral-300">
                    <p className="flex items-center gap-2">
                      <Video className="w-4 h-4 text-[#F5B316] shrink-0" />
                      <span>Live liveness verification handled inside the official mobile app</span>
                    </p>
                    <p className="flex items-center gap-2">
                      <ShieldCheck className="w-4 h-4 text-[#F5B316] shrink-0" />
                      <span>NIA Ghana Card biometric match before activation</span>
                    </p>
                  </div>
                </div>

                <div className="lg:col-span-7 p-5 sm:p-8 flex flex-col justify-between">
                  <div className="space-y-4">
                    {ACCOUNT_STEPS.map((item) => (
                      <div
                        key={item.step}
                        className="p-4 rounded-xl bg-neutral-50 border border-neutral-200"
                      >
                        <div className="flex items-baseline gap-2.5">
                          <span className="font-mono text-xs font-bold text-[#D97706]">
                            {item.step}
                          </span>
                          <h4 className="font-display text-base font-bold text-neutral-950">
                            {item.title}
                          </h4>
                        </div>
                        <p className="mt-1.5 text-xs sm:text-sm text-neutral-600 leading-relaxed">
                          {item.detail}
                        </p>
                      </div>
                    ))}
                  </div>

                  <div className="mt-6 pt-5 border-t border-neutral-200 flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-3">
                    <span className="text-xs text-neutral-500">
                      Need help linking an existing account? Visit any branch with your Ghana Card.
                    </span>
                    <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5 w-full sm:w-auto">
                      <button
                        type="button"
                        onClick={() => onNavigate('app-download')}
                        className="min-h-[44px] w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#F5B316] hover:bg-[#E0A10B] text-neutral-950 text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap"
                      >
                        <Smartphone className="w-4 h-4" />
                        <span>Download GCB App</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onNavigate('branches')}
                        className="min-h-[44px] w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-neutral-100 hover:bg-neutral-200 text-neutral-900 text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap"
                      >
                        <Building2 className="w-4 h-4" />
                        <span>Find Nearest Branch</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-white border border-neutral-200 rounded-xl p-5 sm:p-8">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-neutral-200">
                <div>
                  <div className="flex items-center gap-2 text-xs font-medium text-neutral-500">
                    <Globe className="w-4 h-4 text-[#D97706]" />
                    <span>Sender &amp; Receiver Channels · SWIFT: GHCBGHAC</span>
                  </div>
                  <h3 className="mt-1.5 font-display text-xl sm:text-2xl font-bold text-neutral-950">
                    {activeTransferData.heading}
                  </h3>
                  <p className="mt-1 text-sm text-neutral-600 max-w-2xl">
                    {activeTransferData.subheading}
                  </p>
                </div>

                <div className="grid grid-cols-2 sm:inline-flex items-center gap-1 p-1 bg-neutral-100 rounded-lg shrink-0 w-full sm:w-auto">
                  <button
                    type="button"
                    onClick={() => setTransferMode('receive')}
                    className={`min-h-[44px] sm:min-h-0 px-3 py-2 sm:py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                      transferMode === 'receive'
                        ? 'bg-[#F5B316] text-neutral-950'
                        : 'text-neutral-700 hover:text-neutral-950'
                    }`}
                  >
                    Receive Funds
                  </button>
                  <button
                    type="button"
                    onClick={() => setTransferMode('send')}
                    className={`min-h-[44px] sm:min-h-0 px-3 py-2 sm:py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                      transferMode === 'send'
                        ? 'bg-[#F5B316] text-neutral-950'
                        : 'text-neutral-700 hover:text-neutral-950'
                    }`}
                  >
                    Send Funds
                  </button>
                </div>
              </div>

              <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-4">
                {activeTransferData.methods.map((method) => (
                  <article
                    key={method.name}
                    className="p-5 rounded-xl bg-neutral-50 border border-neutral-200 flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 text-xs text-neutral-500">
                        <span>Settlement</span>
                        <span className="font-mono font-semibold text-neutral-900">
                          {method.timing}
                        </span>
                      </div>
                      <h4 className="mt-2 font-display text-base font-bold text-neutral-950">
                        {method.name}
                      </h4>
                      <p className="mt-1 text-xs font-medium text-[#B45309]">
                        {method.partners}
                      </p>
                    </div>

                    <div className="mt-4 pt-3 border-t border-neutral-200 flex items-start gap-2 text-xs text-neutral-700">
                      <CheckCircle2 className="w-4 h-4 text-[#D97706] shrink-0 mt-0.5" />
                      <span>{method.requirement}</span>
                    </div>
                  </article>
                ))}
              </div>

              <div className="mt-6 pt-5 border-t border-neutral-200 flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => onNavigate('fx-rates')}
                  className="min-h-[44px] inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-neutral-950 hover:underline underline-offset-4 decoration-[#F5B316] decoration-2"
                >
                  <span>Check Indicative FX Rates</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('app-download')}
                  className="min-h-[44px] w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#F5B316] hover:bg-[#E0A10B] text-neutral-950 text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap"
                >
                  <Smartphone className="w-4 h-4" />
                  <span>Send via GCB Mobile App</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
      <TransactionDetailModal
        transaction={detailTxn}
        accountNumber={
          detailTxn
            ? accounts.find((a) => a.id === detailTxn.accountId)?.accountNumber
            : undefined
        }
        customerName={customerName}
        onClose={() => setDetailTxn(null)}
        onRepeatTransfer={handleRepeatTransaction}
      />
    </section>
  );
}
