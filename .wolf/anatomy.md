# anatomy.md

> Auto-maintained by OpenWolf. Last scanned: 2026-08-07T00:03:21.651Z
> Files: 333 tracked | Anatomy hits: 0 | Misses: 0

## ./

- `.deploy-trigger` (~34 tok)
- `.dockerignore` — Docker ignore rules (~115 tok)
- `.editorconfig` — Editor configuration (~62 tok)
- `.gcloudignore` (~16 tok)
- `.gitignore` — Git ignore rules (~293 tok)
- `AGENTS.md` — OpenWolf (~68 tok)
- `BACKEND_IMPORT_CHANGES.md` — Backend Excel/CSV Import – Manual Edits for `backend/api.ts` (~1372 tok)
- `CHANGES_SUMMARY_INVOICE_RETURNS_DASHBOARD.md` — ملخص التعديلات: طباعة الفاتورة + سجل المرتجعات + لوحة التحكم (~698 tok)
- `CLAUDE.md` — OpenWolf (~57 tok)
- `cloudbuild.backend.yaml` — Build + Deploy Backend (crown-api) only. For API+web on master, use cloudbuild.full.yaml. (~770 tok)
- `cloudbuild.frontend.yaml` — Build + Deploy Frontend (crown-web) with NEXT_PUBLIC_API_URL baked at build time. (~451 tok)
- `cloudbuild.full.yaml` — Full deploy from master: crown-api (backend) then crown-web (frontend). (~960 tok)
- `cloudbuild.yaml` — Build Next.js frontend for crown-web only. For API+web on master, use cloudbuild.full.yaml. (~597 tok)
- `DEVELOPER_NOTES_ONLINE_ORDERS.md` — Developer Notes: Online Orders & Invoice Integration (~1130 tok)
- `Dockerfile` — Docker container definition (~326 tok)
- `env.yaml` (~18 tok)
- `eslint.config.cjs` (~90 tok)
- `EXCEL_IMPORT_REDO_SUMMARY.md` — Excel/CSV Import Redo – Summary and Testing (~1025 tok)
- `GEMINI.md` — OpenWolf (~68 tok)
- `IMPLEMENTATION_SUMMARY.md` — Crown Services ERP - Implementation Summary (~1959 tok)
- `IMPORT_UPGRADE_DELIVERY.md` — Excel Import + Invoice Scan Upgrade – Delivery Summary (~688 tok)
- `INVENTORY-EXCEL-IMPORT-DONE.md` — Excel Import & Inventory Deletion — DONE (~251 tok)
- `invoice.ejs` (~371 tok)
- `next-env.d.ts` — / <reference types="next" /> (~72 tok)
- `next.config.mjs` — Next.js configuration (~139 tok)
- `package-lock.json` — npm lock file (~91824 tok)
- `package.json` — Node.js package manifest (~998 tok)
- `postcss.config.js` — PostCSS configuration (~21 tok)
- `README.md` — Project documentation (~1570 tok)
- `RUN_FIXES.md` — أوامر إغلاق الأخطاء نهائيًا / Close errors for good (~219 tok)
- `tailwind.config.js` — Tailwind CSS configuration (~102 tok)
- `tsconfig.json` — TypeScript configuration (~172 tok)
- `tsconfig.tsbuildinfo` (~73589 tok)

## .claude/

- `settings.json` (~514 tok)

## .claude/commands/

- `reframe.md` — Mode: migrate [framework] (~551 tok)
- `security-audit.md` — Layer 1 — Dependencies (~510 tok)

## .claude/rules/

- `openwolf.md` (~328 tok)

## .cursor/rules/

- `openwolf.mdc` (~87 tok)

## .opencode/command/

- `reframe.md` — Mode: migrate [framework] (~551 tok)
- `security-audit.md` — Layer 1 — Dependencies (~510 tok)

## .opencode/plugin/

- `openwolf.ts` — OpenWolf plugin entry — installed by `openwolf init --agent opencode`. (~74 tok)

## .opencode/plugin/openwolf/

- `anatomy.ts` — Exports parseAnatomy, serializeAnatomy, extractDescription, STORE_FILE + 12 more (~2922 tok)
  - fn `parseAnatomy` L5-28 (~207 tok)
  - fn `serializeAnatomy` L29-53 (~240 tok)
  - fn `extractDescription` L54-106 (~577 tok)
  - fn `sha256` L107-110 (~33 tok)
  - section `StoreFileEntry` L111-121 (~83 tok)
  - section `AnatomyStoreData` L122-127 (~63 tok)
  - fn `newStore` L128-132 (~64 tok)
  - fn `loadStore` L133-142 (~92 tok)
  - fn `saveStore` L143-157 (~162 tok)
  - fn `renderStore` L158-188 (~380 tok)
  - fn `renderToFile` L189-202 (~146 tok)
  - fn `importFromMarkdown` L203-227 (~305 tok)
  - fn `loadStoreReconciled` L228-240 (~137 tok)
  - fn `lockSleep` L241-244 (~31 tok)
  - fn `withAnatomyLock` L245-276 (~373 tok)
- `fs.ts` — Exports getWolfDir, wolfDirExists, readJSON, writeJSON + 6 more (~538 tok)
  - fn `getWolfDir` L5-8 (~28 tok)
  - fn `wolfDirExists` L9-12 (~31 tok)
  - fn `readJSON` L13-20 (~50 tok)
  - fn `writeJSON` L21-33 (~144 tok)
  - fn `readMarkdown` L34-41 (~41 tok)
  - fn `appendMarkdown` L42-47 (~64 tok)
  - fn `timeShort` L48-52 (~46 tok)
  - fn `timestamp` L53-56 (~22 tok)
  - fn `normalizePath` L57-60 (~24 tok)
  - fn `estimateTokens` L61-64 (~60 tok)
- `index.ts` — Exports OpenWolf (~1081 tok)
- `post-read.ts` — Exports handlePostRead (~629 tok)
  - fn `handlePostRead` L7-57 (~553 tok)
- `post-write.ts` — Exports handlePostWrite, summarizeEdit, autoDetectBugFix, detectFixPattern (~3226 tok)
  - fn `handlePostWrite` L8-39 (~302 tok)
  - fn `updateAnatomy` L40-86 (~473 tok)
  - fn `appendToMemory` L87-114 (~302 tok)
  - fn `trackSession` L115-150 (~338 tok)
  - fn `summarizeEdit` L151-184 (~471 tok)
  - fn `autoDetectBugFix` L185-228 (~523 tok)
  - fn `detectFixPattern` L229-265 (~610 tok)
  - fn `extractChangedLines` L266-270 (~88 tok)
- `pre-read.ts` — Exports handlePreRead (~685 tok)
  - fn `handlePreRead` L7-63 (~613 tok)
- `pre-write.ts` — Exports handlePreWrite (~1167 tok)
  - fn `tokenize` L14-21 (~63 tok)
  - fn `handlePreWrite` L22-35 (~132 tok)
  - fn `checkCerebrum` L36-65 (~369 tok)
  - section `BugEntry` L66-74 (~37 tok)
  - fn `checkBugLog` L75-105 (~399 tok)
- `session.ts` — Exports getSessionState, setSessionState, deleteSession, handleSessionStart (~952 tok)
  - fn `getSessionState` L8-11 (~33 tok)
  - fn `setSessionState` L12-15 (~33 tok)
  - fn `deleteSession` L16-19 (~26 tok)
  - fn `handleSessionStart` L20-89 (~783 tok)
- `stop.ts` — Exports handleStop (~1444 tok)
  - fn `handleStop` L6-35 (~262 tok)
  - fn `checkForMissingBugLogs` L36-50 (~165 tok)
  - fn `buildLedgerEntry` L51-114 (~743 tok)
  - fn `appendSessionSummary` L115-126 (~218 tok)
- `types.ts` — Exports FileRead, FileWrite, SessionState, PartialSessionState + 2 more (~217 tok)

## ai/knowledge/

- `00-overview.md` — Crown Services ERP – System Overview (~365 tok)
- `01-roles-permissions.md` — Roles and Permissions (~479 tok)
- `02-pos-workflow.md` — POS Workflow (~281 tok)
- `03-inventory-invoices-online.md` — Inventory, Invoices, Online Orders (~417 tok)
- `04-payments-users-rbac.md` — Payments, Users, Recent RBAC Updates (~800 tok)

## app/

- `api-config.ts` — Single source: lib/api.ts (NEXT_PUBLIC_API_URL; no localhost in production) (~107 tok)
- `globals.css` — Styles: 47 rules, 9 vars, 4 media queries, 2 animations (~5448 tok)
- `head.tsx` — Head (~125 tok)
- `layout.tsx` — metadata (~213 tok)
- `loading.tsx` — Loading (~50 tok)
- `manifest.ts` — Exports manifest (~336 tok)
- `page.tsx` — RootPage — uses useRouter, useEffect (~411 tok)
- `permissions.ts` — Single source of truth for role-based permissions and navigation. (~8441 tok)
  - fn `getPlanFeatures` L99-155 (~633 tok)
  - fn `getDefaultRedirect` L156-168 (~176 tok)
  - fn `canAccessHrManager` L169-219 (~397 tok)
  - fn `canAccessHrEmployeeOnly` L220-235 (~120 tok)
  - fn `canAccessAccountant` L236-260 (~194 tok)
  - fn `canAccessSales` L261-281 (~162 tok)
  - fn `canAccessWarehouse` L282-308 (~220 tok)
  - fn `canAccessCashier` L309-334 (~217 tok)
  - fn `canAccess` L335-493 (~1699 tok)
  - fn `canSeeDomainSection` L494-499 (~65 tok)
  - section `NavItem` L500-511 (~78 tok)
  - fn `getAllowedNav` L512-674 (~1716 tok)
  - section `NavGroupItem` L675-683 (~40 tok)
  - section `NavGroup` L684-809 (~1970 tok)
  - fn `getNavGroups` L810-839 (~204 tok)
