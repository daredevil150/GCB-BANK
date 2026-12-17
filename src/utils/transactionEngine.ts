export const MAX_TRANSACTION_AMOUNT = 1000000;
export const MAX_ACCOUNT_BALANCE = 10000000;
export const MAX_TRANSACTION_FEE = 50000;

export type EngineCurrency = 'GHS' | 'USD' | 'GBP' | 'EUR';
export type EngineVerificationStatus = 'pending' | 'verified' | 'rejected';
export type EngineTransactionStatus = 'completed' | 'pending' | 'cancelled';
export type EngineChannel =
  | 'GCB Instant'
  | 'G-Money'
  | 'PAPSS Cross-Border'
  | 'WorldRemit / Remitly'
  | 'SWIFT Wire'
  | 'Account Deposit'
  | 'Admin Adjustment';

export const CURRENCY_SYMBOL_MAP: Record<EngineCurrency, string> = {
  GHS: 'GH¢',
  USD: '$',
  GBP: '£',
  EUR: '€',
};

export function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function normalizeAccountNumber(raw: string): string {
  return raw.trim().toUpperCase().replace(/\s+/g, '');
}

export function isValidAccountNumber(raw: string): boolean {
  return /^(WEB-[A-Z]{3}-[0-9]{4,8}|[0-9]{10,16})$/.test(
    normalizeAccountNumber(raw)
  );
}

export function normalizeWalletPhone(raw: string): string {
  const cleaned = raw.trim().replace(/[\s\-()]/g, '');
  if (cleaned.startsWith('00')) {
    return `+${cleaned.slice(2)}`;
  }
  return cleaned;
}

export function isValidWalletPhone(raw: string): boolean {
  return /^[+0-9][0-9]{8,18}$/.test(normalizeWalletPhone(raw));
}

export function sanitizePersonName(
  raw: string | null | undefined,
  fallback = 'GCB Customer'
): string {
  const cleaned = (raw ?? '').trim().slice(0, 80);
  return cleaned.length >= 2 ? cleaned : fallback;
}

export function generateTransactionReference(): string {
  const ts = Date.now().toString(36).toUpperCase();
  const suffix = Math.floor(100 + Math.random() * 900);
  return `TXN-${ts}${suffix}`.slice(0, 32);
}

export function buildTokenizedBillNote(params: {
  billTitle: string;
  counterparty: string;
  direction: 'send' | 'receive';
  userNote: string;
}): string {
  const cleanNote = params.userNote.trim();
  if (params.direction !== 'send') {
    return cleanNote.slice(0, 140);
  }

  const titleLower = params.billTitle.toLowerCase();
  const counterpartyLower = params.counterparty.toLowerCase();

  if (titleLower.includes('cardless')) {
    const otp = `${Math.floor(100 + Math.random() * 900)}-${Math.floor(100 + Math.random() * 900)}`;
    const tokenPart = `ATM Cash-Out Token: ${otp} (Valid 24h)`;
    const prefix = cleanNote ? `${cleanNote.slice(0, 80)} · ` : '';
    return `${prefix}${tokenPart}`.slice(0, 140);
  }

  if (titleLower.includes('ecg') || counterpartyLower.includes('ecg')) {
    const seg = () => String(Math.floor(1000 + Math.random() * 9000));
    const meterToken = `${seg()}-${seg()}-${seg()}-${seg()}-${seg()}`;
    const tokenPart = `ECG Token: ${meterToken}`;
    const prefix = cleanNote ? `${cleanNote.slice(0, 80)} · ` : '';
    return `${prefix}${tokenPart}`.slice(0, 140);
  }

  return cleanNote.slice(0, 140);
}

export interface TransactionValidationAccount {
  id: string;
  accountLabel: string;
  accountNumber: string;
  ownerName?: string;
  currency: EngineCurrency;
  balance: number;
  verificationStatus: EngineVerificationStatus;
}

export interface TransactionValidationInput {
  sourceAccount: TransactionValidationAccount;
  targetInternal?: TransactionValidationAccount;
  direction: 'send' | 'receive';
  channel: EngineChannel;
  counterparty: string;
  amount: number;
  fee?: number;
  note?: string;
  transferType?: string;
  recipientBank?: string;
  recipientAccount?: string;
  routingCode?: string;
  momoPaused?: boolean;
}

