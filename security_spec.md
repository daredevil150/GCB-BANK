# Security Specification & Payload-First TDD

## 1. Data Invariants
1. **PDF-Only Document Integrity**: Documents stored in `/documents/{documentId}` must have `mimeType == "application/pdf"`, a `storagePath` matching `^documents/[a-zA-Z0-9_\\-]+/[a-zA-Z0-9_\\-]+\\.pdf$`, and `uploadedBy == request.auth.uid`. Executable extensions (`.apk`, `.exe`, `.ipa`, `.sh`) are unconditionally rejected.
2. **Admin-Only Document Publishing**: Only verified admins (`request.auth.token.email_verified == true` and either the bootstrapped admin email or `/admins/{uid}`) may create, update, or delete `/documents/{documentId}` records.
3. **Owner-Isolated Inquiries**: Every `/inquiries/{inquiryId}` document must have `userId == request.auth.uid` on creation, immutable `userId` and `createdAt`, initial `status == "open"`, and strict read/list isolation so users can only view their own inquiries (unless `isAdmin()`).
4. **Terminal State Lock**: Once an inquiry reaches `status == "resolved"`, non-admin users cannot reopen or modify it.
5. **Bookmark Ownership**: `/users/{userId}/bookmarks/{bookmarkId}` enforces `userId == request.auth.uid` in both path and payload.
6. **Strict Timestamp Integrity**: All `createdAt` and `updatedAt` fields must equal `request.time` on creation/update.
7. **Web Account, Verification & Ledger Isolation**: `/users/{userId}/web_accounts/{accountId}` and `/users/{userId}/web_transactions/{transactionId}` are scoped to `isOwner(userId) || isAdmin()`, enforce bounded numeric ranges (`balance >= 0 && balance <= 10000000`, `amount > 0 && amount <= 1000000`), prevent self-verification (only `isAdmin()` may transition `verificationStatus` to `'verified'` or `'rejected'`), and require `existsAfter(...)` linking every transaction to a valid `WebAccount`.
8. **Non-PII GCB Directory & Cross-User Transfer Vouchers**: `/gcb_account_directory/{accountNumber}` stores zero PII (no email, phone, or balance), allows `get` by verified users for exact account-number lookup while restricting `list` strictly to `isAdmin()`. `/gcb_transfers/{transferId}` requires `senderUid == request.auth.uid`, `status == 'pending'` on creation, atomic debit on sender's account, and only `recipientUid` (with `existsAfter` crediting recipient's account) or `isAdmin()` may transition `pending -> credited`.
9. **GCB Customer Sign-Up Profile PII Isolation**: `/users/{userId}/profile/{profileId}` (`profileId == 'enrollment'`) stores personal enrollment metadata (`fullName`, `birthdate`, `phoneNumber` matching `^[+0-9][0-9]{8,18}$`, `faceVerified`, `ghanaCardNumber` matching `^GHA-[0-9]{9}-[0-9]$`) strictly readable and writable only by `isOwner(userId) || isAdmin()`, enforces `faceVerified == true` on creation, and binds timestamps to `request.time`. Phone numbers never appear in `/gcb_account_directory`.
10. **Service Controls & Admin Transaction Queue Governance**: `/service_controls/banking_status` is publicly readable for live dashboard maintenance banners and MoMo pause notices, while writes (`create`, `update`, `delete`) require `isAdmin()`. On `/users/{userId}/web_transactions/{transactionId}`, only `isAdmin()` may `update` `'status'` (`'completed' | 'pending' | 'cancelled'`) and `'note'`, with all monetary fields immutable.
11. **Admin-Managed App Download Links**: `/app_links/{appId}` (`appId in ['gcb-mobile', 'g-money']`) allows verified admins (`isAdmin()`) to set any valid `http://` or `https://` download link (8–2048 chars, matching `^https?://[^\\s]+$`) while unconditionally rejecting non-admin writes and unsafe URI schemes (`javascript:`, `data:`).

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated Document Write**: `{ title: "Fake Tariff", mimeType: "application/pdf" }` without `request.auth` -> `PERMISSION_DENIED`.
2. **Executable / APK Disguise**: `/documents/evil1` with `storagePath: "documents/u1/app.apk"` -> `PERMISSION_DENIED`.
3. **Non-PDF MIME Type**: `/documents/doc2` with `mimeType: "application/vnd.android.package-archive"` -> `PERMISSION_DENIED`.
4. **Shadow Field Injection on Document**: `/documents/doc3` with extra `{ isOfficial: true }` -> `PERMISSION_DENIED`.
5. **Non-Admin Document Upload**: Standard authenticated user creates `/documents/doc4` -> `PERMISSION_DENIED`.
6. **Unverified Admin Email Spoof**: User with `email == 'balhassan150@gmail.com'` and `email_verified: false` -> `PERMISSION_DENIED`.
7. **Inquiry Identity Spoofing**: User A attempts to create `/inquiries/inq1` with `userId: "userB"` -> `PERMISSION_DENIED`.
8. **Inquiry Status Shortcutting**: User creates `/inquiries/inq2` directly with `status: "resolved"` -> `PERMISSION_DENIED`.
9. **Client Timestamp Forgery**: Creating `/inquiries/inq3` with a backdated `createdAt` instead of `request.time` -> `PERMISSION_DENIED`.
10. **PII / Cross-User Inquiry Read**: User B attempts `get` or unfiltered `list` on `/inquiries` owned by User A -> `PERMISSION_DENIED`.
11. **Terminal State Bypass**: Non-admin attempts to edit `/inquiries/inq4` after `status == "resolved"` -> `PERMISSION_DENIED`.
12. **Self-Verification Privilege Escalation**: Non-admin account owner creates or updates `/users/{userId}/web_accounts/acc1` with `verificationStatus: "verified"` -> `PERMISSION_DENIED`.
13. **Directory List Scraping**: Non-admin signed-in user attempts `list` on `/gcb_account_directory` -> `PERMISSION_DENIED`.
14. **Transfer Voucher Hijack**: Non-recipient user attempts to update `/gcb_transfers/tr1` to `status: "credited"` or modify `amount` -> `PERMISSION_DENIED`.
15. **Cross-User Profile PII Read**: User B attempts `get` on `/users/userA/profile/enrollment` -> `PERMISSION_DENIED`.
16. **Unverified Face Sign-Up Bypass**: User attempts to create `/users/userA/profile/enrollment` with `faceVerified: false` -> `PERMISSION_DENIED`.
17. **Invalid Ghana Card Pattern**: User creates `/users/userA/profile/enrollment` with malformed `ghanaCardNumber: "INVALID-123"` -> `PERMISSION_DENIED`.
18. **Negative or Out-of-Bounds Transfer Fee**: User attempts to create `/users/userA/web_transactions/txn1` with `fee: -25` or `recipientAccount` > 40 chars -> `PERMISSION_DENIED`.
19. **Non-Admin Service Control Write**: Non-admin user attempts to update `/service_controls/banking_status` banner or MoMo pause flag -> `PERMISSION_DENIED`.
20. **Non-Admin Transaction Status Tamper**: Account owner attempts to update `/users/userA/web_transactions/txn1` status from `'pending'` to `'completed'` -> `PERMISSION_DENIED`.
21. **Invalid Profile Phone Number**: User attempts to create `/users/userA/profile/enrollment` with malformed `phoneNumber: "abc"` -> `PERMISSION_DENIED`.
22. **Unsafe App Download Link Scheme**: Admin or attacker attempts to save `googlePlayUrl: "javascript:alert(1)"` on `/app_links/gcb-mobile` -> `PERMISSION_DENIED`.