- `providers.tsx` — Providers (~427 tok)

## app/access-denied/

- `page.tsx` — AccessDeniedContent — uses useSearchParams (~695 tok)
  - fn `AccessDeniedContent` L13-53 (~498 tok)
  - fn `AccessDeniedPage` L54-61 (~68 tok)

## app/admin/

- `page.tsx` — AdminPage — renders table — uses useState, useEffect (~3818 tok)
  - section `UserItem` L14-20 (~28 tok)
  - fn `AdminPage` L21-291 (~3636 tok)

## app/admin/codes/

- `page.tsx` — Days until unused code expires (same idea as plan code validity). (~9507 tok)
  - section `LicenseItem` L12-27 (~107 tok)
  - section `AiCodeItem` L28-52 (~151 tok)
  - fn `aiRowStatus` L53-61 (~80 tok)
  - fn `AdminCodesPage` L62-755 (~9048 tok)

## app/components/

- `AIAssistant.tsx` — Strip markdown and bullets before display and TTS so voice never says "نجوم". (~12508 tok)
  - fn `messageIsMostlyArabic` L19-23 (~52 tok)
  - fn `sanitizeAssistantText` L24-36 (~126 tok)
  - fn `resolveTtsLang` L37-48 (~149 tok)
  - fn `isLikelyArabicVoice` L49-67 (~145 tok)
  - fn `pickPreferredVoice` L68-111 (~536 tok)
  - fn `speakUtteranceWhenVoicesReady` L112-165 (~508 tok)
  - fn `AIAssistant` L166-1101 (~10758 tok)
- `BarcodeScanner.tsx` — When scanner cannot be used (no HTTPS, or unsupported), show this instead of closing immediately (~2820 tok)
  - fn `BarcodeScanner` L25-270 (~2577 tok)
- `BrandedLoadingSplash.tsx` — Same branded splash as `app/loading.tsx` — used during auth bootstrap on /login (no blank/white flash). (~252 tok)
- `CrownOutlineIcon.tsx` — Neon circuit crown matching the original brand style. (~1197 tok)
  - fn `CrownOutlineIcon` L6-99 (~1171 tok)
- `CyberpunkClock.tsx` — CyberpunkClock — uses useState, useEffect (~331 tok)
- `DashboardTopSellingProducts.tsx` — Horizontal gradient bars scaled vs max qty in the list; width animates when data refreshes. (~697 tok)
  - fn `DashboardTopSellingProducts` L22-67 (~556 tok)
- `HrPrintButton.tsx` — Hides in print; triggers browser print (Save as PDF from dialog). (~120 tok)
- `ImpersonationBanner.tsx` — ImpersonationBanner (~320 tok)
- `InstallPrompt.tsx` — InstallPrompt — uses useState, useEffect, useCallback (~764 tok)
  - fn `InstallPrompt` L7-69 (~712 tok)
- `LanguageSwitcher.tsx` — LanguageSwitcher (~276 tok)
- `NeonCrownIcon.tsx` — Sidebar / storefront crown — same outline as PWA icon, with subtle pulse. (~153 tok)
- `NotificationsBell.tsx` — INVENTORY_SOUND_ROLES — uses useRouter, useState, useRef, useEffect (~4355 tok)
  - fn `playInventoryBeep` L12-31 (~201 tok)
  - section `Notification` L32-47 (~115 tok)
  - fn `NotificationsBell` L48-356 (~3915 tok)
- `OfflineBanner.tsx` — OfflineBanner (~403 tok)
- `PlanCards.tsx` — When set, currency is controlled by the parent (e.g. login page shares state with landing sections). (~2667 tok)
  - fn `segmentPlanFeatures` L17-48 (~254 tok)
  - fn `PlanCards` L49-212 (~2265 tok)
- `ProductForm.tsx` — Branch inventory: sent with product PUT so backend can update branch_inventory in one request (~15429 tok)
  - section `ProductUnit` L9-18 (~54 tok)
  - section `Product` L19-71 (~326 tok)
  - fn `isValidImageUrl` L72-112 (~349 tok)
  - section `ProductFormProps` L113-126 (~102 tok)
  - fn `ProductForm` L127-1023 (~14497 tok)
- `PwaProvider.tsx` — PwaProvider — uses useEffect (~122 tok)
- `reportExport.ts` — Report export helpers - dynamic imports only (no top-level). (~1099 tok)
  - fn `sanitizeClone` L11-45 (~414 tok)
  - fn `exportReportToPDF` L46-85 (~355 tok)
  - fn `exportReportToCSV` L86-97 (~119 tok)
  - fn `exportReportToExcel` L98-111 (~121 tok)
- `RoleTestBar.tsx` — ROLE_LABELS — uses useState (~1080 tok)
  - fn `RoleTestBar` L20-96 (~858 tok)
- `ShopSwitcher.tsx` — ShopSwitcher — uses useState, useEffect (~1118 tok)
  - section `Shop` L9-17 (~52 tok)
  - fn `ShopSwitcher` L18-115 (~957 tok)
  - fn `getActiveShopId` L116-119 (~24 tok)
- `Sidebar.tsx` — Bell + unread count: super_admin always; otherwise plan must include notifications + storefront roles (~5910 tok)
  - fn `Sidebar` L85-477 (~5434 tok)
- `SubscriptionCountdownBanner.tsx` — SubscriptionCountdownBanner — uses useEffect (~658 tok)
  - section `SubData` L9-14 (~28 tok)
  - fn `SubscriptionCountdownBanner` L15-71 (~555 tok)
- `TopBarWidgets.tsx` — TopBarWidgets (~96 tok)

## app/components/dashboard/

- `DashboardGradientHBarChart.tsx` — شريط واحد داخل الصف (نسبة طوله إلى max في نفس السلسلة) (~1765 tok)
  - fn `DashboardGradientHBarChart` L39-138 (~1447 tok)
- `DashboardRechartsTheme.tsx` — ألوان تدرج لوحة التحكم (مطابقة لشريط «أكثر المنتجات مبيعاً»). (~105 tok)

## app/components/legal/

- `legalCopy.ts` — Exact legal copy for /privacy and /terms (AR + EN). (~530 tok)
- `LegalPageShell.tsx` — Shared neon layout for legal pages (matches login marketing theme). (~1240 tok)
  - fn `LegalPageShell` L17-102 (~1114 tok)

## app/components/login/

- `CrownNeonCrown.tsx` — Login card crown — same mark as PWA (scaled up). (~115 tok)
- `CrownServicesLogoMark.tsx` — 'lg' = login header, 'sm' = inline cards (~279 tok)
- `LandingAnimatedDashboard.tsx` — CYAN — renders chart (~3958 tok)
  - fn `accentClass` L16-45 (~322 tok)
  - fn `MiniGroupedBarChart` L46-106 (~675 tok)
  - fn `TopSellerRow` L107-145 (~388 tok)
  - fn `LandingAnimatedDashboard` L146-324 (~2420 tok)
- `LandingAnimatedInventory.tsx` — ROWS — renders table (~1845 tok)
  - fn `LiveStock` L67-71 (~43 tok)
  - fn `LiveMoneyCell` L72-76 (~46 tok)
  - fn `LandingAnimatedInventory` L77-164 (~1353 tok)
- `landingLiveNumber.ts` — Fluctuates around `base` for a “live dashboard” feel (landing demo only). (~396 tok)
- `LandingSaaS.tsx` — FEATURE_ICON — uses useState, useCallback (~7353 tok)
  - fn `LandingSaaS` L61-544 (~6871 tok)
- `LoginAboutContact.tsx` — About Us + Contact Us links below the login card (same neon style). (~2335 tok)
  - fn `LoginAboutContact` L29-204 (~2143 tok)
- `loginAboutContactCopy.ts` — Static copy for login About / Contact — kept separate for tests and reuse. (~3639 tok)
- `LoginDashboardPreview.tsx` — pairs [cyanH, magentaH] per day, 0–1 normalized heights (~3708 tok)
  - fn `accentClass` L82-98 (~164 tok)
  - fn `MiniGroupedBarChart` L99-162 (~756 tok)
  - fn `LoginDashboardPreview` L163-287 (~1795 tok)
- `LoginGeminiAddonCards.tsx` — Sync with PlanCards EGP/USD toggle (~1133 tok)
  - fn `LoginGeminiAddonCards` L19-90 (~972 tok)
- `LoginIndustryStrip.tsx` — INDUSTRY_ICONS (~750 tok)
  - fn `LoginIndustryStrip` L15-52 (~644 tok)
- `LoginLandingSections.tsx` — LoginLandingSections (~884 tok)
  - fn `LoginLandingSections` L15-65 (~786 tok)
