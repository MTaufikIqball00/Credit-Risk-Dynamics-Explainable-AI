# Empirical QA & Autonomous Audit Report and Operations Manual
**Project:** AI Dynamic Credit Risk Research & Monitoring Platform (`v2.0.0`)  
**Audit System:** Autonomous QA Engine (`backend/src/qa/*`, `ml_service/tests/qa_oracles.py`, `frontend/e2e/run_playwright_audit.mjs`, `frontend/src/pages/QaAuditDashboardPage.tsx`)  
**Baseline Run ID:** `5bc9735a-5123-40d6-bef8-c6783931cb57` (`23/47` PASS — `REQUIRES CORRECTION`)  
**Prior Milestone Run ID (v1.1):** `cb9c4547-51bf-4746-921b-9f5f1ffda829` (`47/47` PASS — `0` Regressions)  
**Latest Verified v2.0.0 Run ID:** `8079ef9c-2b68-4033-8320-ef2b4475bbcd` (`48/48` PASS — `complete_system_audit` + `SEC-003` + `frontend_functional` Headless Chromium E2E)  
**Audit Conclusion:** **`HEALTHY` (`48/48` PASS, `100.0%` Pass Rate, `0` Failed, `0` Not Implemented, `0` Regressions)**

---

## 1. Executive Summary — Before vs After Empirical Comparison

All **24** baseline defects, **8** v2.0.0 architectural/modeling/UX findings (`#1`–`#4`), and all advanced Quantitative Credit Risk & Governance features (Nginx `/api/` Docker proxy, Temporal Out-of-Time split, Champion model registry persistence, Append-Only temporal monitoring, IFRS-9 Portfolio Macro Stress & ECL, Split Conformal 90% CI, Live Minimum Actionable Recourse, Honest Dual Scikit-Learn NLP benchmark, Fairness fallback transparency, URL deep-link routing, QA SSE stream, Controlled RBAC, and LaTeX/CSV exports) have been implemented and empirically verified.

| Audit Metric | Baseline (`5bc9735a...`) | v2.0.0 Release (`8079ef9c...`) | Delta |
|---|---:|---:|---:|
| **Overall Health Verdict** | `CRITICAL_FAILURES` | **`HEALTHY`** | Resolved |
| **Total Executed Assertions** | `47` | **`48`** | `+1` (`SEC-003`) |
| **Passed (`PASS`)** | `23` (`48.9%`) | **`48` (`100.0%`)** | **`+25` (`+51.1%` total)** |
| **Failed (`FAIL`)** | `23` | **`0`** | **`-23`** |
| **Not Implemented (`NOT_IMPLEMENTED`)** | `1` (`FEAT-003`) | **`0`** | **`-1`** |
| **Blocked (`BLOCKED`)** | `0` | **`0`** | `0` |
| **Regressions vs Baseline / Prior Milestone** | — | **`0`** | **Zero Regression Verified** |
| **Rust `cargo test` Integration Suite** | `4/4` PASS | **`8/8` PASS** | `+4` (`OOT/Champion`, `ECL/Conformal`, `RBAC/SSE`, `Docker/Nginx`) |
| **Rust `cargo clippy --all-targets -- -D warnings`** | — | **`0` warnings / `0` errors** | Clean |
| **Python `pytest` + Mathematical Oracles** | `3/12` Oracles PASS | **`8/8` Unit + `12/12` Oracles PASS (`0` warnings)** | `+3` Unit, `+9` Oracles, Zero Warnings |
| **Frontend `tsc` + `vite build`** | `1516` modules | **`1520` modules (`0` errors)** | Clean |
| **Playwright Full-Stack E2E (`:3240` + `:8240` + `:8241`)** | `9/9` PASS | **`9/9` PASS (`0` console/page/request/NaN errors)** | Verified across 14 modules |
| **Playwright Vercel Showcase E2E (No Backend)** | Broken contracts / 404 spam | **`9/9` PASS (`0` console/page/request/NaN errors)** | 100% Standalone Parity |

---

## 2. Verified Remediation Summary (All 24 Baseline Findings Resolved)

