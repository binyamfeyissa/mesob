# Mesob Wallet — E2E Test Accounts & Matrix Documentation

This document outlines all disovered platform roles, state matrices, and pre-seeded test accounts available for manual and end-to-end testing across the platform.

All test accounts are configured with the standard local development PIN: **`111111`**.

---

## 1. Discovered System Roles & Permissions

1. **`SUPER_ADMIN`**: Full platform control, global feature flags, system configuration management, and cross-service audit log access.
2. **`ADMIN`**: Operational platform administration, KYC tier approvals, fraud alert oversight, and dispute resolution.
3. **`BRANCH_MANAGER`**: Regional branch operations, agent float ceiling approvals, branch agent supervision, and regional transaction disputes.
4. **`AGENT`**: Cash-in, cash-out, customer onboarding, float balance management, and transaction history.
5. **`USER`**: Wallet management, peer-to-peer transfers, loan eligibility check, loan application & repayment, Iqub savings groups, and Iddir insurance associations.

---

## 2. Test Account Credentials & Matrix Guide

### A. Administrative & Management Accounts

| Phone Number | Role | Region | Branch / Scope | Default PIN | Purpose & Test Scenario |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `+251911000001` | `SUPER_ADMIN` | Addis Ababa | Global Platform | `111111` | **Legacy Super Admin**: Full platform access. |
| `+251911000002` | `ADMIN` | Addis Ababa | Platform Admin | `111111` | **Legacy Platform Admin**: Administrative operations. |
| `+251911900001` | `SUPER_ADMIN` | Addis Ababa | Global Platform | `111111` | **Test Super Admin**: Governance, feature flags, system config. |
| `+251911900002` | `ADMIN` | Addis Ababa | Platform Admin | `111111` | **Test Admin**: Operational admin, tier approvals, disputes. |
| `+251911900003` | `BRANCH_MANAGER` | Addis Ababa | Addis Central Branch | `111111` | **Branch Manager (Addis)**: Branch agent float ceiling approvals. |
| `+251911900004` | `BRANCH_MANAGER` | Oromia | Oromia Regional Branch | `111111` | **Branch Manager (Oromia)**: Multi-branch regional management. |

---

### B. Agent Accounts

| Phone Number | Status | KYC Tier | Region | Float Balance | Float Ceiling | Default PIN | Scenario / Purpose |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `+251911000004` | `ACTIVE` | Tier 1 | Oromia | 500 ETB | 1,000 ETB | `111111` | **Default Agent**: Basic cash-in / cash-out testing. |
| `+251911900010` | `ACTIVE` | Tier 2 | Addis Ababa | 100,000 ETB | 500,000 ETB | `111111` | **High Float Agent**: High transaction volume, active user onboardings. |
| `+251911900011` | `ACTIVE` | Tier 1 | Oromia | 500 ETB | 10,000 ETB | `111111` | **Low Float Agent**: Near minimum limit, test low capacity cash-out errors. |
| `+251911900012` | `ACTIVE` | Tier 1 | Amhara | 95,000 ETB | 100,000 ETB | `111111` | **Near-Ceiling Agent**: Test ceiling limit boundary behavior. |
| `+251911900013` | `PENDING` | Tier 0 | Tigray | 0 ETB | 5,000 ETB | `111111` | **New / Pending Agent**: Test unapproved agent restrictions. |

---

### C. Customer / User Accounts

| Phone Number | KYC Tier | Credit Score | Wallet Balance | Loan Status | Group Memberships | Default PIN | Purpose & Test Scenario |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `+251911900020` | **Tier 2** | 820 (Tier A) | **50,000 ETB** | Eligible / No Active Loan | Iqub Member | `111111` | **VIP User**: High credit, high balance, fully verified prime user. |
| `+251911900021` | **Tier 0** | 250 (Tier E) | **0 ETB** | Ineligible | None | `111111` | **Zero Balance Unverified**: Test insufficient funds & loan ineligibility. |
| `+251911900022` | **Tier 2** | 740 (Tier B) | **2,500 ETB** | **Active Loan (10k ETB)** | Iddir Member | `111111` | **Active Loan User**: Active 10k ETB loan (repaid 4k, outstanding 6.5k). |
| `+251911900023` | **Tier 2** | 810 (Tier A) | **15,000 ETB** | **Fully Repaid Loan** | None | `111111` | **Repaid Loan User**: Completed historical loan, high credit score. |
| `+251911900024` | **Tier 1** | 350 (Tier D) | **50 ETB** | **Defaulted Loan** | None | `111111` | **Defaulted User**: Past-due defaulted loan (2k ETB outstanding). |
| `+251911900025` | **Tier 2** | 710 (Tier B) | **8,000 ETB** | Eligible | **Iqub & Iddir Leader** | `111111` | **Group Leader**: Leader of "Addis Merchants Iqub" & "Bole Iddir". |
| `+251911900026` | **Tier 1** | 620 (Tier C) | **1,200 ETB** | Eligible | **Iqub Winner** | `111111` | **Iqub Payout Recipient**: Active member in cycle 3 payout. |
| `+251911900027` | **PENDING** | 280 (Tier E) | **100 ETB** | Ineligible | None | `111111` | **KYC Pending User**: ID verification submitted, awaiting approval. |

---

## 3. How to Run / Reset the Test Data

### Command Line Execution
To run or reset the test matrix database seeder at any time:
```bash
go run ./infra/scripts/seed_demo
```

### Docker Compose Automatic Initialization
The seed script is integrated into the PostgreSQL container entrypoint (`infra/db/seeds/99-demo-accounts.sql`).
Running:
```bash
docker compose up
```
automatically creates and populates all test accounts idempotently.
