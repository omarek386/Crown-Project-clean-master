<div align="center">

<img src="https://capsule-render.vercel.app/api?type=waving&color=0:21384A,55:396685,100:79ADAD&height=210&section=header&text=Crown%20Services%20ERP&fontSize=46&fontColor=ffffff&fontAlignY=38&desc=Multi-Tenant%20SaaS%20ERP%20%C2%B7%20Gemini%20AI%20%26%20OCR%20%C2%B7%20Autonomous%20USDC%20Procurement&descSize=16&descAlignY=62&descColor=E2F1F1" alt="Crown Services ERP Banner" width="100%" />

<br />

[![Next.js](https://img.shields.io/badge/Next.js-16.0-396685?style=for-the-badge&labelColor=21384A&logo=nextdotjs&logoColor=79ADAD)](#tech-stack)
[![React](https://img.shields.io/badge/React-19.2-396685?style=for-the-badge&labelColor=21384A&logo=react&logoColor=79ADAD)](#tech-stack)
[![Express](https://img.shields.io/badge/Express-5.2-396685?style=for-the-badge&labelColor=21384A&logo=express&logoColor=79ADAD)](#tech-stack)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-396685?style=for-the-badge&labelColor=21384A&logo=typescript&logoColor=79ADAD)](#tech-stack)
[![MySQL](https://img.shields.io/badge/MySQL-8%20%2F%209-396685?style=for-the-badge&labelColor=21384A&logo=mysql&logoColor=79ADAD)](#tech-stack)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4.1-396685?style=for-the-badge&labelColor=21384A&logo=tailwindcss&logoColor=79ADAD)](#tech-stack)
[![Google Gemini](https://img.shields.io/badge/Google_Gemini-2.5_Flash-396685?style=for-the-badge&labelColor=21384A&logo=googlegemini&logoColor=79ADAD)](#ai-assistant-and-vision-ocr)
[![Base Sepolia USDC](https://img.shields.io/badge/Circle_Wallets-Base_Sepolia_USDC-79ADAD?style=for-the-badge&labelColor=21384A)](#autonomous-procurement-and-usdc-payment-agent)

<br />

<p>
  <a href="#overview"><strong>Overview</strong></a> &nbsp;·&nbsp;
  <a href="#features"><strong>Features</strong></a> &nbsp;·&nbsp;
  <a href="#screenshots"><strong>Screenshots</strong></a> &nbsp;·&nbsp;
  <a href="#tech-stack"><strong>Tech Stack</strong></a> &nbsp;·&nbsp;
  <a href="#architecture"><strong>Architecture</strong></a> &nbsp;·&nbsp;
  <a href="#getting-started"><strong>Getting Started</strong></a> &nbsp;·&nbsp;
  <a href="#project-structure"><strong>Project Structure</strong></a>
</p>

</div>

---

## Overview

**Crown Services ERP** is a multi-tenant SaaS Enterprise Resource Planning platform designed for auto parts retailers, service centers, and multi-branch commercial operations. Built as a TypeScript monorepo with a **Next.js 16 (App Router)** frontend and an **Express 5 + MySQL** backend, it unifies Point of Sale, multi-branch inventory, purchasing, double-entry accounting, CRM, HR & payroll, a customer-facing online storefront, an installable offline-capable PWA, Gemini-powered AI assistance & invoice OCR, and an autonomous supplier procurement agent settling USDC payments on Base Sepolia testnet.

| Dimension | Implementation |
| :--- | :--- |
| **Multi-Tenancy & Access** | Shop-scoped (`shop_id`) isolation, 11 RBAC roles, 4 subscription tiers (`Bronze`, `Silver`, `Gold`, `Branches`), license & AI add-on redemption codes |
| **Localization & UX** | Bilingual **Arabic (RTL)** and **English (LTR)** UI, currency formatting (`EGP` / `USD`), dark-mode interface, installable PWA with IndexedDB offline queue |
| **AI & Vision OCR** | `@google/genai` (Vertex AI or Gemini Developer API) powering an interactive 9-tool ERP shop assistant and purchase invoice OCR extraction |
| **Autonomous Procurement** | Scheduled (`node-cron`) or manual Gemini 2.5 Flash procurement agent with a deterministic 8-rule Policy Engine and Circle Developer-Controlled Wallets (testnet-only) |
| **Deployment** | Multi-stage Dockerfiles (`Dockerfile`, `backend/Dockerfile`) and Google Cloud Build pipelines (`cloudbuild.*.yaml`) targeting Cloud Run & Cloud SQL |

---

## Features

### Point of Sale, Invoicing & Customer Credit
- **POS Workspace (`/pos`)**: Real-time cart management, category filtering (default categories: Oil / زيت, Tires / إطارات, Batteries / بطاريات), camera barcode scanning (`@zxing/browser`), packaging unit selection (piece / pack / carton), product discounts, and coupon redemption.
- **Invoices & Receipt Printing (`/invoices`)**: Paginated sales history, branch attribution, printable bilingual HTML receipts, and server-side print audit logging.
- **Returns & On-Account Debts (`/store-admin/returns`, `/store-admin/on-account`)**: Sales return workflows with stock restoration and print tracking; debt-first on-account checkout with partial/full payment collection and automatic conversion to completed sales on full settlement.
- **Coupons & Discounts (`/store-admin/coupons`)**: Store-branded coupon code generation and discount calculation shared across POS and online checkout.

### Inventory, Multi-Branch & Smart Import
- **Multi-Branch Inventory (`/inventory`, `/store-admin/branches`)**: Per-branch stock quantities (`branch_inventory`), shop-scoped barcodes (`product_barcodes`), packaging units (`product_units`), product images (with optional Google Cloud Storage upload), low-stock thresholds, and expiry tracking.
- **Stock Movements, Transfers & Slow-Moving Stock (`/store-admin/inventory/*`)**: Full movement audit trail, inter-branch stock transfers, and slow-moving / stagnant stock analytics with CSV export.
- **Manual Entry & Power Query–Style Bulk Import (`/manual-entry`, `/excel-import`, `/inventory/import-fixes/[batchId]`)**: Excel (`.xlsx`) and CSV ingestion with heuristic + AI-assisted column mapping, partial imports, per-batch error correction UI, undo last import, and cross-currency FX conversion (`backend/services/fxRates.ts`).

### Analytics Dashboard & Exportable Reports
- **Executive Dashboard (`/dashboard`)**: KPI cards (gross/net sales, online sales, returns, expenses, net drawer, COGS, product count), hourly/daily Recharts visualizations for sales, profits, POS operations, and online orders, top-selling product bars, low-stock alerts, and near-expiry alerts.
- **Reports Center & Tax Reports (`/store-admin/reports`, `/store-admin/tax-reports`)**: Date-range financial summaries with client-side exports to **PDF** (`jspdf` + `html2canvas`), **Excel** (`exceljs` / `xlsx`), and **CSV**.

### Purchases, Accounting, Expenses & Backup
- **Procurement & Suppliers (`/store-admin/purchases/*`)**: Supplier directory, purchase orders, purchase invoices (with printable purchase documents), and purchase returns.
- **Accounting & Taxes (`/store-admin/accounting/*`, `/store-admin/expenses`)**: Chart of Accounts (`/coa`), manual and automated double-entry Journal Entries (`/journal`), Balance Sheet & Profit/Loss reports (`/reports`), configurable Tax Rates (`/taxes`), and audited expense tracking (`/expenses`).
- **Backup & Restore (`/store-admin/backup`)**: Multi-tenant per-shop Excel backup export and restore, plus optional scheduled full-database SQL backups to Google Cloud Storage (`backend/backupService.ts`).

### CRM, Public Storefront & Online Orders
- **CRM (`/store-admin/crm`, `/store-admin/crm/balances`)**: Customer profiles, follow-up tracking, POS customer picker integration, and customer balance views.
- **Public Online Storefront (`/storefront`, `/storefront/[shopId]`, `/storefront/[shopId]/product/[productId]`)**: Gold & Branches tier storefront with live catalog, shopping cart, checkout, and custom domain verification via DNS `TXT` / `CNAME` (`/store-admin/store`).
- **Online Orders, Payments & Public Tracking (`/store-admin/orders`, `/store-admin/payments`, `/track`)**: End-to-end online order management, payment verification, real-time unread notification bell with sound alerts (`/notifications`, `/store-admin/notifications`), and public order tracking by order code and phone.

### Human Resources & Payroll
- **Full HR Suite (`/hr/*`)**: HR dashboard (`/hr`), employee records (`/hr/employees`), attendance & punch management (`/hr/attendance`), biometric/attendance devices (`/hr/devices`), leave requests (`/hr/leave-entries`), overtime tracking (`/hr/overtime`), payroll computation (`/hr/payroll`), employee login session tracking (`/hr/sessions`), and printable HR reports (`/hr/reports`).

### AI Assistant and Vision OCR
- **Floating Bilingual Shop Assistant (`app/components/AIAssistant.tsx`, `backend/aiTools.ts`)**: Powered by `@google/genai` (supports Vertex AI and Gemini Developer API) with Arabic/English Web Speech API voice input and text-to-speech, plus **9 ERP function-calling tools**:
  `search_products` · `create_sale` · `add_product` · `update_product_price` · `update_stock` · `get_dashboard_stats` · `get_low_stock_products` · `get_recent_invoices` · `get_invoice_details`.
- **Gemini Vision Invoice OCR (`backend/services/invoiceParser.ts`, `backend/services/invoiceGcs.ts`)**: Extracts supplier metadata, line items, buy/sell prices, barcodes, expiry dates, and tax percentages from uploaded purchase invoice / PO images, with concurrency queuing, retry backoff, caching, and optional GCS staging (`gs://`) for Vertex AI.
- **Usage Metering & Add-On Quotas (`backend/services/usageLimitsService.ts`, `/admin/codes`)**: Monthly per-shop AI chat and per-user OCR limits by subscription tier, extensible via redeemable AI add-on codes.

### Autonomous Procurement and USDC Payment Agent
Implemented in `backend/agent/` and `app/agent/page.tsx`, the procurement agent closes the inventory replenishment loop on **Base Sepolia testnet** using **Circle Developer-Controlled Wallets (SCA)** with Circle Gas Station sponsorship:

- **6-Step Autonomous Cycle**: Scans low-stock items → calculates 30-day sales velocity (`recommended_qty = deficit + units_sold_30d`) → selects an approved supplier with a verified payout wallet → drafts a purchase order → evaluates the deterministic policy engine → executes USDC transfer, escalates to a human, or denies and logs.
- **Deterministic 8-Rule Policy Engine (`backend/agent/policy/policyEngine.ts`)**: Pure, zero-I/O, fail-closed function covered by 28 unit tests (`policyEngine.test.ts`). Every rule runs on every check, `DENY` always overrides `ESCALATE`, and `execute_usdc_payment` re-evaluates policy **server-side from live DB state** immediately before any transfer:
  1. `agentEnabled` — verifies global `AGENT_ENABLED` and shop policy `is_active` kill switch.
  2. `supplierAllowlist` — requires approved supplier with verified payout wallet on target chain.
  3. `perTransactionCap` — enforces single-payment ceiling.
  4. `dailySpendCap` — checks projected daily cumulative spend.
  5. `stockJustification` — re-verifies live stock is actually at or below minimum threshold.
  6. `duplicateOrderCooldown` — prevents duplicate reorders inside the cooldown window.
  7. `circuitBreaker` — caps payments per run and per day regardless of amount.
  8. `humanApprovalThreshold` — routes compliant high-value orders to the human escalation queue (`ESCALATE`).
- **Containment & Auditability**: Strictly testnet-only (`circleClient.ts` refuses mainnet chains or non-`TEST_API_KEY` credentials at import), single-row per-PO idempotency key persistence before Circle API calls, lazy route imports (misconfigured agent returns `503` on `/api/agent/*` without affecting ERP boot), and full DB audit trail across 9 `agent_*` tables rendered in `/agent`.

### Subscription Plans & RBAC

<details>
<summary><strong>Subscription Tiers</strong> (from <code>shared/plans.ts</code>)</summary>

<br />

| Plan | Users | Included Modules |
| :--- | :---: | :--- |
| **Bronze** (`برونزي`) | 2 (Owner + 1) | POS, Manual Entry, Basic Inventory |
| **Silver** (`فضي`) | 5 (Owner + 4) | Bronze + CSV / Excel Bulk Import |
| **Gold** (`ذهبي`) | 10 (Owner + 9) | Silver + Online Storefront, Reports (PDF/Excel/CSV), Notifications, AI Assistant, Gemini AI OCR, CRM, HR, Accounting, Purchases, Instant Backup & Restore |
| **Branches** (`فروع`) | Unlimited (`999`) | All Gold features + Unlimited Multi-Branch Management & Branch-Level Controls |

</details>

<details>
<summary><strong>RBAC Roles & Capabilities</strong> (from <code>backend/rbacCapabilities.ts</code> &amp; <code>app/permissions.ts</code>)</summary>

<br />

| Role | Access Scope |
| :--- | :--- |
| `super_admin` | Platform-wide administration across all shops, system dashboard (`/system`), license & AI code generation (`/admin/codes`), role testing |
| `shop_owner` | Full control over own shop, branches, staff, settings, backups, and autonomous procurement agent (`/agent`) |
| `multi_branch_manager` | Cross-branch dashboard, POS, branch inventory, expenses, reports, accounting, taxes, CRM, notifications, staff & branch management |
| `branch_manager` | Assigned-branch dashboard, POS, branch inventory, expenses, reports, accounting, taxes, CRM, notifications, branch staff management |
| `warehouse` | Full inventory management, manual entry, Excel/CSV import, branch stock, slow-moving stock, notifications |
| `cashier` | POS, read-only inventory, basic expenses, POS CRM picker, notifications |
| `sales` | POS, read-only inventory, CRM & follow-ups, notifications |
| `accountant` | Accounting (COA, Journal, P&L, Balance Sheet), taxes, financial reports, CRM balances |
| `hr_manager` | HR suite, purchases, accounting, taxes, reports, branch inventory view, notifications |
| `employee` / `hr_employee` | Self-service HR access (attendance, sessions, leave) |

</details>

---

## Screenshots

Captured from the implemented application interface (`public/landing/`):

<table>
  <tr>
    <td align="center" width="50%">
      <img src="./public/landing/dashboard-overview-sample.png" alt="Executive Analytics Dashboard" width="100%" />
      <br />
      <sub><strong>Executive Analytics Dashboard</strong> — KPI cards, sales/profit/POS/online Recharts, top-selling products, and slow-moving alerts</sub>
    </td>
    <td align="center" width="50%">
      <img src="./public/landing/inventory-table-sample.png" alt="Multi-Branch Inventory Table" width="100%" />
      <br />
      <sub><strong>Multi-Branch Inventory</strong> — Branch filtering, SKU/barcode columns, pricing, stock levels, thumbnails, and undo last import</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <img src="./public/landing/purchase-import-ocr-preview.png" alt="Gemini AI OCR & Excel Purchase Import Preview" width="100%" />
      <br />
      <sub><strong>Excel Import &amp; Gemini Vision OCR Preview</strong> — Extracted supplier metadata, line items, barcodes, expiry dates, and tax percentages</sub>
    </td>
    <td align="center" width="50%">
      <img src="./public/landing/invoice-sale-receipt-sample.png" alt="Printable Bilingual Sales Receipt" width="100%" />
      <br />
      <sub><strong>Printable Bilingual Sales Receipt</strong> — Store &amp; branch details, per-item tax breakdown, and net totals</sub>
    </td>
  </tr>
</table>

---

## Tech Stack

| Layer | Technologies & Packages |
| :--- | :--- |
| **Frontend** | Next.js `16.0.10` (App Router), React `19.2.0`, TypeScript `5`, Tailwind CSS `4.1`, Radix UI primitives, Lucide React, Recharts `2.15`, `react-hook-form`, Zod `3.25`, Sonner, `@zxing/browser`, `jspdf`, `html2canvas`, `exceljs`, `xlsx`, IndexedDB + Service Worker PWA |
| **Backend API** | Express `5.2.1`, TypeScript `5.9` (`ts-node` / `ts-node-dev`), `jsonwebtoken`, `bcryptjs`, `multer`, `busboy`, `csv-parser`, `exceljs`, `xlsx`, `sharp`, `node-cron`, `nodemailer`, `cors`, `dotenv` |
| **Database & Storage** | MySQL `8` / `9` via `mysql2` (`3.16.1`), `mysqldump`, Google Cloud SQL (IP or Unix socket), Google Cloud Storage (`@google-cloud/storage`) for backups, product images, and invoice OCR staging |
| **AI & Vision OCR** | `@google/genai` (`1.39.0`) supporting Vertex AI and Gemini Developer API (`gemini-2.5-flash` default) |
| **Autonomous Payments** | `@circle-fin/developer-controlled-wallets` (`10.8.0`), Smart Contract Accounts (SCA), USDC on **Base Sepolia** testnet with Circle Gas Station sponsorship |
| **Containers & CI/CD** | Multi-stage Docker (`node:20-bookworm-slim` / `node:20-slim`), Google Cloud Build (`cloudbuild.full.yaml`, `cloudbuild.backend.yaml`, `cloudbuild.frontend.yaml`), Google Cloud Run |

---

## Architecture

### System Overview

```mermaid
%%{init: {'theme': 'base', 'themeVariables': { 'darkMode': true, 'background': '#0d1117', 'primaryColor': '#21384A', 'primaryTextColor': '#ffffff', 'primaryBorderColor': '#79ADAD', 'lineColor': '#79ADAD', 'secondaryColor': '#396685', 'tertiaryColor': '#162533', 'clusterBkg': '#13202B', 'clusterBorder': '#396685', 'edgeLabelBackground': '#21384A' }}}%%
flowchart TB
    subgraph Client["Web & PWA Client (Next.js 16 App Router — :3000)"]
        UI["App Router Pages<br/>POS · Inventory · Dashboard · HR · Accounting · Storefront · Agent"]
        PWA["Offline Queue (IndexedDB)<br/>&amp; Service Worker (public/sw.js)"]
        AI_UI["Floating AI Assistant<br/>(Text + Web Speech TTS/STT)"]
    end

    subgraph API["Backend API (Express 5 + TypeScript — :5001 / :8080)"]
        Core["Core ERP API (backend/api.ts)<br/>Auth · RBAC · POS · Inventory · Reports · Storefront"]
        Modules["Domain Routers<br/>crmRoutes · mountHrRoutes · admin/branchInventory"]
        OCR["Gemini Vision OCR &amp; Shop AI<br/>invoiceParser.ts · aiTools.ts (9 ERP Tools)"]
        Agent["Autonomous Procurement Agent<br/>backend/agent/ (12 REST Endpoints + node-cron)"]
    end

    subgraph Data["Persistence & External Services"]
        MySQL[("MySQL 8/9<br/>Core Tables + 16 SQL Migrations<br/>+ 9 agent_* Tables")]
        GCS["Google Cloud Storage<br/>Backups · Product Images · OCR Staging"]
        Gemini["Google Gemini 2.5 Flash<br/>(Vertex AI / Developer API)"]
        Circle["Circle Developer-Controlled Wallets<br/>USDC on Base Sepolia Testnet"]
    end

    UI -->|"JWT + X-Branch-Id / X-Shop-Id"| Core
    PWA -->|"Sync when online"| Core
    AI_UI -->|"POST /api/chat"| OCR
    Core --> Modules
    Core --> MySQL
    Modules --> MySQL
    Core --> GCS
    OCR --> Gemini
    OCR --> GCS
    Agent --> MySQL
    Agent --> Gemini
    Agent -->|"Policy-Gated Transfers"| Circle
```

### Autonomous Procurement Safety Flow

The customer-facing shop assistant (`backend/aiTools.ts`) and the autonomous procurement agent (`backend/agent/tools/geminiTools.ts`) use **completely separate tool registries** — the shop assistant structurally has no access to wallet or payment tools. Within the procurement agent, the LLM only proposes actions; the deterministic Policy Engine is the sole authority that permits a transfer.

```mermaid
%%{init: {'theme': 'base', 'themeVariables': { 'darkMode': true, 'background': '#0d1117', 'primaryColor': '#21384A', 'primaryTextColor': '#ffffff', 'primaryBorderColor': '#79ADAD', 'lineColor': '#79ADAD', 'secondaryColor': '#396685', 'tertiaryColor': '#162533', 'edgeLabelBackground': '#21384A' }}}%%
flowchart LR
    Trigger["Manual /api/agent/run<br/>or Daily node-cron"] --> Guard{"Kill Switch<br/>AGENT_ENABLED &amp;<br/>Policy Active?"}
    Guard -- "No" --> Abort["ABORTED<br/>(0 LLM tokens spent)"]
    Guard -- "Yes" --> Loop["Gemini 2.5 Flash<br/>(temperature: 0)<br/>Scan → Velocity → Supplier → Draft PO"]
    Loop --> Policy["Deterministic 8-Rule Policy Engine<br/>(Server-Side Re-Check from Live DB)"]
    Policy -- "ALLOW" --> Pay["Idempotent agent_payments Row<br/>→ Circle SCA Transfer (Base Sepolia USDC)"]
    Policy -- "ESCALATE" --> Human["Human Escalation Queue<br/>(agent_escalations → /agent UI)"]
    Policy -- "DENY" --> Audit["Refuse &amp; Record Full Rule Table<br/>(agent_policy_checks + agent_decisions)"]
```

### Key Architectural Notes
- **Monorepo Layout**: The active Next.js 16 application lives at the repository root (`app/`, `components/`, `lib/`, `shared/`), and the Express API lives in `backend/`. Each has its own `package.json` and `npm install`. The `frontend/` and `client/` directories are legacy Vite apps not used in production deployments.
- **Two-Stage Database Initialization**:
  1. On backend startup, `runInitializeDatabase()` (`backend/db.ts`) creates the core ERP tables and idempotently ensures columns/indexes, while `ensureAgentTables()` (`backend/agent/db/schema.ts`) creates the 9 `agent_*` tables.
  2. Additional modules (`returns`, `customer_debts`, `expenses`, `sale_payments`, `product_units`, `product_barcodes`, `coupons`, `tax_rates`, `accounts`, `journal_*`, `hr_*`) are defined in `backend/sql/*.sql` and applied in dependency order via `backend/scripts/run-migrations.ts`.

---

## Getting Started

### Prerequisites
- **Node.js** `18+` (`20` is used in `Dockerfile` and `backend/Dockerfile`) and **npm**
- **MySQL** `8.x` or `9.x` (local instance or Google Cloud SQL)

### 1. Clone & Install Dependencies

```bash
git clone https://github.com/omarek386/Crown-Project-clean-master.git
cd Crown-Project-clean-master

# Install root (Next.js frontend + concurrently runner) dependencies
npm install

# Install backend (Express API) dependencies
cd backend
npm install
cd ..
```

### 2. Configure Environment Variables

Never commit secrets or real API keys. Reference [`.env.example`](./.env.example) for the full set of tuning options.

**Frontend (`.env.local` at repository root):**

```env
NEXT_PUBLIC_API_URL=http://localhost:5001
```

**Backend (`backend/.env`):**

```env
# Server & Auth
PORT=5001
JWT_SECRET=replace-with-strong-random-secret
CORS_ORIGIN=http://localhost:3000

# MySQL Database (TCP mode; for Cloud SQL Unix socket, use INSTANCE_CONNECTION_NAME)
DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=root
DB_PASSWORD=replace-with-db-password
DB_NAME=crown_services_dev
DB_SSL=false

# Google Gemini (AI Assistant, Invoice OCR & Procurement Agent)
GEMINI_API_KEY=replace-with-gemini-api-key
GEMINI_USE_VERTEXAI=false
GEMINI_MODEL=gemini-2.5-flash

# Optional: Autonomous Procurement Agent (Testnet Only)
AGENT_ENABLED=false
AGENT_NETWORK_MODE=TESTNET
AGENT_CRON=0 4 * * *
CIRCLE_BLOCKCHAIN=BASE-SEPOLIA
CIRCLE_ACCOUNT_TYPE=SCA
CIRCLE_API_KEY=TEST_API_KEY:replace-with-circle-sandbox-key
CIRCLE_ENTITY_SECRET=replace-with-registered-entity-secret
CIRCLE_WALLET_SET_ID=
EXPLORER_BASE_URL=https://sepolia.basescan.org/tx/
```

<details>
<summary><strong>Optional Production / Cloud Environment Variables</strong></summary>

| Variable | Purpose |
| :--- | :--- |
| `INSTANCE_CONNECTION_NAME` | Google Cloud SQL Unix socket connection (`/cloudsql/<instance>`) |
| `GOOGLE_CLOUD_PROJECT`, `VERTEX_LOCATION` | Vertex AI Gemini settings when `GEMINI_USE_VERTEXAI=true` (default) |
| `GCS_INVOICE_IMAGES_BUCKET`, `GCS_PRODUCT_IMAGES_BUCKET` | Google Cloud Storage buckets for OCR staging and product images |
| `BACKUP_ENABLED`, `BACKUP_GCS_BUCKET` | Scheduled SQL backups to Google Cloud Storage |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`, `APP_URL` | Outbound email delivery via Nodemailer (password reset, invites) |
| `DOMAIN_VERIFY_CNAME_ROOT` | Custom storefront domain DNS verification target |

</details>

### 3. Initialize the Database & Run Migrations

On a fresh MySQL database (`CREATE DATABASE crown_services_dev;`), run the two-step schema initialization:

```bash
# Step A: Boot the backend once to run runInitializeDatabase() + ensureAgentTables()
# Wait until you see "✅ Tables verified" and "✅ Data inserted", then stop (Ctrl+C).
npm run backend

# Step B: Apply the 16 idempotent SQL migrations (returns, debts, accounting, HR, units, coupons)
cd backend
npx ts-node scripts/run-migrations.ts
cd ..
```

> [!NOTE]
> During startup, `backend/db.ts` catches `ER_DUP_FIELDNAME` and `ER_DUP_KEYNAME` on idempotent `ALTER TABLE` checks by design. Confirm successful boot via `✅ Tables verified` and `GET /api/health`.

### 4. Run Locally

```bash
# Start both Next.js frontend (:3000) and Express backend (:5001) concurrently
npm run dev:all
```

Verify both services are healthy:

```bash
curl http://localhost:5001/api/health
curl -I http://localhost:3000/
```

#### Useful Scripts & Verification Commands

| Command | Description |
| :--- | :--- |
| `npm run dev:all` | Run Next.js frontend (`:3000`) and Express backend (`:5001`) together |
| `npm run dev` | Run Next.js frontend only |
| `npm run backend:dev` | Run Express backend with auto-reload (`ts-node-dev`) |
| `npm run build` | Production Next.js build (`next build --webpack`) |
| `npm run lint` | Run ESLint across the repository |
| `npm run check:mojibake` | Check for UTF-8 / Arabic encoding corruption (`scripts/check-mojibake.js`) |
| `cd backend && npx tsc --noEmit -p tsconfig.json` | Typecheck backend TypeScript |
| `cd backend && npx ts-node agent/policy/policyEngine.test.ts` | Run the 28 deterministic Policy Engine unit tests |
| `cd backend && npx ts-node scripts/seed-demo-data.ts --shop=2` | Seed idempotent `DEMO`-tagged ERP products and sales |
| `cd backend && npx ts-node agent/db/seed.ts --shop=2` | Seed testnet procurement agent scenarios (requires `AGENT_NETWORK_MODE=TESTNET`) |

### 5. Docker & Google Cloud Run

Production container builds and Google Cloud Build pipelines are included at the repository root:

- **Frontend container**: [`Dockerfile`](./Dockerfile) (`NEXT_PUBLIC_API_URL` passed as `--build-arg`, listens on `8080`)
- **Backend container**: [`backend/Dockerfile`](./backend/Dockerfile) (compiles TypeScript to `dist/api.js`, includes `default-mysql-client` for backup restore, listens on `PORT` / `8080`)
- **Cloud Build pipelines**: [`cloudbuild.full.yaml`](./cloudbuild.full.yaml) (deploys `crown-api` then `crown-web`), [`cloudbuild.backend.yaml`](./cloudbuild.backend.yaml), and [`cloudbuild.frontend.yaml`](./cloudbuild.frontend.yaml)

For detailed deployment steps, see [`docs/DEPLOY-FROM-GITHUB-CLOUDRUN.md`](./docs/DEPLOY-FROM-GITHUB-CLOUDRUN.md), [`docs/CLOUD-BUILD-TRIGGERS.md`](./docs/CLOUD-BUILD-TRIGGERS.md), and [`docs/PREFLIGHT.md`](./docs/PREFLIGHT.md).

---

## Project Structure

```text
Crown-Project-clean-master/
├── app/                              # Next.js 16 App Router (active frontend)
│   ├── agent/                        # Autonomous Procurement Agent dashboard & audit timeline
│   ├── admin/                        # Platform admin & license/AI code management (/admin/codes)
│   ├── components/                   # Shared UI (AIAssistant, BarcodeScanner, Sidebar, PlanCards, login/)
│   ├── contexts/                     # Auth, Branch, Currency, Language (AR/EN), Offline, Theme contexts
│   ├── dashboard/                    # Executive analytics dashboard
│   ├── excel-import/                 # Power Query–style Excel/CSV & Gemini OCR invoice import
│   ├── guards/                       # Client-side RBAC & plan route guards (useRouteGuard.ts)
│   ├── hr/                           # HR suite (employees, attendance, devices, leave, overtime, payroll, reports, sessions)
│   ├── inventory/                    # Inventory management & import-fixes/[batchId]
│   ├── invoices/                     # Sales invoices & printable receipts
│   ├── pos/                          # Point of Sale workspace
│   ├── store-admin/                  # Accounting, backup, branches, coupons, CRM, expenses, notifications,
│   │                                 # on-account, orders, payments, purchases, reports, returns, store, tax-reports, users
│   ├── storefront/                   # Public online store (/storefront, /storefront/[shopId], product details)
│   ├── system/                       # Super Admin system dashboard & global user management
│   ├── track/                        # Public online order tracking
│   ├── manifest.ts                   # Dynamic PWA web app manifest
│   └── permissions.ts                # Frontend RBAC & navigation capability mapping
├── backend/                          # Express 5 + TypeScript API server
│   ├── agent/                        # Autonomous Procurement & USDC Payment Agent
│   │   ├── db/                       # 9 agent_* table DDL (schema.ts) & testnet seeder (seed.ts)
│   │   ├── orchestrator/             # Gemini tool loop (agentOrchestrator.ts) & cron (agentScheduler.ts)
│   │   ├── policy/                   # Deterministic 8-rule policyEngine.ts, contextLoader.ts & 28 unit tests
│   │   ├── routes/                   # 12 lazily-imported REST endpoints (agentRoutes.ts)
│   │   ├── tools/                    # 7 isolated agent tool declarations & handlers
│   │   └── wallet/                   # Testnet-only Circle SDK client & USDC transfer service
│   ├── hr/                           # HR routes (mountHrRoutes.ts) & login session hooks
│   ├── routes/                       # Admin & branch-inventory route modules
│   ├── scripts/                      # Migrations runner, demo seeders, Circle wallet & inspection scripts
│   ├── services/                     # Gemini Vision OCR (invoiceParser.ts), GCS staging, FX rates, usage limits
│   ├── shared/                       # Backend copies of plan, schema, and type definitions
│   ├── sql/                          # 16 idempotent production-safe SQL migrations + license code seed
│   ├── migrations/                   # Reference SQL DDL snapshots (001–009)
│   ├── api.ts                        # Main Express server & ERP REST routes
│   ├── aiTools.ts                    # 9 shop AI assistant function-calling tools
│   ├── backupService.ts              # Per-shop Excel backup/restore & GCS SQL backups
│   ├── crmRoutes.ts                  # CRM customer & follow-up endpoints
│   ├── db.ts                         # MySQL pool & boot-time schema initializer
│   ├── geminiConfig.ts               # Shared @google/genai Vertex AI / Developer API configuration
│   ├── rbacCapabilities.ts           # Backend RBAC capability matrix
│   └── Dockerfile                    # Backend container image (Cloud Run)
├── components/ui/                    # Reusable Radix / shadcn-style UI primitives
├── lib/                              # API base config, formatters, IndexedDB offline queue
├── public/                           # Service worker (sw.js), PWA icons, landing UI screenshots
├── shared/                           # Single source of truth for subscription plans (plans.ts)
├── ai/knowledge/                     # Markdown system knowledge base loaded by the AI assistant
├── docs/                             # Deployment guides, checklists, and agent docs (docs/agent/)
├── scripts/                          # Cloud Run deploy scripts, production verification & mojibake check
├── cloudbuild.*.yaml                 # Google Cloud Build pipelines (full, backend, frontend)
├── Dockerfile                        # Root Next.js container image (Cloud Run)
├── .env.example                      # Environment variable reference (no secrets)
└── package.json                      # Root scripts & Next.js dependencies
```

<details>
<summary><strong>Additional Repository Documentation</strong></summary>

- [`backend/API_ENDPOINTS.md`](./backend/API_ENDPOINTS.md) — Auth, user, and invite endpoints
- [`docs/agent/SUBMISSION.md`](./docs/agent/SUBMISSION.md) — Autonomous Procurement Agent architecture & safety design
- [`docs/agent/DEMO_RUNBOOK.md`](./docs/agent/DEMO_RUNBOOK.md) — Testnet agent reset & verification runbook
- [`docs/EXCEL_IMPORT_POWER_QUERY.md`](./docs/EXCEL_IMPORT_POWER_QUERY.md) — Excel/CSV import pipeline notes
- [`docs/DEPLOY-FROM-GITHUB-CLOUDRUN.md`](./docs/DEPLOY-FROM-GITHUB-CLOUDRUN.md) — Cloud Run & Cloud Build deployment guide
- [`ai/knowledge/`](./ai/knowledge/) — ERP domain knowledge files consumed by the AI assistant

</details>

---

<div align="center">

<img src="https://capsule-render.vercel.app/api?type=waving&color=0:79ADAD,45:396685,100:21384A&height=110&section=footer" alt="Crown Services ERP Footer" width="100%" />

</div>