### Priority 1 — Portfolio & Vercel Showcase Mode Parity
- **[`frontend/src/api/mockData.ts`](frontend/src/api/mockData.ts) & [`frontend/src/api/client.ts`](frontend/src/api/client.ts):**
  - Synchronized every single mock response contract with the actual React page expectations across all 14 views (`OverviewPage`, `SyntheticLabPage`, `CustomerExplorerPage`, `FeatureEngineeringPage`, `NlpIntelligencePage`, `CreditAssessmentPage`, `XaiWorkspacePage`, `DynamicMonitoringPage`, `ModelLabPage`, `ModelComparisonPage`, `FairnessValidationPage`, `ExperimentHistoryPage`, `QaAuditDashboardPage`, `SettingsPage`).
  - Standardized all 8 official synthetic customer profile names (`Stable Income`, `Variable Income`, `Irregular Income`, `High Expense Burden`, `Consistent Payment`, `Irregular Payment`, `Thin-file Customer`, `No Credit History`), added `utility_payments` on Customer 360 detail, and made `profile`, `cohort`, and `search` filters work completely in-memory.
  - Added stateful in-memory persistence during Showcase sessions (new synthetic datasets, customer evaluations, underwriter overrides, dynamic shock simulations mutating PD & timeline, QA schedule toggles, and remediation approvals).
  - Implemented smart showcase mode detection (`VITE_SHOWCASE_MODE` or single `/api/health` JSON probe auto-lock) eliminating 404/HTML rewrite polling spam on Vercel static hosting.
  - Enabled client-side `Blob` downloads for QA `JSON`, `CSV`, and `Markdown` exports in Showcase mode.
- **[`frontend/src/components/Header.tsx`](frontend/src/components/Header.tsx):** Dynamically displays `Live Backend :8240` + `Python ML :8241` when connected vs `Portfolio Showcase (Simulated)` when running statically.
- **[`frontend/src/components/ErrorBoundary.tsx`](frontend/src/components/ErrorBoundary.tsx) & [`frontend/src/App.tsx`](frontend/src/App.tsx):** Added global React `ErrorBoundary` recovery wrapper.

### Priority 2 — Backend, ML, XAI, Database & Security Remediations
| Finding(s) | File(s) Modified | Root Fix Implemented | Verified By |
|---|---|---|---|
| `FND-SYNTH-005` | `backend/src/generator/engine.rs` | Dataset-scoped `cohort_tag` (`&dataset_id[..6].to_uppercase()`) namespaces `customer_code` (`CUST-<TAG>-00001`) and `account_number` (`SYNTH-<TAG>-0001`) without consuming ChaCha8 PRNG state. | `SYNTH-001`, `SYNTH-005` (`PASS`) |
| `FND-MON-001`, `FND-MON-002` | `backend/src/api/monitoring.rs`, `ml_service/app/models/trainer.py` | `INCOME_DROP` and `EXPENSE_SURGE` now scale `bank_transactions` CREDIT/DEBIT rows and running balances; `MISSED_UTILITY` injects proportional multi-utility delinquent cycles; aligned synthetic training probability calibration with chronic utility delinquency; 4-decimal `pd_delta` precision. | `MON-001`, `MON-002`, `MON-003` (`PASS`) |
| `FND-FEAT-002` | `backend/src/features/calculator.rs` | Empty `utilities` slice now returns `0.5` matching documented `missing_policy: "neutral_0.5"`. | `FEAT-001`, `FEAT-002` (`PASS`) |
| `FND-SHAP-003`, `FND-PY-SHAP-002`, `FND-UI-001` | `ml_service/app/xai/explainer.py`, `backend/src/ml_client/client.rs`, `frontend/src/components/ShapWaterfall.tsx` | Native C++ XGBoost TreeSHAP via `booster.predict(xgb.DMatrix(X), pred_contribs=True)`; exact probability-space additive projection (`base_prob + sum(phi_i) == PD` preserving margin signs); dynamic `mean(|SHAP|)` global importance per model; safe `[0, 100]%` clamping in `ShapWaterfall.tsx`. | `PY-SHAP-001`, `PY-SHAP-002`, `PY-SHAP-003`, `UI-001` (`PASS`) |
| `FND-API-003`, `FND-PY-ML-002`, `FND-PY-ML-003` | `ml_service/app/models/trainer.py`, `ml_service/app/main.py`, `backend/src/ml_client/client.rs`, `backend/src/api/models.rs` | Stratified 75/25 holdout evaluation (`train_eval_overlap = 0.0`); real `Baseline_LogReg` (`StandardScaler` + `LogisticRegression`) training & `/api/models/compare`; Rust `POST /api/models/train` delegates to Python, writes `.joblib` artifacts, and records `model_experiments`. | `API-003`, `PY-ML-001`, `PY-ML-002`, `PY-ML-003` (`PASS`) |
| `FND-PY-NLP-001..003` | `ml_service/app/nlp/classifier.py`, `backend/src/ml_client/client.rs`, `backend/src/api/nlp.rs` | `FeatureUnion` (`word (1,2)` + `char_wb (3,5)`) TF-IDF + L2 LogisticRegression on expanded strictly-disjoint bilingual corpus (`0` overlap, `>= 94.5%` held-out accuracy); unified `< 0.65` low-confidence threshold across Python & Rust; `evaluate()` uses stratified holdout split (`0%` overlap); persists `transaction_classifications`. | `PY-NLP-001`, `PY-NLP-002`, `PY-NLP-003`, `DB-001` (`PASS`) |
| `FND-PY-PSI-002` | `ml_service/app/monitoring/drift.py`, `backend/src/api/monitoring.rs` | Filters `np.isfinite` values before `np.percentile` so `NaN` values never blind drift detection; persists `drift_reports` in SQLite. | `PY-PSI-001`, `PY-PSI-002`, `DB-001` (`PASS`) |
| `FND-PY-FAIR-001` | `ml_service/app/fairness/audit.py`, `backend/src/api/fairness.rs` | Added per-cohort `brier_calibration_score` and `parity_audit` summary across Python & Rust. | `PY-FAIR-001` (`PASS`) |
| `FND-API-001`, `FND-SEC-001` | `backend/src/api/customers.rs` | Replaced `format!` SQL string interpolation with parameterized `sqlx::QueryBuilder` bindings on both `SELECT` and filtered `COUNT(*)`. | `API-001`, `SEC-001` (`PASS`) |
| `FND-RISK-002` | `backend/src/api/assessments.rs` | Rejects empty/whitespace justifications with HTTP `400 Bad Request`; maps `REQUEST_DATA` -> `DATA_REQUESTED`, `ESCALATE` -> `ESCALATED`, `OVERRIDE` -> `OVERRIDDEN`. | `RISK-001`, `RISK-002` (`PASS`) |
| `FND-DB-001`, `FND-DB-002`, `FND-AUD-001`, `FND-AUD-002`, `FND-SEC-002` | `backend/migrations/20261104_init.sql`, `backend/src/db/mod.rs`, `backend/src/config.rs`, `backend/src/api/mod.rs`, `ml_service/app/main.py`, `.env`, `.env.example` | Enforced SQLite WAL + `foreign_keys(true)`; added `BEFORE UPDATE` & `BEFORE DELETE` immutability triggers on `audit_logs`; logged `REASSESSMENT_TRIGGERED` in `monitoring.rs`; populated `transaction_classifications`, `model_experiments`, `drift_reports`; normalized `DATABASE_URL=sqlite://data/credit_risk.db?mode=rwc`; restricted CORS origins via `CORS_ALLOWED_ORIGINS`. | `DB-001`, `DB-002`, `AUD-001`, `AUD-002`, `SEC-002` (`PASS`) |