- `LoginModal.tsx` — LoginModal — renders form — uses useRouter, useState, useEffect (~2093 tok)
  - fn `LoginModal` L19-191 (~1967 tok)
- `NeonModal.tsx` — Matches login page language (~709 tok)
  - fn `NeonModal` L20-77 (~585 tok)

## app/contexts/

- `AuthContext.tsx` — Effective role for permissions (override only applies when user.role === 'super_admin') (~5121 tok)
  - section `User` L12-29 (~96 tok)
  - section `AuthContextType` L30-293 (~2609 tok)
  - fn `useAuth` L294-301 (~52 tok)
  - fn `getStoredToken` L302-311 (~84 tok)
  - fn `getActiveShopId` L312-323 (~122 tok)
  - fn `isShopMissingError` L324-327 (~40 tok)
  - fn `getNoShopMessage` L328-358 (~244 tok)
  - fn `apiFetch` L359-402 (~484 tok)
  - fn `apiRequest` L403-524 (~1276 tok)
- `BranchContext.tsx` — getBranchDisplayName — uses useState, useCallback, useEffect, useContext (~1331 tok)
  - section `Branch` L9-18 (~49 tok)
  - fn `getBranchDisplayName` L19-24 (~73 tok)
  - section `BranchContextType` L25-35 (~88 tok)
  - fn `BranchProvider` L36-133 (~984 tok)
  - fn `useBranch` L134-141 (~56 tok)
- `CurrencyContext.tsx` — CurrencyContext — uses useEffect, useMemo, useContext (~481 tok)
- `LanguageContext.tsx` — translations — renders chart (~4815 tok)
  - section `LanguageContextType` L7-488 (~4722 tok)
  - fn `useLanguage` L489-497 (~57 tok)
- `OfflineContext.tsx` — OfflineContext — uses useState, useCallback, useEffect, useContext (~709 tok)
  - section `OfflineContextType` L7-81 (~588 tok)
  - fn `useOffline` L82-87 (~50 tok)
- `ThemeContext.tsx` — ThemeContext — uses useEffect, useContext (~433 tok)

## app/dashboard/

- `page.tsx` — Baseline qty when stocked — for «remaining X of Y» (~18669 tok)
  - section `DashboardStats` L16-21 (~30 tok)
  - section `AnalyticsSummary` L22-28 (~51 tok)
  - section `OnlineChartPoint` L29-34 (~24 tok)
  - section `OperationsChartPoint` L35-41 (~34 tok)
  - section `ChartData` L42-52 (~47 tok)
  - section `LowStockProduct` L53-64 (~84 tok)
  - section `NearExpiryRow` L65-74 (~52 tok)
  - section `RecentProduct` L75-87 (~92 tok)
  - fn `getSummaryRange` L88-115 (~383 tok)
  - fn `getTimezoneOffsetMinutes` L116-124 (~108 tok)
  - fn `normalizeTimeseriesDateForChart` L125-155 (~375 tok)
  - fn `coerceChartRows` L156-165 (~86 tok)
  - fn `listCalendarDaysInclusive` L166-183 (~205 tok)
  - fn `distributeIntegerByWeights` L184-201 (~225 tok)
  - fn `distributeSalesLikeDays` L202-218 (~174 tok)
  - fn `fillMissingDailyChartRows` L219-236 (~198 tok)
  - fn `enrichSalesChartData` L237-245 (~55 tok)
  - fn `emptyHourlyOperations` L246-255 (~95 tok)
  - fn `emptyHourlyOnline` L256-265 (~85 tok)
  - fn `enrichOperationsChartData` L266-312 (~506 tok)
  - fn `ensureOperationsCounts` L313-334 (~296 tok)
  - fn `enrichOnlineChartData` L335-344 (~56 tok)
  - fn `calcDayOverDayDelta` L345-357 (~170 tok)
  - fn `openDatePicker` L358-371 (~110 tok)
  - fn `DashboardPage` L372-1453 (~14886 tok)

## app/download/

- `page.tsx` — DownloadPage (~1256 tok)
  - fn `DownloadPage` L8-90 (~1198 tok)

## app/excel-import/

- `page.tsx` — YYYY-MM-DD when known (~20625 tok)
  - fn `scaleInvoiceLineToRate` L66-178 (~1491 tok)
  - fn `normalizeHeader` L179-182 (~34 tok)
  - fn `heuristicMap` L183-192 (~93 tok)
  - fn `buildHeadersWithFallback` L193-205 (~120 tok)
  - fn `ExcelImportPage` L206-1525 (~18479 tok)

## app/forgot-password/

- `page.tsx` — ForgotPasswordPage — renders form — uses useState (~762 tok)
  - fn `ForgotPasswordPage` L7-81 (~722 tok)

## app/guards/

- `useRouteGuard.ts` — Required feature for this route (~1599 tok)
  - fn `getAccessDeniedMessage` L11-14 (~45 tok)
  - section `RouteGuardOptions` L15-26 (~117 tok)
  - fn `resolveFeature` L27-79 (~989 tok)
  - fn `useRouteGuard` L80-113 (~330 tok)

## app/hr/

- `page.tsx` — HrDashboardPage — uses useEffect (~708 tok)
  - fn `HrDashboardPage` L10-60 (~608 tok)

## app/hr/attendance/

- `page.tsx` — Punch for others: owner/HR/branch managers (not employee self-login). (~2681 tok)
  - fn `localYmd` L11-37 (~205 tok)
  - fn `monthRange` L38-45 (~66 tok)
  - fn `HrAttendancePage` L46-231 (~2284 tok)

## app/hr/devices/

- `page.tsx` — HrDevicesPage — renders table — uses useState, useEffect (~2134 tok)
  - fn `HrDevicesPage` L13-180 (~1976 tok)

## app/hr/employees/

- `page.tsx` — emptyForm — uses useState, useEffect, useMemo (~5914 tok)
  - fn `HrEmployeesPage` L57-459 (~5480 tok)

## app/hr/leave-entries/

- `page.tsx` — LEAVE_TYPES — renders table — uses useState, useEffect (~2954 tok)
  - fn `HrLeaveEntriesPage` L34-264 (~2678 tok)

## app/hr/overtime/

- `page.tsx` — monthRange — renders table — uses useState, useMemo, useEffect (~809 tok)
  - fn `monthRange` L10-19 (~90 tok)
  - fn `HrOvertimePage` L20-78 (~616 tok)

## app/hr/payroll/

- `page.tsx` — HrPayrollPage — renders table — uses useState, useEffect (~6228 tok)
  - fn `HrPayrollPage` L44-455 (~5897 tok)

## app/hr/reports/

- `page.tsx` — monthRange — renders table — uses useState, useMemo, useEffect (~3569 tok)
  - fn `monthRange` L12-19 (~66 tok)
  - fn `fmtDate` L20-27 (~98 tok)
  - fn `fmtNum` L28-33 (~41 tok)
  - fn `HrReportsPage` L34-315 (~3229 tok)

## app/hr/sessions/

- `page.tsx` — HrSessionsPage — renders table — uses useState, useEffect (~1305 tok)
  - fn `HrSessionsPage` L16-129 (~1191 tok)

## app/icons/icon-192.png/

- `route.ts` — Next.js API route: GET (~97 tok)

## app/icons/icon-256.png/

- `route.ts` — Next.js API route: GET (~97 tok)

## app/icons/icon-384.png/

- `route.ts` — Next.js API route: GET (~97 tok)

## app/icons/icon-512.png/

- `route.ts` — Next.js API route: GET (~97 tok)

## app/inventory/

- `page.tsx` — getProductImageUrl — uses useState, useCallback, useEffect, useMemo (~11828 tok)
  - section `ProductUnit` L18-27 (~52 tok)
  - section `Product` L28-53 (~170 tok)
  - fn `getProductImageUrl` L54-63 (~122 tok)
  - fn `InventoryPage` L64-849 (~11236 tok)

## app/inventory/import-fixes/[batchId]/

- `page.tsx` — CANONICAL_FIELDS — renders table — uses useParams, useRouter, useState, useEffect (~3049 tok)
  - fn `ImportFixesPage` L42-278 (~2604 tok)

## app/invoices/

- `page.tsx` — PAGE_SIZE — uses useSearchParams, useState, useRef, useEffect (~14414 tok)
  - section `Invoice` L13-67 (~402 tok)
  - fn `formatInvoiceTableNumber` L68-75 (~84 tok)
  - fn `branchLabelForInvoice` L76-84 (~108 tok)
  - fn `invoiceRowKey` L85-88 (~35 tok)
  - fn `InvoicesPageContent` L89-966 (~13571 tok)
  - fn `InvoicesPage` L967-975 (~65 tok)

## app/lib/

- `branding.ts` — App background — must match manifest `background_color` and critical CSS in `app/layout.tsx`. (~131 tok)
- `circuitCrownSvg.ts` — Single source for the circuit-crown artwork (viewBox 0 0 24 24). (~791 tok)
  - fn `buildCircuitCrownSvgDocument` L9-38 (~703 tok)
- `format.ts` — Exports UILanguage, getLocaleForLang (~76 tok)
- `formatters.ts` — Format a number with locale-appropriate digits (Arabic in AR, English in EN). (~798 tok)
  - fn `coerceNumber` L25-35 (~116 tok)
  - fn `formatNumber` L36-51 (~112 tok)
  - fn `getCurrencySymbol` L52-63 (~112 tok)
  - fn `resolveUsdRate` L64-78 (~144 tok)
  - fn `formatCurrency` L79-100 (~205 tok)
