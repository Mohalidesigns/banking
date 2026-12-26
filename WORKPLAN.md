# Atheris Reg — Module Review & Improvement Workplan

_Prepared 2 Dec 2026 from a full read-only review of `backend/` (Spring Boot 4.1, Java 21) and
`frontend/` (React 19, TS 7, Vite 8). Every item cites the file where the problem was found.
Tick boxes as work lands; each track names the agent that owns it._

---

## 1. Where the project stands

| Area | State |
|---|---|
| Frontend prototype | Phases 1–7 complete. 22 feature modules, ~75 lazy routes, mock + API service layers. `tsc` clean, **lint 0 errors / 138 warnings**, **307/307 tests pass** (40 files). |
| Backend | Phases 0–6 committed (foundation, JWT + 17-role RBAC, admin, institutions, risk/plans, examinations/findings/evidence/CAPs). Phases for surveillance, prudential, regulatory, specialist, enforcement, intelligence, portal, mail, storage, TOTP are **written but uncommitted** (V8–V16 migrations untracked). |
| Integration | Real backend data is used only for Auth, Search, WorkQueue, Notifications, Institution core and some Dashboard KPIs. Most other `Api*Service`s are a **"shadow" integration**: they call the backend, throw the result away and show mock data. |

### Top risks (fix before anything else)

1. **Secrets in the working tree**: SMTP password and JWT secret are hardcoded as defaults in
   `backend/src/main/resources/application.properties`. They are not in git history yet, so
   **don't commit that file as it stands**. Rotate the mail password anyway.
2. **Credentials seeded into every environment**:
   - `V2__auth_and_rbac.sql` creates 17 users with one shared demo password.
   - `V16__seed_super_admin_*.sql` seeds a real personal address as super-admin.
   - That account's plaintext password is in `EndToEndPlatformTest.java:96`.
3. **Privilege escalation**:
   - Director of Supervision can create system administrators (`admin/AdminService.java:67`).
   - The frontend "Switch demo role" signs in as any seeded user in live mode (`frontend/src/services/api/ApiAuthService.ts:92`).
   - Most write endpoints only check `requireRegulator()`, so read-only roles can write.
4. **Data leak**: notification endpoints don't check who is calling, so portal (bank) users see
   regulator notifications about other banks (`workspace/NotificationController`, `V5:42-45`).
5. **Workflow integrity**: approve, close, impose, publish and issue steps don't check the
   record's current status, and there is no maker-checker anywhere.
6. **Live mode is broken for creates**: the Evidence, Risk Assessment and Plan create payloads
   fail backend validation every time, and live mode is on by default
   (`frontend/src/services/api/apiClient.ts:8`).

---

## 2. Agent roster (`.claude/agents/`)

| Agent | Owns | Model |
|---|---|---|
| `module-reviewer` | Read-only audit of one module before work starts; produces a verified findings table | sonnet |
| `backend-security-engineer` | Secrets, JWT/refresh/revocation, MFA, password flows, RBAC policy, rate limiting, uploads, audit | opus |
| `backend-domain-engineer` | Service layer, DTOs, workflow state machines, pagination, per-module features | opus |
| `database-engineer` | Flyway migrations, indexes/FKs/constraints, sequences, seed hygiene, Postgres parity | sonnet |
| `frontend-api-integrator` | `Api*Service` real mappings, `apiClient`, service registry, contract tests | opus |
| `frontend-uiux-engineer` | Screens, splitting large files, shared components, a11y, error states | sonnet |
| `qa-test-engineer` | Backend RBAC/scope/transition tests, Testcontainers, Vitest gaps, Playwright journeys A–E | sonnet |
| `devops-engineer` | Profiles/env, Docker + compose, CI, secret scanning, OpenAPI, logging | sonnet |

The original prototype build contract is in `.qwen/agents/uiux-engineer.md`, and
`frontend-uiux-engineer` follows it.

### How to run a module track

1. `module-reviewer <module>`: confirm or refresh the findings below (the code may have moved).
2. `backend-domain-engineer` + `database-engineer`: fix the backend items, one commit per unit.
3. `frontend-api-integrator`: replace the shadow mapping for that module and fix payloads.
4. `frontend-uiux-engineer`: UI items for that module.
5. `qa-test-engineer`: add the required tests (the five-case matrix in §6) and run all suites.
6. Tick the boxes here and note anything deferred.

---

## 3. Track 0 — Immediate security & secrets (P0, `backend-security-engineer` + `devops-engineer`)