### Priority 3 & 4 — Advanced Features, Interactive Visuals & DevOps
- **Dedicated Feature Engineering Module (`FEAT-003` -> `PASS`):** Created [`frontend/src/pages/FeatureEngineeringPage.tsx`](frontend/src/pages/FeatureEngineeringPage.tsx) and registered it in `Sidebar.tsx` and `App.tsx` with the 12-feature mathematical dictionary, 8-profile distribution cards, and on-demand snapshot recomputation.
- **Counterfactual "What-If" Credit Simulator:** Created [`frontend/src/components/WhatIfSimulator.tsx`](frontend/src/components/WhatIfSimulator.tsx) embedded in `XaiWorkspacePage.tsx`, enabling live interactive perturbation of DTI, Expense Ratio, Utility Regularity, Net Cash Flow, and Income Variability in both Full-Stack and Vercel Showcase modes.
- **Interactive SVG Charts:** Added ROC Discrimination & Probabilistic Calibration Reliability SVG curves in `ModelComparisonPage.tsx` and Longitudinal PD Trajectory SVG chart (with 12% / 35% / 65% risk tier bands) in `DynamicMonitoringPage.tsx`.
- **CI/CD & Containerization:** Added [`.github/workflows/ci.yml`](.github/workflows/ci.yml), [`frontend/nginx.conf`](frontend/nginx.conf) (reverse-proxying `/api/` and SSE `/api/qa/events` to `backend:8240`), [`backend/Dockerfile`](backend/Dockerfile) (with isolated Python QA runtime), [`ml_service/Dockerfile`](ml_service/Dockerfile), [`frontend/Dockerfile`](frontend/Dockerfile), [`docker-compose.yml`](docker-compose.yml), and hardened [`.gitignore`](.gitignore).