- `hrDisplay.ts` — HR UI: date-only without ISO time suffix (e.g. 2026-03-20). (~284 tok)
- `notifications.ts` — Human-readable labels for common notification payload keys (POS / online / system). (~1374 tok)
  - fn `cleanText` L38-44 (~51 tok)
  - fn `getNotificationTitle` L45-55 (~120 tok)
  - fn `getNotificationBody` L56-66 (~114 tok)
  - fn `formatNotificationDate` L67-73 (~72 tok)
  - fn `isPlainObject` L74-78 (~65 tok)
  - fn `getNotificationPayloadRecord` L79-115 (~293 tok)
  - fn `formatPayloadRows` L116-142 (~239 tok)
  - fn `formatNotificationSummaryLine` L143-160 (~154 tok)
- `printAudit.ts` — Server audit: who printed, which branch (from X-Branch-Id / defaults). (~168 tok)
- `purchasePrintHtml.ts` — اسم المحل / Store name — يعرض بدل Crown ERP (~1062 tok)
  - fn `escapeHtml` L3-17 (~90 tok)
  - fn `buildPurchaseDocumentHtml` L18-75 (~905 tok)
  - fn `openPurchasePrint` L76-84 (~63 tok)
- `renderCrownPng.ts` — Exports renderCrownPng (~105 tok)
- `shop.ts` — Exports getStoredShopId, setStoredShopId (~284 tok)
- `stock.ts` — Display stock: for normal accounts (no branches), bind directly to product.stock_quantity. (~183 tok)

## app/login/

- `page.tsx` — LoginPage — uses useRouter, useState, useEffect (~568 tok)
  - fn `LoginPage` L12-62 (~430 tok)

## app/manual-entry/

- `page.tsx` — ManualEntryPage — uses useState, useCallback, useEffect (~1131 tok)
  - fn `ManualEntryPage` L10-95 (~1016 tok)

## app/notifications/

- `page.tsx` — NotificationsPage — uses useRouter, useState, useCallback, useEffect (~4454 tok)
  - section `Notification` L19-34 (~94 tok)
  - fn `NotificationsPage` L35-377 (~4169 tok)

## app/pos/

- `page.tsx` — applyProductDiscount — uses useState, useEffect (~22569 tok)
  - fn `applyProductDiscount` L20-36 (~173 tok)
  - section `Category` L37-42 (~22 tok)
  - section `ProductUnit` L43-50 (~35 tok)
  - section `Product` L51-69 (~112 tok)
  - fn `resolveImageUrl` L70-78 (~79 tok)
  - section `CartItem` L79-95 (~97 tok)
  - fn `PosPage` L96-1693 (~21774 tok)

## app/privacy/

- `page.tsx` — PrivacyPage (~137 tok)

## app/register/

- `page.tsx` — RegisterPage — renders form — uses useRouter, useState (~2002 tok)
  - fn `RegisterPage` L9-195 (~1929 tok)

## app/reports/

- `page.tsx` — ReportsRedirectPage — uses useRouter, useEffect (~132 tok)

## app/reset-password/[token]/

- `page.tsx` — ResetPasswordPage — renders form — uses useParams, useRouter, useState (~983 tok)
  - fn `ResetPasswordPage` L8-103 (~926 tok)

## app/settings/

- `page.tsx` — SettingsPage — uses useRouter, useState, useEffect (~8537 tok)
  - fn `SettingsPage` L14-623 (~8374 tok)

## app/store-admin/accounting/coa/

- `page.tsx` — ChartOfAccountsPage — renders form, table, chart — uses useState, useCallback, useEffect (~2480 tok)
  - section `Account` L15-25 (~52 tok)
  - fn `ChartOfAccountsPage` L26-206 (~2255 tok)

## app/store-admin/accounting/journal/

- `page.tsx` — Debit/credit use null = empty field (so 0 displays as 0, not as —) (~5958 tok)
  - section `JournalEntry` L13-25 (~86 tok)
  - section `Account` L26-33 (~46 tok)
  - section `JournalLineForm` L34-39 (~29 tok)
  - fn `emptyLine` L40-43 (~28 tok)
  - fn `isManualJournalEntry` L44-48 (~46 tok)
  - fn `JournalEntriesPage` L49-514 (~5574 tok)

## app/store-admin/accounting/reports/

- `page.tsx` — Western digits + consistent separators — avoids RTL/bidi corruption (e.g. "10.,..") (~3187 tok)
  - section `BalanceSheetItem` L13-19 (~28 tok)
  - section `ProfitLossData` L20-27 (~34 tok)
  - fn `FinancialReportsPage` L28-234 (~2976 tok)

## app/store-admin/accounting/taxes/

- `page.tsx` — AccountingTaxesPage — uses useState, useCallback, useEffect (~4124 tok)
  - fn `AccountingTaxesPage` L20-326 (~3972 tok)

## app/store-admin/backup/

- `page.tsx` — BackupPage — uses useState (~2050 tok)
  - fn `BackupPage` L10-167 (~1953 tok)

## app/store-admin/branches/

- `page.tsx` — BranchesPage — renders form, table — uses useState, useEffect (~3463 tok)
  - section `Branch` L12-21 (~47 tok)
  - fn `BranchesPage` L22-264 (~3286 tok)

## app/store-admin/coupons/

- `page.tsx` — CouponsPage — renders form, table — uses useState, useCallback, useEffect (~4538 tok)
  - fn `CouponsPage` L25-345 (~4354 tok)

## app/store-admin/crm/

- `page.tsx` — CrmCustomersPage — renders table — uses useState, useMemo, useCallback, useEffect (~4667 tok)
  - fn `CrmCustomersPage` L33-403 (~4415 tok)

## app/store-admin/crm/balances/

- `page.tsx` — CrmBalancesPage — renders table — uses useState, useCallback, useEffect (~1249 tok)
  - fn `CrmBalancesPage` L18-116 (~1096 tok)

## app/store-admin/domains/

- `page.tsx` — Legacy route - redirects to unified Store Management at /store-admin/store. (~155 tok)

## app/store-admin/expenses/

- `page.tsx` — toYYYYMMDD — renders form, table — uses useState, useCallback, useEffect (~4578 tok)
  - fn `toYYYYMMDD` L12-35 (~206 tok)
  - fn `ExpensesPage` L36-340 (~4238 tok)

## app/store-admin/inventory/slow-moving/

- `page.tsx` — exportToCSV — uses useState, useCallback, useEffect (~5662 tok)
  - section `SlowMovingItem` L14-34 (~134 tok)
  - section `Summary` L35-47 (~73 tok)
  - fn `exportToCSV` L48-67 (~228 tok)
  - fn `tiedValueFor` L68-72 (~59 tok)
  - fn `SlowMovingPage` L73-397 (~4986 tok)

## app/store-admin/inventory/stock-movements/

- `page.tsx` — StockMovementsPage — renders table — uses useState, useCallback, useEffect (~2049 tok)
  - fn `StockMovementsPage` L31-170 (~1786 tok)

## app/store-admin/inventory/stock-transfer/

- `page.tsx` — StockTransferPage — renders form, table — uses useState, useCallback, useEffect (~3616 tok)
  - fn `StockTransferPage` L28-272 (~3359 tok)

## app/store-admin/notifications/

- `page.tsx` — NotificationsPage — uses useRouter, useState, useCallback, useEffect (~3916 tok)
  - section `Notification` L20-35 (~94 tok)
  - fn `NotificationsPage` L36-311 (~3613 tok)

## app/store-admin/on-account/

- `page.tsx` — OnAccountPage — renders table — uses useState, useCallback, useEffect (~5285 tok)
  - fn `OnAccountPage` L30-396 (~5037 tok)

## app/store-admin/orders/

- `page.tsx` — OnlineOrdersPageContent — uses useSearchParams, useState, useCallback, useEffect (~4623 tok)
  - section `Order` L14-27 (~68 tok)
  - section `OrderItem` L28-38 (~64 tok)
  - fn `OnlineOrdersPageContent` L39-369 (~4255 tok)
  - fn `OnlineOrdersPage` L370-377 (~67 tok)

## app/store-admin/payments/

- `page.tsx` — PaymentsPageContent — uses useState, useCallback, useEffect (~9923 tok)
  - section `Order` L14-35 (~129 tok)
  - section `Payment` L36-55 (~120 tok)
  - section `OrderItem` L56-66 (~61 tok)
  - fn `PaymentsPageContent` L67-745 (~9368 tok)
  - fn `PaymentsPage` L746-753 (~65 tok)

## app/store-admin/purchases/invoices/

- `page.tsx` — invLineName — uses useState, useCallback, useEffect (~5862 tok)
  - fn `invLineName` L44-47 (~52 tok)
  - fn `invLineDetailSuffix` L48-59 (~207 tok)
  - fn `PurchaseInvoicesPage` L60-407 (~5174 tok)

## app/store-admin/purchases/orders/

- `page.tsx` — PO_STATUSES — uses useState, useCallback, useEffect (~7210 tok)
  - fn `lineProductName` L40-46 (~68 tok)
  - fn `poStatusLabel` L47-59 (~115 tok)
  - fn `PurchaseOrdersPage` L60-569 (~6649 tok)