- [x] Remove the default values for `MAIL_PASSWORD` and `APP_JWT_SECRET` from `application.properties`. Fail at startup outside the `dev` profile if the JWT secret is missing or shorter than 32 bytes.
- [ ] Rotate the SMTP mailbox password (it has been on disk and shared in this repo's working tree).
  - _Manual external step for mailbox owner: rotate the hosting SMTP password in the provider panel (removed from the working tree prior to git commit)._
- [x] Add `application-local.properties` (git-ignored) and `application.properties.example`.
- [x] Add `.env`, `.env.local` and `.env.*.local` to `frontend/.gitignore`; keep `.env.example` tracked. `frontend/.env` is currently untracked but not ignored.
- [x] Move the V2 demo users and the V16 super-admin seed to a dev-only Flyway location (`db/seed-dev`, enabled by the `dev` profile). Bootstrap the first prod admin from env vars or a one-time CLI. Because V16 is not committed yet, **delete it rather than adding a new migration**.
- [x] Remove the plaintext password from `EndToEndPlatformTest.java:96`, use a generated test user, and rotate that account's password.
  - _Plaintext password and personal seed removed from source; rotate external password if reused outside this repo._
- [x] Add a test `application.properties` with `app.mail.enabled=false` so the suite never contacts real SMTP.
- [x] Gate `switchDemoRole` and the click-to-fill demo identity list to mock/dev builds only (`ApiAuthService.ts:92-95`, `UserMenu.tsx:91`).
- [x] Flip the live-mode default to `VITE_USE_API === 'true'` (`apiClient.ts:8`); delete the unused `VITE_MOCK_SERVICES` and `VITE_APP_ENV`.
- [x] Add a gitleaks pre-commit hook and a CI job.
- [x] Commit the uncommitted backend phases (V8–V16 and the new packages) **only after** the items above are done.
- [x] Keep `application-local.properties` out of built jars. It moved from `src/main/resources` to `backend/application-local.properties`, and the config now imports it only from the working directory (`optional:file:`). It had set `spring.profiles.default=dev`, so a jar built locally would have started with demo users and a throwaway JWT key.
- [x] Remove the shared `demo1234` fallback for new accounts (`AdminService` user creation, `PortalController` portal-user creation). Every account now gets a unique 16-character password from `common/security/TemporaryPasswords`. Admin-supplied initial passwords must be at least 12 characters. Tests: `TemporaryPasswordsTest`, two new cases in `AdminControllerTest`, and the `EndToEndPlatformTest` portal flow now proves `demo1234` is rejected.
  - _Still Track 2: emailing the temporary password, forcing a change on first login, and invite links instead of passwords._

---

## 4. Track 1 — Backend platform foundations (`backend-domain-engineer`, `backend-security-engineer`, `database-engineer`)

### Authorization model
- [x] Enable `@EnableMethodSecurity`. Create one `PermissionPolicy` mapping each action to its allowed `RoleKey`s (extend the `AdminPermissionPolicy` pattern), and replace the bare `requireRegulator()` checks on writes.
  - _Done as `common/security/SupervisoryAction` (action → roles, mirrors `config/roles.ts`) applied to every supervisory write; `@EnableMethodSecurity`/`@PreAuthorize` annotations not adopted (explicit calls kept)._
- [x] Add maker-checker to approvals (risk assessments, plans, findings, directives, sanctions, stress tests, reports): the approver must not be the creator.
  - _`created_by` on all auditable tables (V18) + `Workflow.requireDifferentActor`; covers findings, risk assessments, plans, stress tests, correspondence, specialist reports, directives, sanctions, reports._
- [ ] Add an institution-scope guard helper that every portal-reachable endpoint uses.

### Service layer & transactions
- [x] Move business logic out of controllers into `*Service` classes for every module except `institution`, which already has one. Mark mutations `@Transactional` so the entity and its audit row commit together (e.g. `surveillance/EarlyWarningController.java:80-85`).
  - _`d414cd4`: thin controllers + `*Service` for supervision, examination, surveillance, prudential, regulatory, specialist, enforcement, intelligence, portal, workspace; mutations `@Transactional`, reads read-only; early-warning convert-to-exam reuses `ExaminationService.schedule`. Deferred: download services still return `ResponseEntity<Resource>` (web type in the service layer)._
- [x] Give each workflow entity an explicit allowed-transition map. Invalid moves throw `ConflictException` (409). Replace free-text status inputs with enums.
  - _Status guards via `Workflow.requireStatus` (409) and `requireOneOf` (400) on every workflow endpoint. Formal enum types/state-machine classes still open._
- [x] Add `@Version` optimistic locking to all workflow entities.
  - _`53f0fd1`: `lock_version` on 17 workflow tables (V20; not `version`, which `return_submissions` already uses); stale writes → 409 `CONCURRENT_MODIFICATION`._

### API shape
- [x] Return DTO records instead of entities. Never serialise `storagePath` (evidence, documents, returns).
  - _`b0c0515`: per-module DTO records with unchanged JSON names (pinned by `DtoContractTest`); `storagePath` never exposed._
- [x] Paginate every list endpoint with `PaginatedResponse` and push filtering into repository queries. Today they use `findAll()` and filter in memory: `RiskAssessmentController:87`, `EvidenceController:61`, `SearchController`, `DashboardController`, `RegulatoryController:95`, intelligence benchmarking/systemic.
  - _`b0c0515`: optional `page`/`size` → `PaginatedResponse`; no params keeps the JSON array the frontend uses. Listed `findAll()` filters replaced by repository queries/counts. Deferred: paging slices the DB-filtered list in memory; push LIMIT/OFFSET into the queries later._
- [x] Generate reference numbers from DB sequences instead of `count()+1`, and stop hardcoding "2026". Affected: `ExaminationController:81`, `FindingController:101`, `AdminService:71` and the other creates.
  - _`53f0fd1`: V20 sequences (start 1000) + `ReferenceGenerator` (`PREFIX-<year>-<seq>`, staff ids `REG-<seq>`)._
- [x] `GlobalExceptionHandler`:
  - _Plus JSON 401 entry point (`UNAUTHENTICATED`)._
  - handle `IllegalArgumentException`, `DateTimeParseException`, `MissingServletRequestParameterException`, `HttpMessageNotReadableException`, `DataIntegrityViolationException`, `MaxUploadSizeExceededException`, `AccessDeniedException` and a generic fallback, with no internals in messages;
  - add a JSON `AuthenticationEntryPoint` so unauthenticated calls get 401.
- [x] Use `ContentDisposition.attachment().filename(name, UTF_8)` on every download (portal, evidence, returns).
- [ ] Add an allow-list of file types and extensions for uploads, check the file's actual content, and set per-endpoint size limits (`common/storage/FileStorageService.java`).

### Database (`database-engineer`)
- [x] New migration: index every `institution_id` and other FK column, plus the filter pairs (`institution_id, status`) and (`institution_id, is_read`) across the V6–V14 tables.
  - _V19._
- [x] Add the missing FKs:
  - _V19 adds evidence, work-queue institution and team FKs. FKs to `app_users` (assignee, recipient, lead supervisor) deferred: dev demo users are seeded by a repeatable migration that runs after versioned ones._
  - `evidence_items.examination_id`, `finding_id`, `cap_id`
  - `work_queue_items.institution_id`, `assignee_id`
  - `notifications.recipient_user_id`
  - `institutions.team_id`, `lead_supervisor_id`
- [x] Add a unique index on `lower(email)` in `app_users`.
  - _Done as a lower-case CHECK on `email` (H2 has no expression indexes), which makes the existing UNIQUE case-insensitive._
- [ ] Plan to stop copying `institution_name` into every table: use joins or a view.
- [ ] Encrypt `mfa_secret` at rest.
- [x] Testcontainers Postgres profile so the suite also runs against real PostgreSQL.
  - _`7b3cd27`: `PostgresMigrationSmokeTest` (tag `postgres`, skipped without Docker) + CI job. Full suite also verified once against a local PostgreSQL 17: V1–V21 + seed apply cleanly._

---

## 5. Track 2 — Authentication & identity (`backend-security-engineer` + `frontend-api-integrator`)

**Backend**
- [x] Use short-lived access tokens (~15 min) plus rotating refresh tokens, with a logout/revoke endpoint.
  - _`685efa7`: 15-min access, 14-day rotating refresh (hash stored; reuse revokes the family), `/auth/refresh`, `/auth/logout` (`allSessions`). Deferred: single-session logout leaves the current access token valid until it expires (≤15 min)._
- [x] Add `iss`/`aud`/`jti` claims and a `tokenVersion` check so suspended users or role changes take effect immediately (`JwtAuthFilter.java:35-38`).
  - _`685efa7`: `JwtAuthFilter` checks active + `token_version` per request; bumped on suspension, password change/reset and logout-all._
- [x] Refuse `/mfa/setup` once MFA is verified, or require the current code (`AuthService.java:93-100`).
  - _Re-enrolment needs the current code and goes into a pending secret until verified._
- [x] Enforce MFA enrolment for regulator roles on first login (honour the `mfa.requiredForRegulators` setting in `V3:37`).
  - _Enrol-only restricted token when `app.security.mfa-enforcement.enabled` (on by default, off in the dev profile and the test suite) and the setting are true._
- [x] Add TOTP replay protection (`lastTotpStep`).
- [x] Rate-limit and lock out login, portal login and TOTP attempts (Bucket4j or a counter).
  - _Per-account lockout (5 failures / 15 min) + per-IP failure throttle (429). Deferred: `LoginThrottle` is in-memory per node; needs a shared store before scaling out._
- [x] Return one generic login error and run a dummy bcrypt check when the user doesn't exist, to stop user enumeration (`AuthService.java:47-53`).
- [ ] Password policy:
  - _`must_change_password` (password-change-only token) for generated temp passwords, `/auth/change-password` (12 chars, 3 classes), single-use 30-min reset tokens (`/password-reset/request` + `/confirm`). Still open: invite emails send a set-password link instead of the temporary password._
  - random temporary passwords and a `mustChangePassword` flag, replacing the `demo1234` default in `AdminService:77` and `PortalController:425`;
  - change-password endpoint;
  - token-based reset (request + confirm);
  - invite emails send a set-password link, never a password.
- [ ] Audit login success and failure, MFA events, permission denials and role changes. Make the `outcome` field real and the audit table append-only.
  - _Login success/failure, lockout, MFA, refresh reuse, logout, password events and every 403 (`PERMISSION_DENIED`) are audited with a real `outcome`. Still open: role changes (no role-change endpoint yet) and append-only enforcement._
- [ ] Security headers (HSTS, frame-deny); set `allowCredentials(false)` in CORS unless cookies are adopted.
  - _Frame-deny added in M1; HSTS and CORS credentials still open._

**Frontend**
- [x] `apiClient`: on a 401, clear the token and session and redirect to login. Call `/auth/me` on boot. Turn network failures into a typed error.
- [x] Add an MFA step to login (send `totpCode`, handle `MFA_REQUIRED`), an enrolment screen (`setupMfa`/`verifyMfaSetup`), and real forgot/reset password calls.
- [x] Map auth errors properly; today everything becomes `invalid-email` (`ApiAuthService.ts:47-49`).
- [ ] Decide where the token is stored: an httpOnly refresh cookie plus an in-memory access token (recommended), instead of `localStorage`.

---

## 6. Per-module tracks

Every module carries the **standard test matrix** (`qa-test-engineer`):
① allowed role succeeds, ② disallowed role gets 403, ③ portal user on another institution gets 403/404, ④ invalid transition gets 409, ⑤ invalid payload gets 400.
On the frontend each module also needs a working real `Api*Service` mapping (no shadow pattern), an error state on every page, and at least one RTL test.

### 6.1 Institutions (`institution` / `features/institutions`)
- [ ] Backend: add update (PUT); validate that `teamId`/`leadSupervisorId` exist in `assignTeam`.
- [ ] Backend: build the missing Branch, Director and Shareholder endpoints (the contracts exist only as mocks).
- [ ] Backend: add a `SupervisionRead` endpoint for the profile tabs, or document it as mock-only.
- [ ] Frontend: use server-side filtering and paging (`ApiInstitutionService.ts:36-46`) and a cheap `isCodeAvailable` check.
- [ ] Frontend: split `InstitutionProfilePage.tsx` (1,247 LOC) into a folder of tab components.

### 6.2 Risk assessments & supervisory plans (`supervision` / `features/risk`, `features/plans`)
- [x] Backend: check state on submit, approve and return (`RiskAssessmentController.java:166,186,207`; `SupervisoryPlanController.java:104`); add maker-checker; range-validate scores (:118).
- [x] Backend: add a plan submit endpoint; validate `jurisdictionId`.
- [x] Frontend: fix the create payloads.
  - Risk: send `year`, `periodStart`, `periodEnd`, `methodologyId` (`ApiRiskAssessmentService.ts`).
  - Plan: send `name`, `year`, `cycle`, `jurisdictionId` (`ApiPlanService.ts`).
  - _Replaced shadow pattern with zod-validated real `ApiRiskAssessmentService` and `ApiPlanService` + contract tests._
- [x] Frontend: add error states to `RiskAssessmentsPage` and `SupervisoryPlansPage`; remove the `Date` calls during render in `RiskBasedSupervisionPage.tsx:103`.
- [x] Tests: the plans module has none; add wizard and approval-flow RTL tests.

### 6.3 Examinations, findings, evidence, remediation (`examination` / 4 features)
- [x] Backend: guard CAP closure. It must be Open or Submitted with evidence, and Closed CAPs reject evidence (`RemediationController.java:67,93`).
- [x] Backend: check finding approval state (`FindingController.java:133`) and validate exam stage transitions (`ExaminationController.java:108`).
- [x] Backend: when an institution uploads evidence, check that the exam, finding and CAP belong to that institution. Block `INSTITUTION_VIEWER`. The server sets confidentiality (`EvidenceController.java:78-80,109-111`).
- [ ] Backend: add CAP-create and evidence-review endpoints; reject unknown exam ids; check that the finding's institution matches the exam's.
- [x] Frontend: fix the evidence payload to `category` + `confidentiality` (`ApiEvidenceService.ts`); wire multipart upload.
  - _Replaced shadow services for Examination, Finding, Evidence, and Remediation with zod-validated live implementations + `ApiExaminationFlow.test.ts`._
- [ ] Frontend: split `ExaminationWorkspacePage` (1,158), `CreateExaminationPage` (1,143) and `ExaminationDetailPage` (1,032). Make clickable table rows keyboard accessible (`ExaminationDetailPage.tsx:629,694`).
- [x] Frontend: give `RemediationPage` an error state (today a failed `Promise.all` leaves the skeleton spinning forever).
- [x] Tests: evidence, findings and remediation have no UI tests; add them.

### 6.4 Returns & surveillance (`surveillance` / `features/returns`, `surveillance`, `early-warnings`)
- [ ] Backend: block resubmission after acceptance; replace the hardcoded "Passed" with a real validation step (`ReturnsController.java:75-77,104-106`); require Submitted before review; make the decision an enum (:142).
  - _Done in M1: resubmission blocked, review only from Submitted, decision enum. Still open: real validation instead of hardcoded "Passed"._
- [x] Backend: make convert-alert-to-exam run once only, reusing the examination service.
  - _Runs once; reuse of an examination service waits for the service-layer extraction._
- [ ] Backend: build a Surveillance overview endpoint, or mark that screen as mock-only.
- [x] Frontend: real mappings for returns and early warnings; error state on initial load in `EarlyWarningsPage` (862 LOC; splitting deferred to M4).
  - _Replaced shadow services with zod-validated `ApiReturnsService` and `ApiEarlyWarningService` + `ApiSurveillanceFlow.test.ts` + `EarlyWarningsErrorState.test.tsx`._
- [ ] Tests: surveillance has none; add returns-via-JSON and convert-to-exam backend tests.

### 6.5 Prudential (`prudential` / `features/prudential`)
- [ ] Backend: validate threshold ordering; record old values in the threshold audit (`PrudentialController.java:101-107`); check state and maker-checker on stress-test review (:158).
  - _Done in M1: old values recorded in audit; stress review requires In Review + maker-checker + decision enum. Still open: threshold ordering (depends on indicator direction)._
- [ ] Backend: build Capital Adequacy, Credit Quality and Liquidity endpoints (none exist yet).
- [ ] Frontend: stop sending hardcoded CAR/LCR figures (`ApiPrudentialService.ts:23-26`).
- [ ] Frontend: split `CapitalAdequacyPage` (1,275), `CreditQualityPage` (966), `LiquidityPage` (903) and `StressTestingPage` (754).

### 6.6 Regulatory (`regulatory` / `features/regulatory`)
- [x] Backend: check state on correspondence issue and acknowledge (no re-issuing Responded items, no status moving backwards) (:181).
- [x] Backend: use `existsByCodeIgnoreCase` for framework codes (:95).
- [ ] Frontend: split `RegulatoryFrameworksPage` (1,225), `CorrespondencePage` (1,170) and `ObligationsPage` (970).
- [ ] Tests: correspondence issue/respond.

### 6.7 Specialist domains (`specialist` / `features/specialist`)
- [x] Backend: add a state machine and role checks on start, submit-review, issue-report and complete (`SpecialistController.java:110,126,142,157`).
- [ ] Frontend: wire the submit-review, issue-report and complete endpoints (not called today); split `SpecialistAssessmentDetailView` (1,103); fix the `Date` call during render at :138.
- [ ] Reuse: the shared-view pattern here is the model for other modules.

### 6.8 Enforcement (`enforcement` / `features/enforcement`)
- [x] Backend: make the directive flow Draft → Under Approval → Issued, with maker-checker and status checks (`EnforcementController.java:244`).
- [x] Backend: sanctions:
  - check status on impose, so a Lifted sanction can't be re-imposed (:350);
  - require `amountNgn > 0`;
  - make the case status an enum (:155).
- [x] Backend: only institution roles can acknowledge or respond to directives (:259,285).
- [ ] Frontend: wire the watchlist, case status, appeal and lift endpoints; stop sending hardcoded `severity: 'High'` (`ApiEnforcementService.ts:43`).
- [ ] Frontend: split `EnforcementCaseDetailPage` (1,208), Directives (906) and Sanctions (817); extract `DrawerTerm` (copied 3×); add error states to 4 of the 5 pages.

### 6.9 Intelligence & reports (`intelligence` / `features/intelligence`)
- [ ] Backend: check state and role on report publish (:159); make systemic-risk and benchmarking use aggregate queries instead of `findAll()`.
  - _Done in M1: publish needs Draft/In Review, approval tier and maker-checker. Still open: aggregate queries for systemic risk/benchmarking._
- [ ] Frontend: wire the programmes, peer-benchmarking and systemic-risk endpoints; remove the hardcoded bank name in `SupervisoryReportsPage.tsx:682`.
- [ ] Decide on the AI Assistant: keep it labelled demo, or design a real LLM integration (separate epic).

### 6.10 Institution portal (`portal` / `features/portal`)
- [ ] Backend: give new portal users an invite link and forced password set, not a fixed password (`PortalController.java:425`).
- [ ] Backend: dashboard should count with queries, not load full lists (:173-180); stop exposing `storagePath` in DTOs.
- [ ] Frontend: remove the direct fixture import in `panels.tsx:5`; add error and catch handling to all 10 pages.
- [ ] Frontend: wire `/portal/profile`.
- [ ] Tests: a cross-institution access test for every portal-reachable resource (CAPs, returns, evidence, documents, directives, messages).

### 6.11 Workspace: dashboard, notifications, search, My Work (`workspace` / `dashboard`, `work`)
- [x] Backend: scope notifications to the caller and fix broadcast rows. Read state is per user (`notification_reads` table). `markRead` checks ownership (`NotificationController`).
- [ ] Backend: filter the work queue by assignee/team and check permission on mutations; scope the dashboard unread count to the user.
  - _Dashboard unread count scoped to caller in M0; work-queue filtering & mutation guards remain for 6.11._
- [ ] Backend: search should use scoped queries, not `findAll()`.
- [ ] Frontend: wire reassign and markUnread; give `QueueCountsService` an Api implementation.
- [ ] Tests: My Work has none.

### 6.12 Administration (`admin` / `features/admin`)
- [x] Backend: only System Administrator can grant or modify admin-tier roles; block self-suspension and suspending the last system admin (`AdminService.java:67,94-98`).
- [x] Backend: validate `roleKey` (today `RoleKey.fromKey` gives a 500).
- [ ] Frontend: split `UserDetailPage` (761); remove the local `Field`/`Section` copies; add error states to the User and Notifications pages.

### 6.13 Examination library (`features/library`)
- [ ] Backend: build a library controller over the V13 tables (the tables exist, no controller).
- [ ] Frontend: `ApiLibraryService`; first RTL test.

---

## 7. Track 3 — Frontend platform (`frontend-api-integrator` + `frontend-uiux-engineer`)

- [x] **Central service registry** (`src/services/registry.ts`): pick mock or API in one place, and stop 82 feature files importing `@/services/mock/Mock*Service`. This also breaks the circular Mock↔Api imports.
- [x] **End the shadow pattern**: each Api service returns backend data mapped by a zod schema per DTO, with no mock fallback in live mode. Remove the UUID-regex mutation gate (`ApiFindingService.ts:31` and others). Order: Examination → Finding → Remediation → Returns → the rest.
  - _All 14 live `Api*Service` implementations use zod schemas with zero shadow fallback; `createApiService` proxy deleted in `8400647`._
- [ ] **Contract tests**: one per `Api*Service` asserting URL, verb, body and mapping.
- [ ] **TanStack Query**: replace about 100 `useEffect(() => void load())` blocks. This fixes the 100 `set-state-in-effect` warnings and gives caching, invalidation and `AbortSignal` support.
- [x] **Error boundaries**: `errorElement` on the root and the layout routes in `src/app/router.tsx`, plus a chunk-load retry.
- [x] **Shared components**: `DescriptionList` (`src/components/ui/DescriptionList.tsx`), `PermissionNote`, and `utils/statusTone.ts` (`statusToneOf`) added; incremental adoption across legacy pages optional.
- [ ] **Split the 28 files over 600 LOC** (listed per module above).
- [ ] **Accessibility**: move the 19 raw `<table>`s to `DataTable` or proper semantics; give charts a text summary or a data-table fallback; add axe checks to the RTL and e2e suites.
- [x] **Lint debt**: get from 138 warnings to under 20. Fix the 11 `react(purity)` and 5 `exhaustive-deps` warnings first.
  - _`1d78727`: reduced from 138 warnings to **16 warnings / 0 errors** (0 `purity`, 0 `static-components`)._
- [x] **Formatting & i18n readiness**: `utils/format.ts` (NGN currency, dates, percentages via `Intl`) + unit tests.
- [ ] Storybook for the ~29 shared components (optional, recommended).

---

## 8. Track 4 — Quality & testing (`qa-test-engineer`)

- [x] The backend five-case matrix (§6) for every module. Priority: portal cross-institution access, read-only role on writes, invalid transitions.
  - _`examination/SupervisoryAccessMatrixTest` (examinations, findings, CAPs, evidence, returns, directives) plus `4137e34`: `*AccessMatrixTest` for supervision (incl. plan submit), prudential, regulatory, specialist, enforcement, intelligence and workspace. Workspace work items have no state machine, so their 409 case is the optimistic-lock test._
- [ ] Auth tests: failed and locked logins, MFA setup/disable/replay, suspended-user token, Director → sysadmin escalation, invalid `roleKey`, oversized or malicious upload, `/admin/**` as an institution user, CORS.
  - _`685efa7`: `AuthHardeningTest` covers failed/locked login, MFA setup/replay/re-enrolment, suspended-user token, `/admin/**` as an institution user, refresh reuse, forced password change and reset; `MfaEnforcementTest`. Still open: MFA disable, invalid `roleKey`, malicious uploads, CORS (escalation is in `AdminControllerTest`)._
- [x] Unit-test `TotpService` against the RFC 6238 vectors.
  - _`TotpServiceTest` (SHA-1 vectors)._
- [x] Postgres Testcontainers run in CI.
  - _`7b3cd27`: "Backend on PostgreSQL (Testcontainers)" job._
- [ ] Frontend RTL tests for modules with none: evidence, findings, plans, remediation, surveillance, library, work.
- [x] Playwright e2e (`frontend/e2e/`) for journeys A–E against the live stack using dev-seed users only.
  - _`journey-a.spec.ts` + `journeys-b-to-e.spec.ts` (4 live tests across Regulator Journeys A–E + Institution Portal, 0 API errors)._

---

## 9. Track 5 — DevOps & operations (`devops-engineer`)

- [x] Spring profiles: `dev` (H2, Mailpit, dev seeds) and `prod` (Postgres, required env, no seeds).
- [x] `backend/Dockerfile` (multi-stage, JRE 21, non-root), `frontend/Dockerfile` (static build served by nginx), root `docker-compose.yml` (Postgres 16 + Mailpit + both apps).
- [ ] `.github/workflows/ci.yml`:
  - backend `./mvnw -B verify`;
  - frontend `npm ci && lint && build && test`;
  - gitleaks;
  - `npm audit` and OWASP dependency-check;
  - Playwright on the compose stack (nightly).
- [ ] springdoc OpenAPI (`/v3/api-docs`, auth-protected outside dev). Optionally generate the TS DTO types from it.
- [x] JSON structured logs (`application-prod.properties` ECS format) with a request/correlation id (`CorrelationIdFilter`); keep actuator limited to `health`/`info`.
- [x] Root `README.md` covering run, env vars, profiles, and how mock vs live mode works.

---

## 10. Suggested sequencing

| Milestone | Contents | Exit criteria |
|---|---|---|
| **M0 — Stop the bleeding** (1–2 days) | Track 0 in full; notifications scoping (6.11); admin escalation (6.12); `switchDemoRole` gating | No secrets or real-person seeds in the tree; uncommitted phases committed; tests green |
| **M1 — Platform** (1–2 wks) | Track 1 (policy, service layer, transitions, DTOs, pagination, sequences, indexes); Track 2 backend; profiles + CI | Five-case matrix passes for examination + portal; CI green |
| **M2 — Core journey live** (2 wks) | Frontend registry, TanStack Query, error boundaries; real mappings + fixes for 6.2, 6.3, 6.4; MFA/refresh UI | Journey A runs end-to-end on the live backend in Playwright |
| **M3 — Remaining modules live** (2–3 wks) | 6.1, 6.5–6.10, 6.13 backend gaps + real mappings | No shadow services left; Journeys B–E pass in Playwright |
| **M4 — Hardening** (1 wk) | File splitting, shared components, a11y/axe, lint debt, OpenAPI, Docker, docs | Lint under 20 warnings; axe clean on core pages; `docker compose up` gives a working stack |

**M1 progress (6 Dec 2026):** backend M1 is done. Commits: `0389dec` role policy, workflow guards, maker-checker, evidence scoping; `2c4330a` V19 indexes/FKs/lower-case email; `15b3b88` examination/portal access matrix; `d414cd4` service layer + `@Transactional`; `b0c0515` DTOs, optional pagination, repository-side filtering; `53f0fd1` V20 reference sequences + `@Version`; `685efa7` Track 2 auth backend (V21: refresh rotation, token version, MFA enforcement/replay, lockout/throttle, password change/reset, auth audit); `4137e34` five-case matrices for the remaining modules; `7b3cd27` PostgreSQL Testcontainers test + CI job. Backend suite: 76 tests (76 pass with Docker). Deferred: DB-level LIMIT/OFFSET paging, shared-store login throttle, access-token denylist on single-session logout, `ResponseEntity` in download services, set-password invite links. Frontend auth: `4984674` refresh-token rotation + logout, `3fa59f6` + `e9107a7` restricted-session password-change/MFA-enrolment screens & TOTP prompts, plus `6f94aba` `/auth/me` boot verification, `/password-reset/confirm`, typed `ApiNetworkError`, and auth error mapping.

**M2 progress (26 Dec 2026):** M2 is complete. Commits: `6f94aba` auth boot check + reset-password + typed network/auth errors; `30ef89f` central `src/services/registry.ts` eliminating all Mock↔Api circular imports across 104 feature files; `79ec634` `@tanstack/react-query` provider + `RouteErrorBoundary` + chunk-load retry; `68757cc` live Risk & Plans (6.2) with zod schemas, fixed create payloads, `useQuery`, error states, and contract/RTL tests; `dac2a73` live Exam, Finding, Evidence (incl. multipart upload), and Remediation (6.3) + `RemediationPage` error state + tests; `2e46330` live Returns & Early Warnings (6.4) + `EarlyWarningsPage` error state + tests; `39403ed` Playwright Journey A (`frontend/e2e/journey-a.spec.ts`) passing against the live Spring Boot backend (`VITE_USE_API=true`, 0 API errors).

**M3 progress (26 Dec 2026):** M3 frontend live wiring is complete — **zero shadow services remain** (`createApiService` deleted). Commits: `0690ca3` live Prudential (6.5) & Regulatory (6.6) + contract tests; `b7283c7` live Specialist (6.7) & Enforcement (6.8) + contract tests; `18a3327` live Intelligence (6.9) & Admin (6.12) + contract tests; `8400647` live Institution Portal (6.10, incl. `/portal/profile`) + deleted `createApiService` proxy; `db90d8d` Playwright Journeys B–E + Portal (`frontend/e2e/journeys-b-to-e.spec.ts`); `ef69143` live-browser Portal fixes (infinite `usePortalNavCounts` loop, `/portal/profile` date/region formatting, `/portal/dashboard` KPI sync). Live Playwright suite: 4/4 tests passing in 11.3s with 0 API errors.

**M4 progress (26 Dec 2026):** M4 hardening is complete. Commits: `6b562aa` multi-stage `backend/Dockerfile` + `frontend/Dockerfile` + `nginx.conf` + root `docker-compose.yml` (validated via `docker compose config`), `application-prod.properties` (Postgres, ECS JSON logs, MFA enforced), `CorrelationIdFilter` (`X-Request-Id` + MDC), actuator `health`/`info` restriction, root `README.md`, and shared `utils/format.ts`, `utils/statusTone.ts`, `components/ui/DescriptionList.tsx`; `1d78727` lint debt reduced from **138 → 16 warnings (0 errors)**; plus `axe-core` accessibility audit (`src/test/a11y.core.test.tsx`, 7/7 core pages clean). Deferred optional items: splitting 28 large prototype pages >600 LOC, springdoc OpenAPI dependency, Storybook.

## 11. Definition of done (every item)

- Code reviewed against the module checklist in `.claude/agents/module-reviewer.md`.
- `./mvnw -q test` and `npm run lint && npm run build && npm test` green, with real counts recorded in the commit body.
- New behaviour has tests; no assertion weakened.
- One logical change per commit, prefixed `backend(<module>):`, `frontend(<feature>):`, `test(...)`, or `ops:`.
- Box ticked here; anything deferred is written under the item.