export interface ComputedTransactionPlan {
  amount: number;
  fee: number;
  totalDebit: number;
  nextSourceBalance: number;
  nextTargetBalance?: number;
  counterparty: string;
  note: string;
  transferType?: string;
  recipientBank?: string;
  recipientAccount?: string;
  routingCode?: string;
  status: EngineTransactionStatus;
}

export function validateAndComputeTransaction(
  input: TransactionValidationInput
): ComputedTransactionPlan {
  const { sourceAccount, targetInternal, direction, channel } = input;

  if (direction === 'send' && sourceAccount.verificationStatus === 'rejected') {
    throw new Error(
      'This account verification was rejected by Admin and cannot send funds.'
    );
  }

  const amount = round2(input.amount);
  if (!Number.isFinite(amount) || amount <= 0 || amount > MAX_TRANSACTION_AMOUNT) {
    throw new Error('Amount must be greater than 0 and up to 1,000,000.');
  }

  const fee = round2(
    direction === 'send' &&
      typeof input.fee === 'number' &&
      Number.isFinite(input.fee)
      ? Math.max(0, Math.min(MAX_TRANSACTION_FEE, input.fee))
      : 0
  );
  const totalDebit = round2(amount + fee);

  if (direction === 'send' && totalDebit > sourceAccount.balance) {
    throw new Error(
      `Insufficient balance in ${sourceAccount.accountLabel}. Needed: ${CURRENCY_SYMBOL_MAP[sourceAccount.currency]} ${totalDebit.toFixed(2)}, Available: ${CURRENCY_SYMBOL_MAP[sourceAccount.currency]} ${sourceAccount.balance.toFixed(2)}.`
    );
  }

  if (targetInternal) {
    if (direction !== 'send') {
      throw new Error('Target internal account is only supported for outgoing transfers.');
    }
    if (targetInternal.id === sourceAccount.id) {
      throw new Error('Source and destination accounts must be different.');
    }
    if (targetInternal.currency !== sourceAccount.currency) {
      throw new Error(
        `Internal transfers require matching currency (${sourceAccount.currency}).`
      );
    }
    if (targetInternal.verificationStatus === 'rejected') {
      throw new Error('Destination GCB account is currently restricted.');
    }
  }

  const counterparty = (() => {
    if (!targetInternal) {
      return input.counterparty.trim().slice(0, 80);
    }
    const suffix = ` (${targetInternal.accountNumber})`;
    const maxNameLen = Math.max(2, 80 - suffix.length);
    const cleanTargetName = sanitizePersonName(
      targetInternal.ownerName,
      targetInternal.accountLabel || 'GCB Account'
    ).slice(0, maxNameLen);
    return `${cleanTargetName}${suffix}`.slice(0, 80);
  })();

  if (counterparty.length < 2) {
    throw new Error('Enter a recipient or sender name (2–80 characters).');
  }

  const nextSourceBalance = round2(
    direction === 'send'
      ? sourceAccount.balance - totalDebit
      : sourceAccount.balance + amount
  );

  if (nextSourceBalance < 0) {
    throw new Error('Transaction would result in a negative account balance.');
  }

  if (nextSourceBalance > MAX_ACCOUNT_BALANCE) {
    throw new Error(
      'Resulting account balance exceeds maximum limit of 10,000,000.'
    );
  }

  let nextTargetBalance: number | undefined;
  if (targetInternal) {
    nextTargetBalance = round2(targetInternal.balance + amount);
    if (nextTargetBalance > MAX_ACCOUNT_BALANCE) {
      throw new Error(
        'Destination account balance would exceed the maximum limit of 10,000,000.'
      );
    }
  }

  const rawTransferType = input.transferType?.trim().slice(0, 48);
  const rawRecipientBank = input.recipientBank?.trim().slice(0, 80);
  const rawRecipientAccount = (
    targetInternal ? targetInternal.accountNumber : input.recipientAccount
  )
    ?.trim()
    .slice(0, 40);
  const rawRoutingCode = input.routingCode?.trim().slice(0, 32);

  const isMomoHold =
    direction === 'send' && channel === 'G-Money' && Boolean(input.momoPaused);

  return {
    amount,
    fee,
    totalDebit,
    nextSourceBalance,
    nextTargetBalance,
    counterparty,
    note: (input.note ?? '').trim().slice(0, 140),
    ...(rawTransferType && rawTransferType.length >= 2
      ? { transferType: rawTransferType }
      : {}),
    ...(rawRecipientBank && rawRecipientBank.length >= 2
      ? { recipientBank: rawRecipientBank }
      : {}),
    ...(rawRecipientAccount && rawRecipientAccount.length >= 4
      ? { recipientAccount: rawRecipientAccount }
      : {}),
    ...(rawRoutingCode && rawRoutingCode.length >= 2
      ? { routingCode: rawRoutingCode }
      : {}),
    status: isMomoHold ? 'pending' : 'completed',
  };
}