## app/store-admin/purchases/returns/

- `page.tsx` — retLineName — renders table — uses useState, useCallback, useEffect (~5305 tok)
  - fn `retLineName` L39-42 (~52 tok)
  - fn `PurchaseReturnsPage` L43-366 (~4866 tok)

## app/store-admin/purchases/suppliers/

- `page.tsx` — SuppliersPage — renders form, table — uses useState, useCallback, useEffect (~2526 tok)
  - fn `SuppliersPage` L14-163 (~2348 tok)

## app/store-admin/reports/

- `page.tsx` — Local calendar YYYY-MM-DD (fixes ISO midnight shifting UTC day vs. user day). (~19713 tok)
  - section `ReportSummary` L31-57 (~336 tok)
  - fn `localDateKeyFromIso` L58-66 (~89 tok)
  - fn `formatDateStr` L67-81 (~188 tok)
  - fn `distributeProfitByRevenue` L82-100 (~218 tok)
  - fn `hourlyBellWeights24` L101-108 (~56 tok)
  - fn `distributeFloatByWeights` L109-115 (~90 tok)
  - fn `distributeIntegersByWeights` L116-130 (~178 tok)
  - fn `fillDateRange` L131-149 (~155 tok)
  - fn `normalizeDailyRevenue` L150-176 (~260 tok)
  - fn `normalizeDailyProfit` L177-185 (~69 tok)
  - fn `ensureArray` L186-189 (~26 tok)
  - fn `toNumber` L190-195 (~60 tok)
  - fn `toChartDateKey` L196-214 (~190 tok)
  - fn `normalizeRevenuePoints` L215-239 (~272 tok)
  - fn `normalizeProfitResponse` L240-259 (~245 tok)
  - fn `buildEmptyRevenue` L260-279 (~204 tok)
  - fn `buildEmptyProfit` L280-294 (~136 tok)
  - fn `normalizeReportSummary` L295-353 (~778 tok)
  - fn `ReportsCenterPage` L354-1441 (~15875 tok)

## app/store-admin/returns/

- `page.tsx` — ReturnsPage — uses useState, useCallback (~8030 tok)
  - fn `ReturnsPage` L65-613 (~7582 tok)

## app/store-admin/store/

- `page.tsx` — StoreManagementPage — renders table — uses useState, useMemo, useEffect (~4626 tok)
  - fn `StoreManagementPage` L32-382 (~4367 tok)

## app/store-admin/tax-reports/

- `page.tsx` — TaxReportsPage — renders table — uses useState, useEffect (~3969 tok)
  - fn `TaxReportsPage` L13-277 (~3818 tok)

## app/store-admin/taxes/

- `page.tsx` — TaxesPage — uses useRouter, useEffect (~173 tok)

## app/store-admin/users/

- `page.tsx` — LIMIT_MSG_AR — uses useState, useEffect, useMemo (~5977 tok)
  - section `UserItem` L11-21 (~60 tok)
  - section `Branch` L22-55 (~285 tok)
  - fn `UsersPage` L56-447 (~5511 tok)

## app/store/[shop_slug]/

- `page.tsx` — StorePreviewRedirectPage — uses useParams, useRouter, useEffect (~193 tok)

## app/storefront/

- `page.tsx` — normalizeActivityKey — uses useEffect, useSearchParams, useState, useMemo (~15868 tok)
  - fn `normalizeActivityKey` L58-65 (~50 tok)
  - fn `resolveActivityLabel` L66-81 (~328 tok)
  - fn `getTagline` L82-101 (~196 tok)
  - fn `LiveClock` L102-148 (~610 tok)
  - fn `StorefrontPageContent` L149-1130 (~14172 tok)
  - fn `StorefrontPage` L1131-1139 (~66 tok)

## app/storefront/[shopId]/

- `page.tsx` — normalizeActivityKey — uses useParams, useRouter, useState, useEffect (~3006 tok)
  - section `Product` L9-18 (~49 tok)
  - section `StorefrontData` L19-29 (~55 tok)
  - fn `normalizeActivityKey` L30-37 (~50 tok)
  - fn `resolveActivityLabel` L38-53 (~328 tok)
  - fn `StorefrontPage` L54-254 (~2447 tok)

## app/storefront/[shopId]/product/[productId]/

- `page.tsx` — StorefrontProductPage — renders table — uses useParams, useRouter, useState, useEffect (~3507 tok)
  - section `Product` L11-29 (~120 tok)
  - section `Shop` L30-36 (~34 tok)
  - fn `StorefrontProductPage` L37-275 (~3236 tok)

## app/system/

- `page.tsx` — toNumber — uses useState, useEffect (~4297 tok)
  - section `SystemStats` L10-18 (~46 tok)
  - fn `toNumber` L19-43 (~268 tok)
  - fn `SystemDashboardPage` L44-325 (~3871 tok)

## app/system/users/

- `page.tsx` — API may send boolean or numeric 0/1 from MySQL JSON (~16777 tok)
  - section `SystemUser` L26-64 (~310 tok)
  - section `SystemUsersResponse` L65-70 (~29 tok)
  - fn `userIsAccountDisabled` L71-79 (~105 tok)
  - fn `ActionsDropdown` L80-183 (~1337 tok)
  - fn `SystemUsersPage` L184-1288 (~14828 tok)

## app/terms/

- `page.tsx` — TermsPage (~134 tok)

## app/track/

- `page.tsx` — TrackPageContent — renders form, map — uses useSearchParams, useRouter, useState, useEffect (~3374 tok)
  - section `TrackData` L11-29 (~93 tok)
  - section `ShopContext` L30-36 (~29 tok)
  - fn `TrackPageContent` L37-298 (~3072 tok)
  - fn `TrackPage` L299-306 (~63 tok)

## backend/

- `.deploy-trigger` (~13 tok)
- `.dockerignore` — Docker ignore rules (~14 tok)
- `.gcloudignore` — ignore big / irrelevant (~25 tok)
- `activityLog.ts` — Exports ensureActivityLogTable, LogShopActivityOpts, logShopActivity (~584 tok)
  - fn `ensureActivityLogTable` L3-31 (~268 tok)
  - fn `logShopActivity` L32-61 (~303 tok)
- `ai-assistant.tsx` — AIAssistant — renders form — uses useState (~638 tok)
  - fn `AIAssistant` L3-66 (~626 tok)
- `aiTools.ts` — Crown AI Agent — Tool definitions + execution handlers. (~5826 tok)
  - section `ToolContext` L148-157 (~56 tok)
  - fn `exec_search_products` L158-186 (~376 tok)
  - fn `exec_create_sale` L187-281 (~1122 tok)
  - fn `exec_add_product` L282-311 (~370 tok)
  - fn `exec_update_product_price` L312-333 (~290 tok)
  - fn `exec_update_stock` L334-355 (~291 tok)
  - fn `exec_get_dashboard_stats` L356-381 (~450 tok)
  - fn `exec_get_low_stock` L382-401 (~223 tok)
  - fn `exec_get_recent_invoices` L402-420 (~217 tok)
  - fn `exec_get_invoice_details` L421-467 (~535 tok)
  - fn `isWriteTool` L468-471 (~25 tok)
  - fn `executeTool` L472-496 (~250 tok)
- `API_ENDPOINTS.md` — Crown API – Endpoints (Auth, Users, Invites) (~1140 tok)
- `api-import-upload.patch` — - a/backend/api.ts (~3154 tok)
- `api-patched.ts` — API routes: GET (2 endpoints) (~37590 tok)
  - fn `genAI` L109-120 (~114 tok)
  - fn `ensureSuperAdmin` L121-173 (~562 tok)
  - fn `authenticateToken` L174-210 (~311 tok)
  - fn `resolveShopId` L211-225 (~203 tok)
  - fn `normalizeFqdn` L226-227 (~30 tok)
  - fn `normalizeHostHeader` L228-243 (~114 tok)
  - fn `normalizeDomainInput` L244-256 (~104 tok)
  - fn `validateDomainOrThrow` L257-272 (~201 tok)
  - fn `dnsNameForDomain` L273-273 (~26 tok)
  - fn `expectedTxtValue` L274-274 (~23 tok)
  - fn `expectedCnameTarget` L275-276 (~30 tok)
  - fn `verifyDomainByTxt` L277-288 (~110 tok)
  - fn `verifyDomainByCname` L289-299 (~90 tok)
  - fn `verifyDomainDns` L300-305 (~84 tok)
  - fn `resolveShopByDomainHost` L306-345 (~408 tok)
  - fn `requireRole` L346-416 (~766 tok)
  - fn `requirePackageFeature` L417-482 (~447 tok)
  - fn `getShopTier` L483-488 (~73 tok)
  - fn `enforceProductLimit` L489-527 (~398 tok)
  - fn `normalizeText` L528-538 (~108 tok)
  - fn `getTtsLocaleForLang` L539-542 (~29 tok)
  - fn `normalizeNumber` L543-619 (~593 tok)
  - fn `buildProductImportMappingGuide` L620-648 (~328 tok)
  - fn `normalizeHeader` L649-654 (~51 tok)
  - fn `normalizeHeaderForMatch` L655-659 (~43 tok)
  - fn `isHeaderLike` L660-673 (~220 tok)
  - fn `buildIndexedMapping` L674-683 (~105 tok)
  - fn `heuristicColumnMap` L684-699 (~195 tok)
  - fn `aiColumnMap` L700-721 (~268 tok)
  - fn `mergeColumnMaps` L722-3878 (~30435 tok)
