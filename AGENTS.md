# AGENTS.md — Hikkaduwa Bank (HMCS) Project Rules

## 1. Project Overview
Integrated banking & financial management system for **Hikkaduwa Multi-Purpose Co-operative Society Ltd. (HMCS)**.

- **Backend (`hmcs-backend/`):** Java 21 + Spring Boot microservices behind Spring Cloud Gateway (`hmcs-api-gateway` on port `8080`):
  - `hmcs-member-auth-service` (`8081`): Auth, MFA/OTP, users, tenants, members (`/api/v1/auth/**`, `/api/v1/members/**`)
  - `hmcs-savings-service` (`8082`): Savings accounts, transactions, fixed deposits, branch activities (`/api/v1/accounts/**`, `/api/v1/savings/**`, `/api/v1/transactions/**`, `/api/v1/fixed-deposits/**`, `/api/v1/fixed-deposit-types/**`, `/api/v1/branch/**`)
  - `hmcs-loan-service` (`8084`): Loans, approvals, schedules, field collections, ledger (`/api/v1/loans/**`, `/api/v1/ledger/**`)
  - `hmcs-pawning-service` (`8085`): Gold loan pawning tickets & payments (`/api/v1/pawning/**`)
  - `hmcs-reporting-service` (`8087`): Reports & admin summaries (`/api/v1/reports/**`, `/api/v1/admin/**`)
  - `hmcs-audit-service` (`8089`): Audit logs & auditor comments (`/api/v1/audit/**`)
- **Frontend (`hmcs-frontend/`):** React 19 + TypeScript + Vite + Tailwind CSS + MUI.
- **Database & Observability (`docker-compose.yml`):** PostgreSQL 15 (`hmcs_db`), Adminer (`8081`), Loki + Promtail + Grafana (`logging-config/`).

---

## 2. Critical Backend Rules
- **Branch Isolation (BOLA Prevention):** Always derive the caller's `branchId` on the server from the JWT via `BranchContext.extractBranchId(request)` — never trust a `branchId` sent in request parameters or bodies for authorization.
- **Multi-Tenancy:** Respect Hibernate `@TenantId` (`tenantId`) on entities (`Member`, `Account`, etc.). Never bypass tenant isolation unless explicitly required and authorized.
- **Error Handling & Logging (`docs/ERROR_HANDLING_AND_LOGGING_POLICY.md`):**
  - Keep `server.error.include-message: never`, `include-stacktrace: never`, and `include-binding-errors: never`.
  - Never leak stack traces, tokens, or credentials in API responses or logs.
- **API Backward Compatibility:** Never break existing REST endpoint contracts, paths, or JSON field names (e.g., `membershipNumber`, `photographUrl`, `digitalSignatureUrl`) without updating every consumer across services and frontend.
- **Heavy Payload Caution:** `Member` (`photographUrl`, `digitalSignatureUrl`), `Account` (`specimenSignature`), and `FixedDeposit` (`depositorSignature`) store Base64 data URLs in `TEXT` columns. When adding new list endpoints or projections, avoid returning large Base64 blobs unless requested.

---

## 3. Frontend Rules (`hmcs-frontend/`)
- **Trilingual i18n (`en`, `si`, `ta`):**
  - Wrap all UI text in `t(...)` from `useLanguage()` (`src/context/LanguageContext.tsx`).
  - Whenever adding or modifying a key, ensure **both** `translations` (`{ en, si }`) **and** `tamilDict` (`ta`) have entries so switching to English, Sinhala, or Tamil never falls back to another language.
  - Prefer clean English keys or ensure every Sinhala key used in `t(...)` also exists in `translations`.
- **Terminology:** Use **`CID`** for member/client ID labels in UI tables, search cards, and modals (while keeping the underlying API field `membershipNumber` intact).
- **API Caching & Invalidation (`src/utils/requestCache.ts`):**
  - Branch-scoped read endpoints in `account.service.ts`, `loan.service.ts`, and `pawning.service.ts` use `cachedFetch` keyed by `getActiveBranchCacheKey()`.
  - Any new write/mutation (`POST`, `PUT`, `DELETE`) **must** call `invalidateCache('branch:')` (or `'global:'` for type/config changes).
  - `logout()` in `auth.service.ts` clears the cache via `invalidateCache()`.
- **Performance & UX:**
  - Avoid duplicate concurrent API calls on mount and avoid firing requests for inactive tabs unnecessarily.
  - Show proper loading indicators (`Loader2` / `'...'`) while async lists load instead of displaying `0` or empty-state messages prematurely.
  - Keep `SystemAdminDashboard` scrolling naturally at page level (`min-h-screen`) rather than trapping tables in cramped `h-screen` / `overflow-hidden` boxes, and paginate large tables.

---

## 4. Verification & Git Workflow
- **Frontend build check (run before committing frontend changes):**
  ```bash
  cd hmcs-frontend && npm run build
  ```
- **Backend build check:** Each microservice builds with Java 21 / Maven (`mvn clean package -Dmaven.test.skip=true`, as defined in service `Dockerfile`s).
- **Local dev proxy:** `hmcs-frontend/.env.local` sets `VITE_PROXY_TARGET=http://localhost:8080` for local API Gateway routing (`vite.config.ts`).
- **Commit & push hygiene:** Never commit `.env`, secrets, `hmcs-logs/`, or temporary scratch files.