export function validateAndComputeAdminAdjustment(params: {
  currentBalance: number;
  currency: EngineCurrency;
  mode: 'add' | 'reduce';
  amount: number;
  note?: string;
}): {
  amount: number;
  nextBalance: number;
  counterparty: string;
  transferType: string;
  note: string;
} {
  const amount = round2(params.amount);
  if (!Number.isFinite(amount) || amount <= 0 || amount > MAX_TRANSACTION_AMOUNT) {
    throw new Error(
      'Adjustment amount must be greater than 0 and up to 1,000,000.'
    );
  }
  if (params.mode === 'reduce' && amount > params.currentBalance) {
    throw new Error(
      `Cannot reduce more than available balance (${CURRENCY_SYMBOL_MAP[params.currency]} ${params.currentBalance.toFixed(2)}).`
    );
  }

  const nextBalance = round2(
    params.mode === 'add'
      ? params.currentBalance + amount
      : params.currentBalance - amount
  );
  if (nextBalance > MAX_ACCOUNT_BALANCE) {
    throw new Error(
      'Resulting account balance exceeds maximum limit of 10,000,000.'
    );
  }

  return {
    amount,
    nextBalance,
    counterparty:
      params.mode === 'add' ? 'Admin Account Credit' : 'Admin Account Debit',
    transferType: params.mode === 'add' ? 'Admin Credit' : 'Admin Debit',
    note: (
      params.note?.trim() ||
      (params.mode === 'add'
        ? 'Admin balance addition'
        : 'Admin balance reduction')
    ).slice(0, 140),
  };
}

export function validateAndComputeMomoStatusTransition(params: {
  currentStatus: EngineTransactionStatus;
  nextStatus: EngineTransactionStatus;
  amount: number;
  fee?: number;
  existingNote: string;
  currentAccountBalance?: number;
}): {
  changed: boolean;
  refundTotal: number;
  refundedBalance?: number;
  nextNote: string;
} {
  if (params.currentStatus === params.nextStatus) {
    return {
      changed: false,
      refundTotal: 0,
      nextNote: params.existingNote,
    };
  }
  if (params.currentStatus === 'cancelled') {
    throw new Error('Cancelled and refunded withdrawals cannot be modified.');
  }

  const safeFee =
    typeof params.fee === 'number' && Number.isFinite(params.fee)
      ? Math.max(0, params.fee)
      : 0;
  const refundTotal = round2(params.amount + safeFee);
  const baseNote = params.existingNote
    .trim()
    .replace(/\s*\[(Held|Released|Cancelled).*?\]$/i, '')
    .trim();
  const statusSuffix =
    params.nextStatus === 'pending'
      ? '[Held on Pending by Admin]'
      : params.nextStatus === 'completed'
      ? '[Released by Admin]'
      : '[Cancelled & Refunded by Admin]';

  const maxBaseLen = Math.max(0, 140 - statusSuffix.length - 1);
  const nextNote = [baseNote.slice(0, maxBaseLen).trim(), statusSuffix]
    .filter(Boolean)
    .join(' ')
    .slice(0, 140);

  let refundedBalance: number | undefined;
  if (
    params.nextStatus === 'cancelled' &&
    typeof params.currentAccountBalance === 'number'
  ) {
    refundedBalance = round2(params.currentAccountBalance + refundTotal);
    if (refundedBalance > MAX_ACCOUNT_BALANCE) {
      throw new Error('Refund exceeds maximum account balance limit.');
    }
  }

  return {
    changed: true,
    refundTotal,
    refundedBalance,
    nextNote,
  };
}