### Release v2.0.0 — Quantitative Risk Modeling, Infrastructure & Governance Milestones (`#1`–`#4`)
- **PR #5 (`Closes #1`) — Infrastructure, Nginx Reverse Proxy & Zero-Warning Python Hygiene:** Added `frontend/nginx.conf` so Docker Compose Frontend (`:3240`) proxies `/api/` directly to Rust Backend (`backend:8240`) with SSE `proxy_buffering off`; embedded isolated `/opt/qa-venv` Python runtime inside `backend/Dockerfile`; eliminated all `sklearn` feature-name and `shap` TreeExplainer warnings (`0` warnings across `pytest`).
- **PR #6 (`Closes #2`) — Temporal Out-of-Time (OOT) Training, Champion Promotion & Append-Only Monitoring:** Extracted actual SQLite M1–M4 vs M5–M6 out-of-time feature matrices inside `backend/src/api/models.rs` with adaptive LightGBM leaf sizing (`min_child_samples`); added `POST /api/models/:version_id/activate` + `champion_manifest.json` persistence across restarts; refactored dynamic shock monitoring (`INCOME_DROP`, `EXPENSE_SURGE`, `MISSED_UTILITY`) in `backend/src/api/monitoring.rs` to append M7–M10 observations cleanly without mutating historical transactions.
- **PR #7 (`Closes #3`) — IFRS-9 Portfolio Macro Stress (`ECL`), Split Conformal 90% CI, Actionable Recourse & Honest Dual NLP:** Added `POST /api/monitoring/portfolio-stress` computing Baseline vs Stressed `ECL = SUM(PD_i * LGD * EAD_i)`; replaced uncertainty heuristics with Split Conformal quantile intervals (`pd_interval_low`–`pd_interval_high`); upgraded `WhatIfSimulator.tsx` to query live Champion predictions (`POST /api/models/predict`) with debouncing and added Minimum Actionable Recourse (`POST /api/xai/recourse`); replaced static `Indo-FinBERT` claims with live dual scikit-learn evaluation (`Hybrid Word+Char TF-IDF + LogisticRegression` vs `Subword Char_WB TF-IDF + Calibrated LinearSVC`); added transparent `is_fallback` banners & `POST /api/fairness/evaluate-all`.
- **PR #8 (`Closes #4`) — URL Deep-Link Routing, Live QA SSE, Controlled RBAC & LaTeX/CSV Exports:** Synced all 14 sidebar routes via History `pushState`/`popstate`; added `GET /api/qa/events` Axum SSE stream subscribed only in Live mode; enforced `X-Research-Role` RBAC across Rust endpoints and Showcase fallback (`Model Validator` -> Champion promotion, `Senior Underwriter` -> `OVERRIDE`, `QA Auditor` -> QA remediation); added one-click LaTeX & CSV table exports on `ModelComparisonPage` and `FairnessValidationPage`.

---

## 3. Standalone Verification & Execution Commands

```powershell
# 1. Rust Unit/Integration Tests & Strict Clippy Check
cargo test --manifest-path backend/Cargo.toml
cargo clippy --manifest-path backend/Cargo.toml --all-targets -- -D warnings

# 2. Python Unit Tests & 12 Mathematical Oracles
python -m pytest ml_service/tests/test_ml_service.py ml_service/tests/qa_oracles.py -v
python ml_service/tests/qa_oracles.py --json

# 3. Frontend Production TypeScript + Vite Build
cd frontend && npm run build

# 4. Playwright Headless Chromium E2E (Full-Stack Mode — requires services running)
node frontend/e2e/run_playwright_audit.mjs

# 5. Playwright Headless Chromium E2E (Vercel Showcase Mode — no backend required)
cd frontend && npm run build && node node_modules/vite/bin/vite.js preview --port 3240 --host 127.0.0.1
# In another shell:
node frontend/e2e/run_playwright_audit.mjs --showcase
```

---

## 4. Deployment Guides (Vercel Showcase & Docker Full-Stack)

### A. Vercel Static Portfolio Showcase Deployment (Zero Backend)
1. Connect the repository in Vercel and set **Root Directory** to `frontend`.
2. Build Command: `npm run build` | Output Directory: `dist`.
3. Optional Environment Variable: `VITE_SHOWCASE_MODE=true` (even without it, the app auto-detects static hosting on the first `/api/health` check and locks into Showcase mode with zero 404 polling noise).
4. `frontend/vercel.json` handles SPA rewrites cleanly.

### B. Full-Stack Container Deployment (Docker Compose)
```bash
docker compose up --build -d
```
- **Frontend UI:** `http://localhost:3240`
- **Rust Axum Backend API:** `http://localhost:8240` (`GET /api/health`)
- **Python FastAPI ML & XAI Microservice:** `http://localhost:8241` (`GET /health`)
- **Persistent Volumes:** `./data` (SQLite WAL `credit_risk.db` & `qa_audit.db`) and `./artifacts` (`.joblib` trained models).

### C. Local Windows Launcher
- Start all 3 services: `start.bat`
- Stop all 3 services gracefully: `stop.bat`