- `api.ts` — API routes: GET (2 endpoints) (~213719 tok)
- `apply-import-patch.js` — Declares fs (~1119 tok)
- `backupService.ts` — Backup: Excel per shop (multi-tenant), full DB SQL to GCS, auto cron. (~6856 tok)
  - fn `getConnectionConfig` L29-48 (~162 tok)
  - section `BackupResult` L49-56 (~38 tok)
  - fn `tmpDir` L57-91 (~603 tok)
  - fn `ensureBranchInventoryCoverage` L92-110 (~182 tok)
  - fn `rowToObj` L111-120 (~86 tok)
  - fn `generateShopBackupExcel` L121-161 (~389 tok)
  - fn `getAllShopIds` L162-168 (~96 tok)
  - fn `generateShopBackupForDownload` L169-186 (~177 tok)
  - fn `runAutoBackup` L187-252 (~658 tok)
  - fn `runBackup` L253-305 (~478 tok)
  - fn `isBackupEnabled` L306-309 (~21 tok)
  - fn `getBackupBucket` L310-314 (~31 tok)
  - fn `createPreRestoreBackup` L315-337 (~232 tok)
  - fn `restoreFromExcel` L338-600 (~3111 tok)
  - fn `restoreBackup` L601-618 (~281 tok)
- `cache.ts` — Exports buildCacheKey, createMemoryCache (~718 tok)
  - fn `buildCacheKey` L21-27 (~66 tok)
  - fn `createMemoryCache` L28-117 (~572 tok)
- `cloudrun.env.yaml` (~218 tok)
- `crmRoutes.ts` — Normalize COLUMN_TYPE for comparison (e.g. "bigint unsigned") (~4534 tok)
  - fn `planAllowsCapability` L15-47 (~340 tok)
  - fn `normColType` L48-55 (~61 tok)
  - fn `getShopsIdColumnType` L56-64 (~96 tok)
  - fn `isSafeMysqlColumnType` L65-68 (~30 tok)
  - fn `dropShopFkIfAny` L69-86 (~167 tok)
  - fn `addFkCrmCustomersShop` L87-98 (~140 tok)
  - fn `addFkFollowUpsShop` L99-110 (~133 tok)
  - fn `addFkFollowUpsCustomer` L111-126 (~196 tok)
  - fn `ensureCrmTables` L127-191 (~622 tok)
  - fn `canSeeAllCrm` L192-195 (~49 tok)
  - fn `mountCrmRoutes` L196-434 (~2556 tok)
- `db.ts` — Normalize COLUMN_TYPE for comparison (e.g. "int unsigned" vs "int(10) unsigned"). (~34233 tok)
  - fn `generatePublicCode` L16-24 (~74 tok)
  - fn `containsReplacement` L25-28 (~33 tok)
  - fn `cleanupNotificationMojibake` L29-72 (~514 tok)
  - fn `backfillNotificationPayload` L73-165 (~1078 tok)
  - fn `logPool` L166-191 (~170 tok)
  - fn `executeWithTiming` L192-211 (~184 tok)
  - fn `normColType` L212-218 (~37 tok)
  - fn `getShopsIdColumnType` L219-227 (~97 tok)
  - fn `isSafeMysqlColumnType` L228-231 (~31 tok)
  - fn `safeIdent` L232-235 (~28 tok)
  - fn `dropShopFkIfAny` L236-259 (~234 tok)
  - fn `alignShopIdColumnToShops` L260-293 (~321 tok)
  - fn `addShopForeignKeyIfMissing` L294-316 (~214 tok)
  - fn `ensureStockReservationsForeignKeys` L317-404 (~888 tok)
  - fn `ensureDatabaseExists` L405-421 (~127 tok)
  - fn `testConnection` L422-445 (~228 tok)
  - fn `isInitDeadlock` L446-452 (~75 tok)
  - fn `ensureReportingIndexes` L453-474 (~359 tok)
  - fn `initializeDatabase` L475-491 (~164 tok)
  - fn `ensureTaxRatesTable` L492-514 (~274 tok)
  - fn `ensureSuppliersTable` L515-549 (~426 tok)
  - fn `ensurePurchaseTables` L550-649 (~1139 tok)
  - fn `ensureBranchInventoryTable` L650-672 (~272 tok)
  - fn `ensureBranchInventoryColumns` L673-741 (~862 tok)
  - fn `normalizeBranchInventorySchema` L742-816 (~832 tok)
  - fn `ensureShopHasDefaultBranch` L817-854 (~480 tok)
  - fn `forceCreateBranchForEveryShop` L855-895 (~502 tok)
  - fn `forceEnsureBranchInventoryForProduct` L896-914 (~234 tok)
  - fn `migrateStockToBranchInventory` L915-939 (~285 tok)
  - fn `enforceSingleBranchForNonMultiPlan` L940-2989 (~23914 tok)
- `DEPLOY.md` — Crown API – Deploy (Cloud Run) (~1326 tok)
- `discounts.ts` — Shared discount calculation and coupon code generation. (~1412 tok)
  - fn `applyProductDiscount` L15-34 (~171 tok)
  - fn `round2` L35-43 (~74 tok)
  - fn `computeProductUnitPrice` L44-76 (~391 tok)
  - fn `transliterateArabicToLatin` L77-90 (~140 tok)
  - fn `normalizeStoreNameForCode` L91-106 (~169 tok)
  - fn `generateCouponCode` L107-138 (~288 tok)
  - fn `calculateCouponDiscount` L139-150 (~89 tok)
- `Dockerfile` — Docker container definition (~230 tok)
- `encodingGuard.ts` — Exports looksMojibake, tryFixLatin1Mojibake, fixMojibakeIfNeeded, fixMojibakeDeep, sanitizeDeep (~391 tok)
- `geminiConfig.ts` — Shared Gemini / Vertex AI settings for `@google/genai` (single SDK for Gemini Developer API + Vertex AI). (~892 tok)
  - fn `resolveVertexProjectId` L19-25 (~54 tok)
  - fn `resolveVertexLocation` L26-34 (~132 tok)
  - fn `useVertexAiGemini` L35-41 (~74 tok)
  - fn `buildGoogleGenAIOptions` L42-72 (~276 tok)
  - fn `getGeminiRequestDelayMs` L73-79 (~82 tok)
  - fn `throttleGeminiRequest` L80-85 (~50 tok)
- `loadKnowledge.ts` — Load AI knowledge from markdown files in ai/knowledge/ (~509 tok)
  - fn `loadSystemKnowledge` L11-28 (~161 tok)
  - fn `getFallbackKnowledge` L29-47 (~270 tok)
- `localHelp.ts` — Exports HelpLang, HelpTopic (~3138 tok)
  - section `HelpTopic` L3-204 (~2942 tok)
  - fn `getLocalHelp` L205-222 (~185 tok)
- `notifications.ts` — Exports NotificationPayload, parseNotificationPayload, isCorruptedText, buildNotificationText, resolveNotificationText (~3485 tok)
  - fn `parseNotificationPayload` L24-37 (~116 tok)
  - fn `toNumber` L38-42 (~31 tok)
  - fn `formatMoney` L43-48 (~62 tok)
  - fn `safeTextFromExisting` L49-61 (~113 tok)
  - fn `isCorruptedText` L62-67 (~47 tok)
  - fn `buildNotificationText` L68-236 (~2641 tok)
  - fn `resolveNotificationText` L237-256 (~242 tok)
  - fn `getFallbackText` L257-265 (~51 tok)
- `package-lock.json` — npm lock file (~57047 tok)
- `package.json` — Node.js package manifest (~329 tok)
- `rbacCapabilities.ts` — Central capability map for shop RBAC (backend enforcement). (~864 tok)
  - fn `roleHasCapability` L95-102 (~94 tok)
  - fn `roleHasAnyCapability` L103-110 (~111 tok)
  - fn `getCapabilitiesForRole` L111-118 (~78 tok)
- `rbacMiddleware.ts` — Backend RBAC: owner + super_admin bypass; otherwise need ≥1 capability (~512 tok)
  - fn `planAllowsCapability` L7-32 (~184 tok)
  - fn `requireShopCapability` L33-55 (~254 tok)
- `RESTART.md` — Backend restart instructions (~209 tok)
- `rolesPermissions.ts` — Human-readable permission buckets per shop role (documentation + diagnostics). (~343 tok)
- `systemKnowledge.ts` — Crown Services ERP – System knowledge for the AI assistant. (~2258 tok)
- `tsconfig.json` — TypeScript configuration (~122 tok)

## backend/backend/

- `package.json` — Node.js package manifest (~233 tok)

## backend/hr/

- `hrSession.ts` — Called after successful login — opens HR session row when user is linked to hr_employees. (~528 tok)
  - fn `tableExists` L3-14 (~94 tok)
  - fn `columnExists` L15-27 (~135 tok)
  - fn `recordHrEmployeeLoginOnAuth` L28-53 (~290 tok)
