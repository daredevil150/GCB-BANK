import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowDownLeft,
  ArrowUpRight,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Printer,
  RotateCcw,
  X,
} from 'lucide-react';
import { CURRENCY_SYMBOL, SandboxTransaction } from '../hooks/useBankingSandbox';

interface TransactionDetailModalProps {
  transaction: SandboxTransaction | null;
  accountNumber?: string;
  customerName?: string;
  onClose: () => void;
  onRepeatTransfer?: (transaction: SandboxTransaction) => void;
}

function formatMoney(currency: SandboxTransaction['currency'], amount: number): string {
  const symbol = currency === 'GHS' ? 'GHS' : CURRENCY_SYMBOL[currency];
  return `${symbol} ${amount.toLocaleString('en-GH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatDateTime(ms: number): string {
  const d = new Date(ms);
  return d.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

export function TransactionDetailModal({
  transaction,
  accountNumber,
  customerName,
  onClose,
  onRepeatTransfer,
}: TransactionDetailModalProps) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setCopied(false);
    if (!transaction) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [transaction, onClose]);

  if (!transaction) return null;

  const isSend = transaction.direction === 'send';
  const txnStatus = transaction.status ?? 'completed';
  const statusLabel =
    txnStatus === 'pending'
      ? 'Pending Admin Clearance'
      : txnStatus === 'cancelled'
      ? 'Cancelled & Refunded'
      : isSend
      ? 'Completed'
      : 'Credited';
  const fee = transaction.fee ?? 0;
  const totalAmount = isSend ? transaction.amount + fee : transaction.amount;
  const effectiveSenderAcc =
    transaction.senderAccountNumber || accountNumber || 'GCB Account';
  const effectiveBank =
    transaction.recipientBank ||
    (transaction.channel === 'G-Money'
      ? 'Mobile Money / G-Money'
      : transaction.channel === 'GCB Instant'
      ? 'GCB Bank PLC'
      : transaction.channel);

  const handleCopyReceipt = async () => {
    const lines = [
      'GCB BANK PLC — TRANSACTION RECEIPT',
      `Reference: ${transaction.reference}`,
      `Status: ${statusLabel}`,
      `Date: ${formatDateTime(transaction.createdAtMs)}`,
      `Type: ${transaction.transferType || transaction.channel}`,
      `Account: ${transaction.accountLabel} (${effectiveSenderAcc})`,
      `${isSend ? 'Recipient' : 'Sender'}: ${transaction.counterparty}`,
      `Bank / Network: ${effectiveBank}`,
      ...(transaction.recipientAccount
        ? [`Destination Account: ${transaction.recipientAccount}`]
        : []),
      ...(transaction.routingCode ? [`Routing / SWIFT: ${transaction.routingCode}`] : []),
      `Amount: ${formatMoney(transaction.currency, transaction.amount)}`,
      ...(fee > 0 ? [`Fee: ${formatMoney(transaction.currency, fee)}`] : []),
      `${isSend ? 'Total Debited' : 'Total Credited'}: ${formatMoney(
        transaction.currency,
        totalAmount
      )}`,
      ...(typeof transaction.balanceAfter === 'number'
        ? [`Balance After: ${formatMoney(transaction.currency, transaction.balanceAfter)}`]
        : []),
      ...(transaction.note ? [`Narration: ${transaction.note}`] : []),
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked in restricted frame
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Transaction Receipt Details"
    >
      <div
        className="fixed inset-0 bg-neutral-950/60 backdrop-blur-xs print:hidden"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="gcb-printable-receipt relative z-10 w-full sm:max-w-lg max-h-[92vh] bg-white rounded-t-3xl sm:rounded-2xl border border-neutral-200 shadow-2xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="bg-[#43525E] text-white px-5 py-4 flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#F5B316]">
              GCB Bank PLC · Transaction Receipt
            </p>
            <h2 className="font-display text-base sm:text-lg font-bold truncate">
              {transaction.transferType || transaction.channel}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close transaction receipt"
            className="print:hidden w-11 h-11 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center text-white shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-5 overflow-y-auto print:overflow-visible">
          {/* Amount Hero */}
          <div className="text-center space-y-1.5 pb-4 border-b border-neutral-200">
            <div
              className={`inline-flex items-center gap-1.5 text-xs font-bold ${
                isSend ? 'text-neutral-700' : 'text-emerald-700'
              }`}
            >
              {isSend ? (
                <ArrowUpRight className="w-4 h-4" />
              ) : (
                <ArrowDownLeft className="w-4 h-4" />
              )}
              <span>{isSend ? 'Outgoing Transfer' : 'Inward Credit'}</span>
              <span aria-hidden="true">·</span>
              {txnStatus === 'pending' ? (
                <span className="inline-flex items-center gap-1 text-amber-700">
                  <Clock className="w-3.5 h-3.5" />
                  <span>{statusLabel}</span>
                </span>
              ) : txnStatus === 'cancelled' ? (
                <span className="inline-flex items-center gap-1 text-red-700">
                  <AlertCircle className="w-3.5 h-3.5" />
                  <span>{statusLabel}</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-emerald-700">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{statusLabel}</span>
                </span>
              )}
            </div>

            <p
              className={`font-mono text-2xl sm:text-3xl font-extrabold tabular-nums ${
                isSend ? 'text-neutral-950' : 'text-emerald-800'
              }`}
            >
              {isSend ? '-' : '+'} {formatMoney(transaction.currency, transaction.amount)}
            </p>
            <p className="text-xs text-neutral-500 font-mono tabular-nums">
              {formatDateTime(transaction.createdAtMs)}
            </p>
          </div>

          {/* Structured Audit Rows */}
          <dl className="divide-y divide-neutral-100 text-xs sm:text-sm">
            <div className="py-2.5 flex items-start justify-between gap-4">
              <dt className="text-neutral-500 shrink-0">Reference ID</dt>
              <dd className="font-mono font-bold text-neutral-950 text-right break-all">
                {transaction.reference}
              </dd>
            </div>

            <div className="py-2.5 flex items-start justify-between gap-4">
              <dt className="text-neutral-500 shrink-0">
                {isSend ? 'From Account' : 'Credited Account'}
              </dt>
              <dd className="text-right">
                <p className="font-semibold text-neutral-950">
                  {transaction.accountLabel}
                  {customerName ? ` · ${customerName}` : ''}
                </p>
                <p className="font-mono text-xs text-neutral-500 tabular-nums">
                  {effectiveSenderAcc}
                </p>
              </dd>
            </div>

            <div className="py-2.5 flex items-start justify-between gap-4">
              <dt className="text-neutral-500 shrink-0">
                {isSend ? 'Beneficiary' : 'Sender / Source'}
              </dt>
              <dd className="font-semibold text-neutral-950 text-right break-words max-w-[260px]">
                {transaction.counterparty}
              </dd>
            </div>

            <div className="py-2.5 flex items-start justify-between gap-4">
              <dt className="text-neutral-500 shrink-0">Bank / Network</dt>
              <dd className="font-medium text-neutral-900 text-right">
                {effectiveBank}
              </dd>
            </div>

            {transaction.recipientAccount && (
              <div className="py-2.5 flex items-start justify-between gap-4">
                <dt className="text-neutral-500 shrink-0">
                  {isSend ? 'Destination Account' : 'Account Number'}
                </dt>
                <dd className="font-mono font-semibold text-neutral-950 text-right tabular-nums">
                  {transaction.recipientAccount}
                </dd>
              </div>
            )}

            <div className="py-2.5 flex items-start justify-between gap-4">
              <dt className="text-neutral-500 shrink-0">Channel &amp; Routing</dt>
              <dd className="text-right text-neutral-900">
                {transaction.channel}
                {transaction.routingCode ? ` · ${transaction.routingCode}` : ''}
              </dd>
            </div>

            <div className="py-2.5 flex items-start justify-between gap-4">
              <dt className="text-neutral-500 shrink-0">Transfer Amount</dt>
              <dd className="font-mono font-semibold text-neutral-950 text-right tabular-nums">
                {formatMoney(transaction.currency, transaction.amount)}
              </dd>
            </div>

            <div className="py-2.5 flex items-start justify-between gap-4">
              <dt className="text-neutral-500 shrink-0">Channel Fee</dt>
              <dd className="font-mono font-medium text-neutral-800 text-right tabular-nums">
                {fee === 0 ? 'Free (0.00)' : formatMoney(transaction.currency, fee)}
              </dd>
            </div>

            <div className="py-2.5 flex items-start justify-between gap-4">
              <dt className="font-semibold text-neutral-800 shrink-0">
                {isSend ? 'Total Debited' : 'Total Credited'}
              </dt>
              <dd className="font-mono font-bold text-neutral-950 text-right tabular-nums">
                {formatMoney(transaction.currency, totalAmount)}
              </dd>
            </div>

            {typeof transaction.balanceAfter === 'number' && (
              <div className="py-2.5 flex items-start justify-between gap-4">
                <dt className="text-neutral-500 shrink-0">Balance After</dt>
                <dd className="font-mono font-bold text-neutral-950 text-right tabular-nums">
                  {formatMoney(transaction.currency, transaction.balanceAfter)}
                </dd>
              </div>
            )}

            <div className="py-2.5 flex items-start justify-between gap-4">
              <dt className="text-neutral-500 shrink-0">Narration</dt>
              <dd className="text-neutral-800 text-right max-w-[260px] break-words">
                {transaction.note || '—'}
              </dd>
            </div>
          </dl>

          {/* Print-only Verification Footer */}
          <p className="hidden print:block pt-4 border-t border-neutral-200 text-[11px] text-neutral-500 text-center">
            Generated by GCB Bank PLC Digital Banking · Toll-Free: 0800 422 422 · SWIFT: GHCBGHAC
          </p>

          {/* Actions */}
          <div className="print:hidden pt-2 flex flex-col sm:flex-row gap-2.5">
            <button
              type="button"
              onClick={() => void handleCopyReceipt()}
              className="min-h-[44px] flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-neutral-100 hover:bg-neutral-200 text-neutral-950 text-xs sm:text-sm font-semibold rounded-xl transition-colors"
            >
              {copied ? (
                <>
                  <Check className="w-4 h-4 text-emerald-700" />
                  <span>Receipt Copied</span>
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
              className="min-h-[44px] flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-neutral-100 hover:bg-neutral-200 text-neutral-950 text-xs sm:text-sm font-semibold rounded-xl transition-colors"
            >
              <Printer className="w-4 h-4" />
              <span>Print Receipt</span>
            </button>

            {onRepeatTransfer && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onRepeatTransfer(transaction);
                }}
                className="min-h-[44px] flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#F5B316] hover:bg-[#E0A10B] text-neutral-950 text-xs sm:text-sm font-bold rounded-xl transition-colors"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Repeat</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
