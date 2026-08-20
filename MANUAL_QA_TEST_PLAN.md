# Mesob Wallet — Comprehensive Manual QA Test Plan

## 1. Testing Objectives
The objective of this document is to provide a deep, executable manual testing guide for the entire Mesob Wallet platform. This enables testing of every meaningful part of the platform from beginning to end, ensuring that happy paths, validation handling, error states, and security boundaries are intact. It also specifically verifies that there is no "fake" or simulated functionality, demanding database and API verification for all major actions.

## 2. Platform Architecture Overview
Mesob Wallet is built on an event-driven polyglot architecture:
- **Clients**: React Native Mobile Apps (User, Agent), Next.js Web Console (Admin, Branch Officer), USSD, Telegram.
- **Gateway**: Handles BFF/routing, JWT validation, rate limiting.
- **Core Microservices (Go)**: `identity`, `ledger`, `payments`, `loans`, `iqub`, `iddir`, `agent`, `branch`, `admin`, `ussd`, `telegram`, `notification`, `adapter-hub`.
- **AI Services (Python)**: `scoring` (XGBoost + Rules), `fraud` (Isolation Forest + Rules).
- **Data Stores**: PostgreSQL (per-service databases), Redis (cache/online feature store), Kafka (event streaming).

## 3. Roles and Permissions
The platform uses Role-Based Access Control (RBAC) defined via JWT claims.
- **END_USER**: Basic mobile user. Can perform P2P transfers, pay bills, apply for loans, join Iqub/Iddir.
- **GROUP_LEADER**: A user who created a group. Can approve/deny members.
- **AGENT**: Field agent. Can perform Cash-In, Cash-Out, and track float.
- **BRANCH_OFFICER**: Web console user. Handles KYC approvals, agent onboarding, and settlement approvals.
- **SUPER_ADMIN**: Web console user. Manages global configurations and reviews fraud alerts.

## 4. Feature Inventory

### User App
- Auth (MSISDN + OTP + PIN), Profile, KYC Request
- Wallet (Balance, Transactions)
- Payments (P2P, Merchant, Bill)
- Loans (Check Eligibility, Apply, Repay)
- Iqub (Create, join, contribute, receive payout)
- Iddir (Create, join, contribute, file claim)
- Notifications (History, Push)

### Agent App
- Auth (MSISDN + PIN)
- Float/Ceiling tracking
- Cash-In (Deposit to User)
- Cash-Out (Withdrawal from User via OTP)
- Sync Status (Offline-first batched sync)

### Administrative System (Web Console)
- **Branch Manager**: Agent onboarding approvals, Settlement review, Dispute resolution.
- **Admin/Super Admin**: Feature flags, Config history, Fraud alert monitoring, Audit logs.

### Additional Channels
- **USSD**: Basic wallet functions for feature phones via *123#.
- **Telegram**: Chatbot interface mapped to user functionality.

## 5. User-State Matrix

### KYC States
- `Tier 0` (Unverified)
- `Tier 1` (Pending Approval)
- `Tier 2` (Fully Verified via Branch/NID)

### Credit / Loan States
- `Insufficient History` (No ML score, uses fallback limits)
- `Eligible` (Assigned Tiers D, C, B, A, or S)
- `Active Loan` (Outstanding balance)
- `Defaulted` (Missed repayment deadline)

### Wallet / Float States
- `Zero Balance`
- `Low Balance`
- `High Balance` (Near transaction limits)
- `Agent Ceiling` (Agent hit maximum allowed float)

## 6. Required Test Accounts/Data
Use `make seed-demo` (via `infra/scripts/seed_demo`) to generate the baseline data.
Ensure you have:
- **User A**: Tier 0, Zero Balance
- **User B**: Tier 2, High Balance, High Credit Score
- **User C**: Active Loan
- **Agent X**: Approved, High Float
- **Agent Y**: Approved, Low Float
- **Branch Officer Account**
- **Super Admin Account**

## 7. Complete User App Flows
- **Registration**: MSISDN -> Request OTP -> Verify OTP -> Set PIN -> Dashboard
- **P2P Transfer**: Send Money -> Enter MSISDN & Amount -> Confirm -> Ledger verifies float -> Fraud AI screens -> Transfer completes.
- **Loan Lifecycle**: Check Eligibility -> Apply for Loan -> Funds credited -> Repay Loan.
- **Iqub Lifecycle**: Create Group -> Invite User -> User accepts -> Contribute -> Payout.

## 8. Complete Agent App Flows
- **Cash-In**: Agent enters User MSISDN & Amount -> Confirm -> Ledger deducts Agent Float, credits User Wallet -> Notifications sent.
- **Cash-Out**: User requests Cash-Out -> Generates OTP -> Gives OTP to Agent -> Agent enters MSISDN, Amount, OTP -> Ledger deducts User Wallet, credits Agent Float.
- **Offline Sync**: Agent goes offline -> Performs Cash-In -> Locally queued -> Agent online -> Syncs via idempotency keys.