- `mountHrRoutes.ts` — HR module routes — mounted from api.ts before app.listen. (~18844 tok)
  - fn `isEmployeeSelfRole` L30-33 (~32 tok)
  - fn `requireHrRole` L34-43 (~144 tok)
  - fn `hoursBetween` L44-49 (~53 tok)
  - fn `formatYmdInTz` L50-57 (~70 tok)
  - fn `adjustedEmployeeBase` L58-64 (~70 tok)
  - fn `mountHrRoutes` L65-1392 (~18058 tok)

## backend/i18n/

- `ar.ts` — Exports AR (~245 tok)
- `en.ts` — Exports EN (~269 tok)
- `index.ts` — Exports Lang (~31 tok)

## backend/migrations/

- `001_suppliers.sql` — Migration: suppliers table (~259 tok)
- `002_purchases_and_stock_transfers.sql` — Migrations: Purchase tables + inventory_movements + stock_transfers (~1077 tok)
- `003_branch_inventory.sql` — Branch inventory: per-branch stock (which product belongs to which branch). (~206 tok)
- `004_branch_inventory_pivot.sql` — Pivot table: product (part_id) <-> branch (branch_id). Used by PUT /api/admin/branch-inventory/product/:id (~130 tok)
- `005_branch_inventory_product_id_and_populate.sql` — Add product_id to branch_inventory and populate from products if table empty. (~176 tok)
- `006_branch_inventory_quantity_columns.sql` — Ensure branch_inventory has quantity, created_at, updated_at and unique_product_branch. (~204 tok)
- `007_branch_inventory_normalize.sql` — Normalize branch_inventory: single product_id and quantity; UNIQUE(shop_id, branch_id, product_id). (~280 tok)
- `008_print_logs_returns_branch.sql` — Print audit + sales return branch (run if API init not yet deployed) (~199 tok)

## backend/routes/

- `admin.ts` — Admin routes: branch-inventory product assignment (Edit Product form Save). (~3076 tok)
  - section `AdminRouteDeps` L14-29 (~168 tok)
  - fn `getBranchAssignments` L30-74 (~509 tok)
  - fn `updateProductBranchInventory` L75-144 (~900 tok)
  - fn `getProductBranchIds` L145-178 (~373 tok)
  - fn `updateSingleBranchInventory` L179-217 (~627 tok)
  - fn `createAdminRouter` L218-246 (~336 tok)

## backend/routes/admin/

- `branchInventory.ts` — Branch inventory API: PUT /api/admin/branch-inventory/product/:productId (~1800 tok)
  - section `BranchInventoryDeps` L15-21 (~84 tok)
  - fn `createBranchInventoryRoutes` L22-132 (~1512 tok)

## backend/scripts/

- `run-migrations.ts` — Run production-safe migrations. (~495 tok)

## backend/services/

- `assistantFallbackKnowledge.ts` — Exports getFallbackAssistantAnswer (~1318 tok)
  - fn `normalize` L59-62 (~28 tok)
  - fn `getFallbackAssistantAnswer` L63-83 (~202 tok)
- `fxRates.ts` — Cross-currency rates for invoice import (free CDN mirror, no API key). (~1048 tok)
  - fn `normalizeFxCurrencyCode` L11-19 (~65 tok)
  - fn `fetchRateFromCdn` L20-45 (~309 tok)
  - fn `fetchCrossRate` L46-61 (~141 tok)
  - fn `multiplyInvoiceImportItems` L62-83 (~242 tok)
  - fn `scaleInvoiceMetaMoney` L84-98 (~205 tok)
