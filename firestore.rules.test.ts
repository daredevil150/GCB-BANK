/**
 * Security Rules Specification Verification Matrix (Payload-First TDD).
 * Verifies all Dirty Dozen+ adversarial payloads against firestore.rules invariants.
 */

export interface RuleTestScenario {
  id: string;
  name: string;
  collectionPath: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  expected: 'PERMISSION_DENIED';
  reason: string;
}

export const DIRTY_DOZEN_SCENARIOS: RuleTestScenario[] = [
  {
    id: 'dd-01',
    name: 'Unauthenticated document write',
    collectionPath: '/documents/doc1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    reason: 'Requires isAdmin() with verified email.',
  },
  {
    id: 'dd-02',
    name: 'Executable .apk storagePath injection',
    collectionPath: '/documents/doc2',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    reason: 'storagePath must match ^documents/[a-zA-Z0-9_\\-]+/[a-zA-Z0-9_\\-]+\\.pdf$',
  },
  {
    id: 'dd-03',
    name: 'Non-PDF mimeType injection',
    collectionPath: '/documents/doc3',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    reason: 'mimeType must strictly equal application/pdf.',
  },
  {
    id: 'dd-04',
    name: 'Shadow field injection on CustomerDocument',
    collectionPath: '/documents/doc4',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    reason: 'keys().hasOnly(...) rejects unapproved shadow keys.',
  },
  {
    id: 'dd-05',
    name: 'Non-admin authenticated user creating document',
    collectionPath: '/documents/doc5',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    reason: 'Only verified admin can publish documents.',
  },
  {
    id: 'dd-06',
    name: 'Unverified admin email spoof attempt',
    collectionPath: '/documents/doc6',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    reason: 'isAdmin() requires request.auth.token.email_verified == true.',
  },
  {
    id: 'dd-07',
    name: 'Inquiry userId identity spoofing',
    collectionPath: '/inquiries/inq1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    reason: 'incoming().userId must equal request.auth.uid.',
  },
  {
    id: 'dd-08',
    name: 'Inquiry status shortcutting to resolved on create',
    collectionPath: '/inquiries/inq2',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    reason: 'New inquiries must start with status == "open".',
  },
  {
    id: 'dd-09',
    name: 'Client-forged createdAt timestamp',
    collectionPath: '/inquiries/inq3',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    reason: 'createdAt and updatedAt must equal request.time.',
  },
  {
    id: 'dd-10',
    name: 'Cross-user inquiry list scraping without owner filter',
    collectionPath: '/inquiries',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
    reason: 'allow list enforces resource.data.userId == request.auth.uid || isAdmin().',
  },
  {
    id: 'dd-11',
    name: 'Non-admin update on resolved inquiry (terminal lock)',
    collectionPath: '/inquiries/inq4',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    reason: 'existing().status != "resolved" blocks edits once resolved.',
  },
  {
    id: 'dd-12',
    name: 'Invalid document ID poisoning',
    collectionPath: '/users/user1/bookmarks/bad..id!!',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    reason: 'isValidId(bookmarkId) enforces ^[a-zA-Z0-9_\\-]+$ and <= 128 chars.',
  },
  {
    id: 'dd-13',
    name: 'Self-verification privilege escalation by non-admin owner',
    collectionPath: '/users/user1/web_accounts/acc1',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    reason: 'Owners cannot modify verificationStatus; only isAdmin() may verify accounts.',
  },
  {
    id: 'dd-14',
    name: 'Non-admin list scraping on GCB account directory',
    collectionPath: '/gcb_account_directory',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
    reason: 'allow list on /gcb_account_directory strictly requires isAdmin().',
  },
  {
    id: 'dd-15',
    name: 'Unauthorized user claiming another user GCB transfer voucher',
    collectionPath: '/gcb_transfers/tr1',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    reason: 'Only recipientUid with atomic account credit or isAdmin() can mark credited.',
  },
  {
    id: 'dd-16',
    name: 'Cross-user PII read on GCB enrollment profile',
    collectionPath: '/users/user1/profile/enrollment',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
    reason: 'Owner-isolated PII profile strictly requires isOwner(userId) || isAdmin().',
  },
  {
    id: 'dd-17',
    name: 'Profile sign-up without completed live face verification',
    collectionPath: '/users/user1/profile/enrollment',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    reason: 'faceVerified must be strictly true on enrollment creation.',
  },
  {
    id: 'dd-18',
    name: 'Malformed Ghana Card number on profile enrollment',
    collectionPath: '/users/user1/profile/enrollment',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    reason: 'ghanaCardNumber must match ^GHA-[0-9]{9}-[0-9]$.',
  },
  {
    id: 'dd-19',
    name: 'Negative fee or oversized recipientAccount on WebTransaction',
    collectionPath: '/users/user1/web_transactions/txn1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    reason: 'isValidWebTransaction bounds fee [0..50000] and recipientAccount [4..40].',
  },
  {
    id: 'dd-20',
    name: 'Non-admin write to service_controls banking_status banner or MoMo pause',
    collectionPath: '/service_controls/banking_status',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    reason: 'Only verified admin (isAdmin()) can modify service_controls.',
  },
  {
    id: 'dd-21',
    name: 'Non-admin modifying transaction status or amount',
    collectionPath: '/users/user1/web_transactions/txn1',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    reason: 'Only isAdmin() may update transaction status/note; amounts remain immutable.',
  },
  {
    id: 'dd-22',
    name: 'Malformed phone number on GCB customer enrollment profile',
    collectionPath: '/users/user1/profile/enrollment',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    reason: 'phoneNumber must match ^[+0-9][0-9]{8,18}$ when supplied.',
  },
  {
    id: 'dd-23',
    name: 'Unsafe javascript: URI scheme on app download link',
    collectionPath: '/app_links/gcb-mobile',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    reason: 'googlePlayUrl and appStoreUrl must match ^https?://[^\\s]+$ (8–2048 chars).',
  },
];