## 9. Admin Flows
- **Config Management**: Toggle feature flags or update system config.
- **Fraud Review**: Monitor and manually review `REVIEW` flagged transactions.

## 10. Super Admin Flows
- **Global Settings**: Enforce global maintenance mode or adjust commission rates globally.
- **Audit Logs**: View read-only audit trails of all system modifications.

## 11. Branch Manager Flows
- **Agent Onboarding**: Review KYC docs -> Approve Agent.
- **Settlement**: Review End of Day Agent Balances -> Dual-authorize settlement.

---

### Detailed Test Cases

All test cases must be manually verified. Tick the checkbox upon passing.

## 12. Authentication Tests
- [ ] **AUTH-001 - User Login**: User enters MSISDN/PIN -> Dashboard loads. Verify JWT token received.
- [ ] **AUTH-002 - Logout**: User clicks Logout -> Token invalidated -> Redirected to Login.
- [ ] **AUTH-003 - Token Refresh**: Wait for access token to expire -> Ensure app seamlessly refreshes using refresh_token.
- [ ] **AUTH-004 - Invalid PIN**: Attempt login with wrong PIN -> Verify exact error message (no stack traces).

## 13. KYC Tests
- [ ] **KYC-001 - Request Upgrade**: Tier 0 User requests upgrade via Fayda/NID. Verify status changes to Pending.
- [ ] **KYC-002 - Branch Approval**: Branch Officer approves KYC -> User becomes Tier 2. Verify limits increased automatically.
- [ ] **KYC-003 - Verification DB Check**: Query `identity` DB. Verify user row `kyc_tier` changed to `2`.

## 14. Wallet Tests
- [ ] **WALL-001 - Balance Fetching**: View wallet balance. Query `ledger` DB `accounts` table. Ensure UI value exactly matches DB `balance_minor` / 100.
- [ ] **WALL-002 - Transaction History**: Perform a transfer -> Verify it appears in transaction history instantly.

## 15. Cash-in Tests
- [ ] **CASHIN-001 - Happy Path**: Agent deposits 100 ETB to User. Verify Agent float -100, User wallet +100.
- [ ] **CASHIN-002 - Insufficient Float**: Agent attempts 10,000 ETB deposit with only 500 ETB float. Verify transaction rejected. DB unchanged.
- [ ] **CASHIN-003 - Offline Cash-in**: Turn off Agent Wi-Fi -> Cash-in 50 ETB -> Turn on Wi-Fi -> Verify background sync posts successfully.

## 16. Cash-out Tests
- [ ] **CASHOUT-001 - Happy Path**: User generates OTP -> Agent withdraws 100 ETB. User wallet -100, Agent float +100.
- [ ] **CASHOUT-002 - Insufficient User Balance**: Agent attempts to withdraw more than User has. Verify rejection.

## 17. OTP Tests
- [ ] **OTP-001 - Invalid OTP**: Agent enters wrong OTP during Cash-Out. Verify failure.
- [ ] **OTP-002 - Expired OTP**: Wait 5 minutes (or system configured time) -> Agent enters OTP -> Verify failure.
- [ ] **OTP-003 - Reused OTP**: Agent successfully cashes out -> Attempts to use exact same OTP again -> Verify failure.

## 18. Loan Tests
- [ ] **LOAN-001 - Apply for Loan**: Eligible User applies for loan -> Verify wallet credited -> Verify `loans` DB has active loan record.
- [ ] **LOAN-002 - Repay Loan**: User repays loan from wallet -> Verify wallet deducted -> Verify loan marked `CLOSED` in DB.
- [ ] **LOAN-003 - Exceed Limit**: User attempts to apply for more than their Tier limit. Verify rejection.

## 19. Credit-score Tests
- [ ] **SCORE-001 - ML Scoring**: Query `/loans/eligibility`. Verify response utilizes XGBoost model or falls back to scorecard correctly.
- [ ] **SCORE-002 - DB Verification**: Check `scoring` DB. Verify the user's computed score was cached in Postgres.

## 20. Saving Tests
- [ ] **SAVE-001 - Personal Saving**: (If applicable) User moves funds from wallet to savings pool -> Verify ledger double-entry.

## 21. Iqub/group Tests
- [ ] **IQUB-001 - Create Group**: User creates Weekly 100 ETB group. Verify Group Leader role assigned.
- [ ] **IQUB-002 - Join Group**: Leader invites User B -> User B accepts -> Verify `iqub` DB `members` table updated.
- [ ] **IQUB-003 - Contribution**: User B contributes -> Verify wallet deducted, Iqub ledger pool credited.

## 22. Insurance Tests (Iddir)
- [ ] **IDDIR-001 - Create Iddir**: User creates Iddir -> Verify `iddir` DB created the mutual insurance structure.
- [ ] **IDDIR-002 - File Claim**: Member files a claim -> Verify it enters pending state waiting for Leader/Committee approval.