- `invoiceGcs.ts` — Store invoice / PO images in Cloud Storage for Vertex Gemini `fileData.fileUri` (gs://…). (~529 tok)
  - fn `getInvoiceOcrBucketName` L11-18 (~82 tok)
  - fn `extFromMime` L19-29 (~106 tok)
  - fn `uploadInvoiceImageToGcs` L30-52 (~231 tok)
- `invoiceParser.ts` — Purchase invoice / PO image → structured line items (Gemini vision when API key is set). (~9820 tok)
  - section `InvoiceLineItem` L10-23 (~100 tok)
  - section `ParsedInvoiceMeta` L24-41 (~172 tok)
  - fn `getGeminiKey` L42-135 (~979 tok)
  - fn `getGeminiClient` L136-147 (~100 tok)
  - fn `cloneResult` L148-163 (~143 tok)
  - fn `pruneCacheIfNeeded` L164-170 (~90 tok)
  - fn `readFromCache` L171-180 (~75 tok)
  - fn `writeToCache` L181-185 (~50 tok)
  - fn `waitMs` L186-189 (~31 tok)
  - fn `withTimeout` L190-205 (~122 tok)
  - fn `isTransientAiError` L206-219 (~154 tok)
  - fn `computeBackoffMs` L220-223 (~33 tok)
  - fn `toIsoDateFromUnknown` L224-227 (~28 tok)
  - fn `deriveStructuredInvoice` L228-263 (~385 tok)
  - fn `pumpOcrQueue` L264-277 (~90 tok)
  - fn `enqueueOcr` L278-284 (~52 tok)
  - fn `optimizePayloadForAi` L285-312 (~341 tok)
  - fn `cleanModelJsonText` L313-345 (~256 tok)
  - fn `extractModelText` L346-381 (~360 tok)
  - fn `tryLooseParseObject` L382-395 (~102 tok)
  - fn `extractJsonObject` L396-405 (~120 tok)
  - fn `westernizeDigitCharsInJsonPayload` L406-409 (~32 tok)
  - fn `normalizeDigits` L410-415 (~60 tok)
  - fn `toNum` L416-423 (~73 tok)
  - fn `isValidYmd` L424-432 (~150 tok)
  - fn `normalizeExpiryDateToIso` L433-471 (~354 tok)
  - fn `normalizeBuySellForPoLine` L472-482 (~83 tok)
  - fn `clampTaxPercent` L483-491 (~92 tok)
  - fn `distributeInvoiceLevelTax` L492-523 (~368 tok)
  - fn `enrichTaxPercentFromLineAmounts` L524-886 (~4675 tok)
- `usageLimitsService.ts` — Monthly AI + OCR usage per shop (plan base limits + optional add-on bonuses). (~3657 tok)
  - fn `isGoldWeeklyTrial` L14-30 (~169 tok)
  - fn `normalizePlan` L31-36 (~64 tok)
  - fn `baseAiLimit` L37-47 (~52 tok)
  - fn `baseOcrLimit` L48-60 (~62 tok)
  - fn `firstOfCurrentMonthYmd` L61-66 (~57 tok)
  - fn `ensureUsageMonthReset` L67-98 (~255 tok)
  - fn `getUsageSnapshot` L99-154 (~585 tok)
  - fn `invalidateUsageCache` L155-159 (~50 tok)
  - fn `checkAiAllowed` L160-168 (~126 tok)
  - fn `recordAiMessage` L169-183 (~161 tok)
  - fn `checkOcrAllowed` L184-191 (~118 tok)
  - fn `perUserOcrLimit` L192-204 (~61 tok)
  - fn `ensureUserOcrUsageTable` L205-219 (~153 tok)
  - fn `getUserOcrUsedInMonth` L220-234 (~149 tok)
  - fn `checkOcrAllowedForUser` L235-256 (~234 tok)
  - fn `recordOcrUse` L257-270 (~147 tok)
  - fn `recordOcrUseForUser` L271-286 (~145 tok)
  - fn `maybeNotifyUsage` L287-323 (~490 tok)
  - fn `redeemAiCode` L324-368 (~466 tok)

## backend/shared/

- `plans.ts` — Copied from root shared/plans.ts so backend can build independently. (~2753 tok)
  - section `PlanPricing` L8-13 (~27 tok)
  - section `PlanConfig` L14-233 (~1877 tok)
  - fn `getPlanPricing` L234-240 (~74 tok)
  - fn `getPlanPricingByLanguage` L241-247 (~63 tok)
  - fn `getPlanCurrency` L248-248 (~25 tok)
  - fn `getPlanCurrencySymbol` L249-251 (~56 tok)
  - fn `getPlanFeaturesForFrontend` L252-284 (~262 tok)
  - fn `getPlanFeaturesForBackend` L285-325 (~316 tok)
- `routes.ts` — Exports api (~42 tok)
- `schema.ts` — نظام الصلاحيات (RBAC - Role-Based Access Control) (~439 tok)
- `types.ts` — Exports User, Part, Sale (~114 tok)

## backend/sql/

- `hr-module-migration.sql` — HR module (run manually or via deploy pipeline). All tables scoped by shop_id. (~1502 tok)
- `production-safe-migrations-debts-convert-returns.sql` — Crown API – Debt Convert + Returns workflow (~919 tok)
- `production-safe-migrations-discounts-coupons.sql` — Crown API – Production-safe migration: Discounts + Coupons (~1280 tok)
- `production-safe-migrations-expenses-updated-by.sql` — Crown API – Expenses: updated_by_user_id for audit (~144 tok)
- `production-safe-migrations-on-account-paid-fields.sql` — Crown API – On-Account: paid_amount, paid_by_user_id for debt history (~271 tok)
- `production-safe-migrations-on-account-returns-integration.sql` — Crown API – On-Account + Returns integration with Sales (~1172 tok)
- `production-safe-migrations-on-account-returns.sql` — Crown API – On-Account + Returns integration with Sales (~1159 tok)
- `production-safe-migrations-on-account-workflow.sql` — Crown API – On-Account workflow: debt-first, convert to sale on full payment (~819 tok)
- `production-safe-migrations-returns-debts-expenses.sql` — Crown API – Production-safe migration: Returns, On-Account (Debts), Expenses (~1147 tok)
- `production-safe-migrations-returns-print-count.sql` — Crown API – Returns: add print_count (~139 tok)
- `production-safe-migrations-sale-items-discount.sql` — Crown API – Production-safe migration: sale_items discount columns (~617 tok)
- `production-safe-migrations-tax-accounting.sql` — Crown API – Tax system + Accounting (chart of accounts, journal, payments) (~2156 tok)
- `production-safe-migrations-units-pricing-barcodes-shop.sql` — Crown API – Units Pricing + Shop-scoped Barcodes. Production-safe, idempotent. (~1377 tok)
- `production-safe-migrations-units.sql` — Crown API – Packaging Units (piece/pack/carton). Production-safe, idempotent. (~761 tok)
- `production-safe-migrations-user-admin-state.sql` — User admin state (disable/enable) source of truth (~228 tok)
- `production-safe-migrations.sql` — Crown API – Production-safe SQL (no DROP). Uses INFORMATION_SCHEMA to avoid duplicate column/index errors. (~3769 tok)
- `seed_license_codes.sql` — Seed license codes for testing / staging. Run after backend has created license_codes table. (~269 tok)

## client/

- `.gitignore` — Git ignore rules (~68 tok)
- `eslint.config.js` — ESLint flat configuration (~176 tok)
- `index.html` — client (~95 tok)
- `package-lock.json` — npm lock file (~30391 tok)
- `package.json` — Node.js package manifest (~224 tok)
- `README.md` — Project documentation (~639 tok)
- `tsconfig.app.json` (~210 tok)
- `tsconfig.json` — TypeScript configuration (~34 tok)
- `tsconfig.node.json` (~187 tok)
- `vite.config.ts` — Vite build configuration (~46 tok)

## client/src/

- `App.css` — root { (~174 tok)
- `App.tsx` — App (~85 tok)
- `index.css` — Styles: 1 rules, 1 media queries (~330 tok)
- `main.tsx` (~66 tok)

## client/src/styles/

- `global.css` — Styles: 3 rules, 3 vars (~174 tok)

## components/ui/

- `button.tsx` — buttonVariants (~476 tok)
- `card.tsx` — Card (~440 tok)
- `input.tsx` — Input (~238 tok)
- `sonner.tsx` — Toaster (~221 tok)

## docs/

- `ACCEPTANCE_CHECKLIST_FEATURES.md` — Acceptance Checklist — Crown Services Features (Tasks A, B, C) (~984 tok)
- `ADMIN-API-CURL-TESTS.md` — Admin API – curl test plan (~930 tok)
- `AI_ASSISTANT_SYSTEM_KNOWLEDGE.md` — AI Assistant – System Knowledge (~453 tok)
- `CLOUD-BUILD-TRIGGERS.md` — Cloud Build Triggers Configuration (~409 tok)
- `CLOUD-SHELL-DEPLOY.md` — نشر من Google Cloud Shell (~810 tok)
- `CROWN-API-ENV-WARNING.md` — Crown API – Env Vars Warning (~261 tok)
- `CROWN-API-TRIGGER-FIX.md` — إصلاح trigger نشر crown-api (الباك إند) (~400 tok)
- `DB-FIX-CHECKLIST.md` — DB Fix Checklist (Cloud SQL – production) (~426 tok)
- `DEPLOY-CROWN-WEB.md` — Deploy crown-web (Next.js frontend) (~750 tok)
- `DEPLOY-FROM-GITHUB-CLOUDRUN.md` — Deploy Crown (crown-api + crown-web) from GitHub to Cloud Run (~983 tok)
- `EXCEL_IMPORT_POWER_QUERY.md` — Excel/CSV Import (Power Query–style) (~660 tok)
- `P0-DEPLOYMENT-CHECKLIST.md` — P0 Production Deployment Checklist (~604 tok)
- `PREFLIGHT.md` — Crown Services ERP — Pre-flight / Sanity Checks (~387 tok)
- `PRODUCTION-API-VALIDATION.md` — Production API & Frontend Validation Plan (~328 tok)

## frontend/

- `cloudbuild.frontend.yaml` — Frontend build for crown-web. Branch: master. (~214 tok)
- `Dockerfile.web` (~163 tok)
- `index.html` — Crown Services | تاج الخدمات (~84 tok)
- `postcss.config.js` — PostCSS configuration (~26 tok)
- `tailwind.config.js` — Tailwind CSS configuration (~52 tok)
- `vite.config.ts` — Vite build configuration (~82 tok)

## frontend/src/

- `api-config.ts` — Use env at build time; dev fallback only (production must set NEXT_PUBLIC_API_URL) (~145 tok)
- `App.tsx` — PrivateRoute (~628 tok)
- `index.css` — Styles: 1 rules, 2 vars (~52 tok)
- `main.tsx` (~69 tok)

## frontend/src/assets/

- `theme.css` — Styles: 4 rules (~161 tok)

## frontend/src/components/

- `FloatingAIAssistant.tsx` — FloatingAIAssistant — renders form — uses useState (~1637 tok)
- `LanguageSwitcher.tsx` — LanguageSwitcher (~248 tok)

## frontend/src/contexts/

- `AuthContext.tsx` — AuthContext — uses useState, useEffect, useContext (~879 tok)
  - section `User` L4-11 (~47 tok)
  - section `AuthContextType` L12-84 (~599 tok)
  - fn `useAuth` L85-92 (~52 tok)
  - fn `apiRequest` L93-112 (~146 tok)
- `LanguageContext.tsx` — translations — renders chart — uses useEffect, useContext (~1388 tok)
  - section `LanguageContextType` L5-157 (~1300 tok)
  - fn `useLanguage` L158-165 (~57 tok)

## frontend/src/hooks/

- `usePermissions.ts` — Exports checkAccess (~67 tok)

## lib/

- `api.ts` — Single source for API base URL. Inlined at build time (NEXT_PUBLIC_*). (~360 tok)
- `format.ts` — Exports UILanguage, formatNumber, formatCurrency (~362 tok)
- `offline-api.ts` — Offline-aware API: when online, calls apiRequest. (~290 tok)
- `offline-queue.ts` — Offline queue using IndexedDB. (~915 tok)
  - section `QueuedItem` L13-22 (~59 tok)
  - fn `openDB` L23-38 (~179 tok)
  - fn `uuid` L39-46 (~64 tok)
  - fn `enqueue` L47-78 (~220 tok)
  - fn `getQueue` L79-95 (~144 tok)
  - fn `removeFromQueue` L96-112 (~123 tok)
  - fn `getQueueCount` L113-117 (~34 tok)
- `utils.ts` — Exports cn (~48 tok)

## public/

- `sw.js` — Declares CACHE_VERSION (~482 tok)

## scripts/

- `check-mojibake.js` — Declares fs (~253 tok)
- `deploy-backend-cloudbuild.sh` — Deploy crown-api using cloudbuild.backend.yaml (for Cloud Build triggers or manual) (~217 tok)
- `deploy-backend-cloudrun.sh` — Deploy latest master to Google Cloud Run (crown-api) (~743 tok)
- `deploy-backend-docker-cloudrun.sh` — Deploy crown-api from backend/Dockerfile to Cloud Run (no buildpacks). (~514 tok)
- `DEPLOY-CLOUDRUN.md` — Deploy Backend (crown-api) to Cloud Run من master (~392 tok)
- `DEPLOY-FRONTEND-CLOUDRUN.md` — Deploy Frontend (crown-web) to Cloud Run via Cloud Build YAML (~224 tok)
- `deploy-frontend-cloudrun.sh` (~402 tok)
- `verify-production.ps1` — P0 Production Verification Script (PowerShell) (~490 tok)
- `verify-production.sh` — P0 Production Verification Script (~377 tok)

## shared/

- `plans.ts` — Single source of truth for Crown ERP plans. (~2805 tok)
  - section `PlanPricing` L9-14 (~27 tok)
  - section `PlanConfig` L15-236 (~1915 tok)
  - fn `getPlanPricing` L237-243 (~74 tok)
  - fn `getPlanPricingByLanguage` L244-250 (~63 tok)
  - fn `getPlanCurrency` L251-251 (~25 tok)
  - fn `getPlanCurrencySymbol` L252-254 (~56 tok)
  - fn `getPlanFeaturesForFrontend` L255-287 (~262 tok)
  - fn `getPlanFeaturesForBackend` L288-327 (~315 tok)

## types/

- `pwa.d.ts` — Declares BeforeInstallPromptEvent (~41 tok)
- `web-speech.d.ts` — Minimal Web Speech API typings (SpeechRecognition) for TypeScript. (~534 tok)
  - section `SpeechRecognition` L4-24 (~273 tok)
  - section `SpeechRecognitionAlternative` L25-29 (~25 tok)
  - section `SpeechRecognitionResult` L30-36 (~56 tok)
  - section `SpeechRecognitionResultList` L37-42 (~46 tok)
  - section `SpeechRecognitionEvent` L43-58 (~96 tok)