## 23. Notification Tests
- [ ] **NOTIF-001 - Transaction SMS/Push**: Perform P2P transfer. Verify recipient receives push notification.
- [ ] **NOTIF-002 - Unread Badge**: Verify the notification bell badge increments correctly and clears when marked read.

## 24. Agent Tests
- [ ] **AGENT-001 - Ceiling Limit**: Manually set agent ceiling low in DB -> Attempt Cash-In exceeding ceiling -> Verify rejection.
- [ ] **AGENT-002 - Settlement View**: Verify Agent can see accurately updated daily settlement records.

## 25. Branch Tests
- [ ] **BRANCH-001 - Dual Authorization**: Officer A initiates end-of-day settlement. Officer A tries to approve it -> Verify failure (`ErrSameAuthoriser`). Officer B approves -> Verify success.

## 26. Admin Tests
- [ ] **ADMIN-001 - Feature Flags**: Admin disables "LOANS_ENABLED" flag -> User attempts loan -> Verify graceful rejection.

## 27. Super Admin Tests
- [ ] **SADMIN-001 - Audit Logs**: Perform critical action (e.g., changing global config) -> Verify Super Admin can view it in the Audit Log UI.

## 28. Security/authorization Tests
- [ ] **SEC-001 - Role Isolation**: User attempts to hit `GET /v1/branch/agents`. Verify 403 Forbidden.
- [ ] **SEC-002 - IDOR Check**: User A attempts to view User B's transaction history via API manipulation `GET /v1/ledger/accounts/{user_b_uuid}/entries`. Verify 403/401.

## 29. API/network Tests
- [ ] **NET-001 - Fraud Fail-Closed**: Manually kill the Python `fraud` service Docker container -> Attempt P2P transfer -> Verify transfer fails because fraud checking is mandated (fail-closed).

## 30. Database Verification Tests
- [ ] **DB-001 - Ledger Invariants**: After 10 randomized transactions, run `SELECT SUM(balance_minor) FROM accounts`. Verify total sum equals exact known system money supply (or zero sum if checking debits/credits).

## 31. UI/UX Tests
- [ ] **UI-001 - Form Validation**: Attempt to send 0 ETB -> Verify immediate client-side error (no network request sent).
- [ ] **UI-002 - Error States**: Disconnect internet -> Open app -> Verify "No connection" empty state or toast.
- [ ] **UI-003 - Responsive**: Verify Web Console looks correct on mobile browser dimensions.

## 32. Error/edge-case Tests
- [ ] **ERR-001 - Idempotency**: Send the same `POST /payments/p2p` payload with the same `idempotency_key` twice. Verify second request returns 200/201 but does NOT deduct balance twice.
- [ ] **ERR-002 - Missing Inputs**: Send API request missing required fields -> Verify Gateway/Service returns 400 Bad Request with standardized `ErrorBlock`.

## 33. Demo/mock/fake Functionality Audit
During your testing, audit the system for fake responses.
- [ ] **AUDIT-001 - Adapter Hub**: Check `adapter-hub` service. If `MESOB_ADAPTER_MODE=demo`, are responses hardcoded? Document any hardcoded responses found in the system that pretend to be real logic.
    - *Example Finding:* USSD menus are fully functional but might mock the final MFI gateway response if MFI is offline.

## 34. Cross-role Tests
- [ ] **XROLE-001 - Agent as User**: Verify an Agent account can log into the User App and perform normal user functions (if business rules allow), but cannot perform agent functions in the User app.

## 35. End-to-end Scenarios
- [ ] **E2E-001 - The Complete Lifecycle**: 
    1. Register User.
    2. Branch approves KYC.
    3. User funds wallet via Agent Cash-in.
    4. User takes Loan.
    5. User transfers money to User B (Fraud AI allows).
    6. User repays Loan.
    7. User Cashes out via Agent.
    - *Verify all Ledger DB entries balance out.*

## 36. Regression Checklist
Critical paths to test before major release:
- [ ] Authentication (Login, Refresh, Logout)
- [ ] Wallet Balance fetching
- [ ] P2P Transfer
- [ ] Agent Cash-In & Cash-Out
- [ ] Loan Origination & Repayment
- [ ] Iqub Contribution
- [ ] Branch Agent Approval

## 37. Bug-reporting Template

```markdown
## BUG

**Test ID:** (e.g., CASHOUT-002)
**Title:** 
**Role:** 
**Environment:** (Local / Staging)

**Steps to Reproduce:**
1. 
2. 
3. 

**Expected Result:** 
**Actual Result:** 

**API Request:** 
**API Response:** 
**Database State:** 
**Console Error:** 
**Screenshot/Video:** 

**Severity:** [ ] Critical [ ] High [ ] Medium [ ] Low
**Notes:** 
```

## 38. Final QA Sign-off checklist
- [ ] All Critical priority bugs resolved.
- [ ] AI Scoring and Fraud components verified to communicate with microservices.
- [ ] Offline Agent sync verified.
- [ ] No unauthorized access paths discovered.
- [ ] Ledger invariances (Double Entry) intact.

**Sign-off By:** ____________________  **Date:** ____________________
