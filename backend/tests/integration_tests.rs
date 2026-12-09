use credit_risk_backend::features::FeatureCalculator;
use credit_risk_backend::generator::SyntheticGenerator;

#[test]
fn test_synthetic_generator_determinism() {
    let generator = SyntheticGenerator::new();
    let bundle1 = generator.generate_dataset("Dataset-1", "small", 20, 12345);
    let bundle2 = generator.generate_dataset("Dataset-2", "small", 20, 12345);

    assert_eq!(bundle1.customers.len(), bundle2.customers.len());
    assert_eq!(bundle1.accounts.len(), bundle2.accounts.len());
    assert_eq!(bundle1.transactions.len(), bundle2.transactions.len());
    assert_eq!(bundle1.utilities.len(), bundle2.utilities.len());

    for i in 0..bundle1.customers.len() {
        assert_eq!(
            bundle1.customers[i].monthly_income,
            bundle2.customers[i].monthly_income
        );
        assert_eq!(
            bundle1.customers[i].simulation_profile,
            bundle2.customers[i].simulation_profile
        );
        assert_eq!(
            bundle1.customers[i].is_defaulted,
            bundle2.customers[i].is_defaulted
        );
    }
}

#[test]
fn test_synthetic_data_integrity_and_referential_consistency() {
    let generator = SyntheticGenerator::new();
    let bundle = generator.generate_dataset("Dataset-Audit", "small", 25, 9999);

    assert_eq!(bundle.dataset.is_synthetic, 1);

    let customer_ids: std::collections::HashSet<String> =
        bundle.customers.iter().map(|c| c.id.clone()).collect();
    let account_ids: std::collections::HashSet<String> =
        bundle.accounts.iter().map(|a| a.id.clone()).collect();

    for customer in &bundle.customers {
        assert_eq!(customer.is_synthetic, 1);
        assert_eq!(customer.dataset_id, bundle.dataset.id);
    }

    for account in &bundle.accounts {
        assert_eq!(account.is_synthetic, 1);
        assert!(
            customer_ids.contains(&account.customer_id),
            "Account references invalid customer_id"
        );
    }

    for tx in &bundle.transactions {
        assert_eq!(tx.is_synthetic, 1);
        assert!(
            customer_ids.contains(&tx.customer_id),
            "Transaction references invalid customer_id"
        );
        assert!(
            account_ids.contains(&tx.account_id),
            "Transaction references invalid account_id"
        );
        assert!(
            tx.amount > 0.0,
            "Transaction amount must be strictly positive"
        );
        assert!(
            tx.running_balance >= 0.0,
            "Running balance cannot be negative"
        );
    }

    for util in &bundle.utilities {
        assert_eq!(util.is_synthetic, 1);
        assert!(
            customer_ids.contains(&util.customer_id),
            "Utility references invalid customer_id"
        );
        assert!(
            util.bill_amount > 0.0,
            "Utility bill amount must be positive"
        );
    }
}

#[test]
fn test_feature_calculator_boundaries_and_leakage_protection() {
    let generator = SyntheticGenerator::new();
    let bundle = generator.generate_dataset("Dataset-Features", "small", 15, 777);
    let calc = FeatureCalculator::new();

    for customer in &bundle.customers {
        let cust_txs: Vec<_> = bundle
            .transactions
            .iter()
            .filter(|t| t.customer_id == customer.id)
            .cloned()
            .collect();
        let cust_utils: Vec<_> = bundle
            .utilities
            .iter()
            .filter(|u| u.customer_id == customer.id)
            .cloned()
            .collect();

        let feat = calc.compute_for_customer(customer, &cust_txs, &cust_utils);

        // Boundary tests
        assert!(feat.data_completeness_score >= 0.0 && feat.data_completeness_score <= 1.0);
        assert!(feat.utility_regularity_score >= 0.0 && feat.utility_regularity_score <= 1.0);
        assert!(feat.expense_to_income_ratio >= 0.0);
        assert!(feat.payment_burden_ratio >= 0.0);
        assert!(feat.avg_monthly_income > 0.0);
        assert!(feat.monthly_expense >= 0.0);
        assert_eq!(feat.is_synthetic, 1);

        // Target leakage check: ensure features_json does not expose label
        assert!(!feat.features_json.contains("is_defaulted"));
        assert!(!feat.features_json.contains("default_reason"));
    }
}

#[tokio::test]
async fn test_autonomous_qa_engine_isolated_execution_and_recovery() {
    use credit_risk_backend::qa::QaEngine;
    use std::fs;

    let _ = fs::create_dir_all("data/qa_temp");
    let test_qa_db = format!(
        "data/qa_temp/test_qa_engine_{}.db",
        uuid::Uuid::new_v4()
    );
    let db_url = format!("sqlite://{}?mode=rwc", test_qa_db);

    let engine = QaEngine::init(&db_url, "http://127.0.0.1:8241".to_string())
        .await
        .expect("Failed to initialize isolated QaEngine");

    // Trigger a targeted smoke_test run
    let run_id = engine
        .enqueue_run("smoke_test", "CARGO_INTEGRATION_TEST")
        .await
        .expect("Should enqueue smoke_test");

    // Duplicate exclusive suite lock check: immediate second enqueue of smoke_test should be rejected
    let dup = engine.enqueue_run("smoke_test", "DUPLICATE_PROBE").await;
    assert!(
        dup.is_err(),
        "Exclusive suite lock must reject duplicate concurrent smoke_test"
    );

    // Wait for smoke_test to complete
    for _ in 0..40 {
        let status: Option<(String, i64)> = sqlx::query_as(
            "SELECT status, passed_tests FROM qa_runs WHERE id = ?",
        )
        .bind(&run_id)
        .fetch_optional(&engine.qa_pool)
        .await
        .unwrap();
        if let Some((st, passed)) = status {
            if st == "COMPLETED" {
                assert_eq!(passed, 1, "SMOKE-001 should pass");
                break;
            }
        }
        tokio::time::sleep(std::time::Duration::from_millis(150)).await;
    }

    engine.qa_pool.close().await;
    let _ = fs::remove_file(&test_qa_db);
    let _ = fs::remove_file(format!("{}-wal", test_qa_db));
    let _ = fs::remove_file(format!("{}-shm", test_qa_db));
}

#[test]
fn test_docker_nginx_proxy_configuration() {
    use std::path::Path;

    let nginx_path = if Path::new("../frontend/nginx.conf").exists() {
        "../frontend/nginx.conf"
    } else {
        "frontend/nginx.conf"
    };
    let frontend_dockerfile_path = if Path::new("../frontend/Dockerfile").exists() {
        "../frontend/Dockerfile"
    } else {
        "frontend/Dockerfile"
    };
    let backend_dockerfile_path = if Path::new("../backend/Dockerfile").exists() {
        "../backend/Dockerfile"
    } else {
        "backend/Dockerfile"
    };

    let nginx_conf = std::fs::read_to_string(nginx_path).expect("frontend/nginx.conf should exist");
    assert!(
        nginx_conf.contains("location /api/"),
        "nginx.conf must proxy /api/ to backend"
    );
    assert!(
        nginx_conf.contains("proxy_pass http://backend:8240"),
        "nginx.conf must target http://backend:8240"
    );
    assert!(
        nginx_conf.contains("proxy_buffering off"),
        "nginx.conf must disable buffering for SSE streaming"
    );
    assert!(
        nginx_conf.contains("try_files $uri $uri/ /index.html"),
        "nginx.conf must support SPA client routing"
    );

    let fe_dockerfile =
        std::fs::read_to_string(frontend_dockerfile_path).expect("frontend/Dockerfile should exist");
    assert!(
        fe_dockerfile.contains("COPY frontend/nginx.conf"),
        "frontend/Dockerfile must install frontend/nginx.conf"
    );

    let be_dockerfile =
        std::fs::read_to_string(backend_dockerfile_path).expect("backend/Dockerfile should exist");
    assert!(
        be_dockerfile.contains("qa_oracles.py") && be_dockerfile.contains("python3"),
        "backend/Dockerfile must provision Python runtime and qa_oracles.py for Docker QA audits"
    );
}

#[tokio::test]
async fn test_oot_training_champion_promotion_and_append_only_monitoring() {
    use axum::body::Body;
    use axum::http::{Request, StatusCode};
    use credit_risk_backend::api;
    use credit_risk_backend::api::system::AppState;
    use credit_risk_backend::config::AppConfig;
    use credit_risk_backend::db;
    use credit_risk_backend::ml_client::MlClient;
    use serde_json::{json, Value};
    use std::fs;
    use std::sync::Arc;
    use tower::ServiceExt;

    let _ = fs::create_dir_all("data/qa_temp");
    let test_db = format!("data/qa_temp/test_pr2_{}.db", uuid::Uuid::new_v4());
    let db_url = format!("sqlite://{}?mode=rwc", test_db);
    let pool = db::init_pool(&db_url).await.expect("init test pool");

    let mut cfg = AppConfig::load();
    cfg.database_url = db_url.clone();
    let state = Arc::new(AppState {
        pool: pool.clone(),
        config: cfg,
        ml_client: MlClient::new("http://127.0.0.1:19999".to_string()),
        qa_engine: None,
    });

    // 1. Generate 28 synthetic customers via API
    let gen_req = Request::builder()
        .method("POST")
        .uri("/api/generator/generate")
        .header("content-type", "application/json")
        .body(Body::from(
            json!({"profile_type": "small", "customer_count": 28, "random_seed": 77, "name": "OOT-Suite-DS"})
                .to_string(),
        ))
        .unwrap();
    let Ok(gen_resp) = api::build_router(state.clone()).oneshot(gen_req).await;
    assert_eq!(gen_resp.status(), StatusCode::OK);
    let gen_bytes = axum::body::to_bytes(gen_resp.into_body(), 1024 * 1024)
        .await
        .unwrap();
    let gen_json: Value = serde_json::from_slice(&gen_bytes).unwrap();
    let dataset_id = gen_json["dataset"]["id"].as_str().unwrap().to_string();

    // 2. Train XGBoost & verify TEMPORAL_OUT_OF_TIME_M1_4_VS_M5_6
    let train_req = Request::builder()
        .method("POST")
        .uri("/api/models/train")
        .header("content-type", "application/json")
        .body(Body::from(
            json!({"algorithm": "XGBoost", "dataset_id": dataset_id, "random_seed": 42}).to_string(),
        ))
        .unwrap();
    let Ok(train_resp) = api::build_router(state.clone()).oneshot(train_req).await;
    assert_eq!(train_resp.status(), StatusCode::OK);
    let train_bytes = axum::body::to_bytes(train_resp.into_body(), 1024 * 1024)
        .await
        .unwrap();
    let train_json: Value = serde_json::from_slice(&train_bytes).unwrap();
    let xgb_ver_id = train_json["model_version_id"].as_str().unwrap().to_string();
    assert_eq!(
        train_json["split_strategy"].as_str().unwrap(),
        "TEMPORAL_OUT_OF_TIME_M1_4_VS_M5_6"
    );

    // 3. Promote XGBoost as active Champion (requires Model Validator RBAC header)
    let act_req = Request::builder()
        .method("POST")
        .uri(format!("/api/models/{}/activate", xgb_ver_id))
        .header("x-research-role", "Model Validator")
        .body(Body::empty())
        .unwrap();
    let Ok(act_resp) = api::build_router(state.clone()).oneshot(act_req).await;
    assert_eq!(act_resp.status(), StatusCode::OK);
    let champ = api::models::get_active_champion(&pool).await;
    assert_eq!(champ.algorithm, "XGBoost");
    assert_eq!(champ.version_id, xgb_ver_id);

    // 4. Assess a Stable Income customer and verify active Champion is recorded
    let cust_id: (String,) = sqlx::query_as(
        "SELECT id FROM synthetic_customers WHERE dataset_id = ? AND simulation_profile = 'Stable Income' LIMIT 1",
    )
    .bind(&dataset_id)
    .fetch_one(&pool)
    .await
    .unwrap();

    let eval_req = Request::builder()
        .method("POST")
        .uri(format!("/api/assessments/evaluate/{}", cust_id.0))
        .body(Body::empty())
        .unwrap();
    let Ok(eval_resp) = api::build_router(state.clone()).oneshot(eval_req).await;
    assert_eq!(eval_resp.status(), StatusCode::OK);

    // 5. Snapshot pre-shock bank_transactions and verify append-only monitoring
    let pre_txs: Vec<(String, f64, f64)> = sqlx::query_as(
        "SELECT id, amount, running_balance FROM bank_transactions WHERE customer_id = ? ORDER BY id ASC",
    )
    .bind(&cust_id.0)
    .fetch_all(&pool)
    .await
    .unwrap();
    assert!(!pre_txs.is_empty());

    let sim_req = Request::builder()
        .method("POST")
        .uri("/api/monitoring/simulate")
        .header("content-type", "application/json")
        .body(Body::from(
            json!({"customer_id": cust_id.0, "event_type": "INCOME_DROP", "magnitude_pct": 50.0})
                .to_string(),
        ))
        .unwrap();
    let Ok(sim_resp) = api::build_router(state.clone()).oneshot(sim_req).await;
    assert_eq!(sim_resp.status(), StatusCode::OK);
    let sim_bytes = axum::body::to_bytes(sim_resp.into_body(), 1024 * 1024)
        .await
        .unwrap();
    let sim_json: Value = serde_json::from_slice(&sim_bytes).unwrap();
    let pd_delta = sim_json["reassessment"]["pd_delta"].as_f64().unwrap_or(0.0);
    assert!(pd_delta > 0.0, "INCOME_DROP should raise PD cleanly via append-only rolling window, got {}", pd_delta);

    for (tx_id, orig_amt, orig_bal) in &pre_txs {
        let current: (f64, f64) = sqlx::query_as(
            "SELECT amount, running_balance FROM bank_transactions WHERE id = ?",
        )
        .bind(tx_id)
        .fetch_one(&pool)
        .await
        .unwrap();
        assert!((current.0 - orig_amt).abs() < 1e-6, "Pre-shock tx amount was mutated!");
        assert!((current.1 - orig_bal).abs() < 1e-6, "Pre-shock tx balance was mutated!");
    }
    let post_cnt: (i64,) =
        sqlx::query_as("SELECT COUNT(*) FROM bank_transactions WHERE customer_id = ?")
            .bind(&cust_id.0)
            .fetch_one(&pool)
            .await
            .unwrap();
    assert!(post_cnt.0 > pre_txs.len() as i64, "Forward period transactions must be appended");

    // Cleanup artifact if created in offline fallback
    let _ = fs::remove_file(format!("artifacts/xgboost_{}.joblib", xgb_ver_id));
    pool.close().await;
    let _ = fs::remove_file(&test_db);
    let _ = fs::remove_file(format!("{}-wal", test_db));
    let _ = fs::remove_file(format!("{}-shm", test_db));
}

#[tokio::test]
async fn test_ecl_stress_conformal_fairness_and_honest_nlp() {
    use axum::body::Body;
    use axum::http::{Request, StatusCode};
    use credit_risk_backend::api;
    use credit_risk_backend::api::system::AppState;
    use credit_risk_backend::config::AppConfig;
    use credit_risk_backend::db;
    use credit_risk_backend::ml_client::MlClient;
    use serde_json::{json, Value};
    use std::fs;
    use std::sync::Arc;
    use tower::ServiceExt;

    let _ = fs::create_dir_all("data/qa_temp");
    let test_db = format!("data/qa_temp/test_pr3_{}.db", uuid::Uuid::new_v4());
    let db_url = format!("sqlite://{}?mode=rwc", test_db);
    let pool = db::init_pool(&db_url).await.expect("init test pool");

    let mut cfg = AppConfig::load();
    cfg.database_url = db_url.clone();
    let state = Arc::new(AppState {
        pool: pool.clone(),
        config: cfg,
        ml_client: MlClient::new("http://127.0.0.1:19999".to_string()),
        qa_engine: None,
    });

    // Generate 18 customers covering Group_A/B/C
    let gen_req = Request::builder()
        .method("POST")
        .uri("/api/generator/generate")
        .header("content-type", "application/json")
        .body(Body::from(
            json!({"profile_type": "small", "customer_count": 18, "random_seed": 31, "name": "PR3-Quant-DS"})
                .to_string(),
        ))
        .unwrap();
    let Ok(gen_resp) = api::build_router(state.clone()).oneshot(gen_req).await;
    assert_eq!(gen_resp.status(), StatusCode::OK);

    // 1. Check Conformal 90% CI on assessment evaluation
    let cust_id: (String,) = sqlx::query_as("SELECT id FROM synthetic_customers LIMIT 1")
        .fetch_one(&pool)
        .await
        .unwrap();
    let eval_req = Request::builder()
        .method("POST")
        .uri(format!("/api/assessments/evaluate/{}", cust_id.0))
        .body(Body::empty())
        .unwrap();
    let Ok(eval_resp) = api::build_router(state.clone()).oneshot(eval_req).await;
    assert_eq!(eval_resp.status(), StatusCode::OK);
    let eval_bytes = axum::body::to_bytes(eval_resp.into_body(), 1024 * 1024)
        .await
        .unwrap();
    let eval_json: Value = serde_json::from_slice(&eval_bytes).unwrap();
    let pd = eval_json["output"]["probability_of_default"].as_f64().unwrap();
    let low = eval_json["output"]["pd_interval_low"].as_f64().unwrap();
    let high = eval_json["output"]["pd_interval_high"].as_f64().unwrap();
    assert!(low <= pd && pd <= high && high <= 1.0);

    // 2. Check Portfolio Macro Stress & IFRS-9 ECL
    let stress_req = Request::builder()
        .method("POST")
        .uri("/api/monitoring/portfolio-stress")
        .header("content-type", "application/json")
        .body(Body::from(
            json!({"income_shock_pct": 30.0, "expense_inflation_pct": 20.0, "lgd_pct": 45.0, "base_ead_idr": 50000000.0})
                .to_string(),
        ))
        .unwrap();
    let Ok(stress_resp) = api::build_router(state.clone()).oneshot(stress_req).await;
    assert_eq!(stress_resp.status(), StatusCode::OK);
    let stress_bytes = axum::body::to_bytes(stress_resp.into_body(), 1024 * 1024)
        .await
        .unwrap();
    let stress_json: Value = serde_json::from_slice(&stress_bytes).unwrap();
    let base_ecl = stress_json["ifrs9_ecl"]["baseline_ecl_idr"].as_f64().unwrap();
    let stress_ecl = stress_json["ifrs9_ecl"]["stressed_ecl_idr"].as_f64().unwrap();
    assert!(stress_ecl > base_ecl, "Stressed ECL must exceed baseline ECL");

    // 3. Check Honest NLP models (no fake Indo-FinBERT)
    let nlp_req = Request::builder()
        .method("GET")
        .uri("/api/nlp/models")
        .body(Body::empty())
        .unwrap();
    let Ok(nlp_resp) = api::build_router(state.clone()).oneshot(nlp_req).await;
    assert_eq!(nlp_resp.status(), StatusCode::OK);
    let nlp_bytes = axum::body::to_bytes(nlp_resp.into_body(), 1024 * 1024)
        .await
        .unwrap();
    let nlp_txt = String::from_utf8_lossy(&nlp_bytes);
    assert!(!nlp_txt.contains("Indo-FinBERT"));

    // 4. Check Fairness fallback transparency & evaluate-all cohort coverage
    let fair_req = Request::builder()
        .method("GET")
        .uri("/api/fairness/report")
        .body(Body::empty())
        .unwrap();
    let Ok(fair_resp) = api::build_router(state.clone()).oneshot(fair_req).await;
    let fair_bytes = axum::body::to_bytes(fair_resp.into_body(), 1024 * 1024)
        .await
        .unwrap();
    let fair_json: Value = serde_json::from_slice(&fair_bytes).unwrap();
    assert_eq!(fair_json["is_fallback"].as_bool(), Some(true));

    let eval_all_req = Request::builder()
        .method("POST")
        .uri("/api/fairness/evaluate-all")
        .body(Body::empty())
        .unwrap();
    let Ok(eval_all_resp) = api::build_router(state.clone()).oneshot(eval_all_req).await;
    assert_eq!(eval_all_resp.status(), StatusCode::OK);
    let eval_all_bytes = axum::body::to_bytes(eval_all_resp.into_body(), 1024 * 1024)
        .await
        .unwrap();
    let eval_all_json: Value = serde_json::from_slice(&eval_all_bytes).unwrap();
    assert_eq!(eval_all_json["assessed_cohorts_count"].as_u64(), Some(3));
    assert_eq!(eval_all_json["missing_cohorts"].as_array().map(|a| a.len()), Some(0));

    pool.close().await;
    let _ = fs::remove_file(&test_db);
    let _ = fs::remove_file(format!("{}-wal", test_db));
    let _ = fs::remove_file(format!("{}-shm", test_db));
}

#[tokio::test]
async fn test_rbac_governance_and_qa_sse_stream() {
    use axum::body::Body;
    use axum::http::{Request, StatusCode};
    use credit_risk_backend::api;
    use credit_risk_backend::api::system::AppState;
    use credit_risk_backend::config::AppConfig;
    use credit_risk_backend::db;
    use credit_risk_backend::ml_client::MlClient;
    use credit_risk_backend::qa::QaEngine;
    use serde_json::json;
    use std::fs;
    use std::sync::Arc;
    use tower::ServiceExt;

    let _ = fs::create_dir_all("data/qa_temp");
    let test_db = format!("data/qa_temp/test_rbac_{}.db", uuid::Uuid::new_v4());
    let test_qa_db = format!("data/qa_temp/test_rbac_qa_{}.db", uuid::Uuid::new_v4());
    let db_url = format!("sqlite://{}?mode=rwc", test_db);
    let qa_url = format!("sqlite://{}?mode=rwc", test_qa_db);

    let pool = db::init_pool(&db_url).await.expect("init test pool");
    let qa_engine = QaEngine::init(&qa_url, "http://127.0.0.1:19999".to_string())
        .await
        .expect("init qa engine");

    let mut cfg = AppConfig::load();
    cfg.database_url = db_url.clone();
    let state = Arc::new(AppState {
        pool: pool.clone(),
        config: cfg,
        ml_client: MlClient::new("http://127.0.0.1:19999".to_string()),
        qa_engine: Some(qa_engine.clone()),
    });

    // Seed dataset & evaluate one customer
    let gen_req = Request::builder()
        .method("POST")
        .uri("/api/generator/generate")
        .header("content-type", "application/json")
        .body(Body::from(
            json!({"profile_type": "small", "customer_count": 8, "random_seed": 11, "name": "RBAC-DS"})
                .to_string(),
        ))
        .unwrap();
    let Ok(gen_resp) = api::build_router(state.clone()).oneshot(gen_req).await;
    assert_eq!(gen_resp.status(), StatusCode::OK);

    let cust_id: (String,) = sqlx::query_as("SELECT id FROM synthetic_customers LIMIT 1")
        .fetch_one(&pool)
        .await
        .unwrap();
    let eval_req = Request::builder()
        .method("POST")
        .uri(format!("/api/assessments/evaluate/{}", cust_id.0))
        .body(Body::empty())
        .unwrap();
    let Ok(eval_resp) = api::build_router(state.clone()).oneshot(eval_req).await;
    let eval_bytes = axum::body::to_bytes(eval_resp.into_body(), 1024 * 1024)
        .await
        .unwrap();
    let eval_json: serde_json::Value = serde_json::from_slice(&eval_bytes).unwrap();
    let ass_id = eval_json["assessment_id"].as_str().unwrap().to_string();

    // 1. Champion activation: forbidden for Senior Underwriter, allowed for Model Validator
    let forb_act = Request::builder()
        .method("POST")
        .uri("/api/models/XGBoost/activate")
        .header("x-research-role", "Senior Underwriter")
        .body(Body::empty())
        .unwrap();
    let Ok(forb_act_resp) = api::build_router(state.clone()).oneshot(forb_act).await;
    assert_eq!(forb_act_resp.status(), StatusCode::FORBIDDEN);

    let ok_act = Request::builder()
        .method("POST")
        .uri("/api/models/XGBoost/activate")
        .header("x-research-role", "Model Validator")
        .body(Body::empty())
        .unwrap();
    let Ok(ok_act_resp) = api::build_router(state.clone()).oneshot(ok_act).await;
    assert_eq!(ok_act_resp.status(), StatusCode::OK);

    // 2. Assessment OVERRIDE: forbidden for Model Validator, allowed for Senior Underwriter
    let ov_body = json!({
        "reviewer_role": "Senior Risk Underwriter",
        "action": "OVERRIDE",
        "override_decision": "APPROVE_SUPPORTED",
        "justification": "Documented collateral override"
    })
    .to_string();
    let forb_ov = Request::builder()
        .method("POST")
        .uri(format!("/api/assessments/{}/review", ass_id))
        .header("content-type", "application/json")
        .header("x-research-role", "Model Validator")
        .body(Body::from(ov_body.clone()))
        .unwrap();
    let Ok(forb_ov_resp) = api::build_router(state.clone()).oneshot(forb_ov).await;
    assert_eq!(forb_ov_resp.status(), StatusCode::FORBIDDEN);

    let ok_ov = Request::builder()
        .method("POST")
        .uri(format!("/api/assessments/{}/review", ass_id))
        .header("content-type", "application/json")
        .header("x-research-role", "Senior Underwriter")
        .body(Body::from(ov_body))
        .unwrap();
    let Ok(ok_ov_resp) = api::build_router(state.clone()).oneshot(ok_ov).await;
    assert_eq!(ok_ov_resp.status(), StatusCode::OK);

    // 3. QA Remediation approval: forbidden for Senior Underwriter, allowed for QA Auditor
    let rem_body = json!({"action": "APPROVE", "rationale": "Empirical patch verified"}).to_string();
    let forb_rem = Request::builder()
        .method("POST")
        .uri("/api/qa/findings/dummy-finding/remediation")
        .header("content-type", "application/json")
        .header("x-research-role", "Senior Underwriter")
        .body(Body::from(rem_body.clone()))
        .unwrap();
    let Ok(forb_rem_resp) = api::build_router(state.clone()).oneshot(forb_rem).await;
    assert_eq!(forb_rem_resp.status(), StatusCode::FORBIDDEN);

    let ok_rem = Request::builder()
        .method("POST")
        .uri("/api/qa/findings/dummy-finding/remediation")
        .header("content-type", "application/json")
        .header("x-research-role", "QA Auditor")
        .body(Body::from(rem_body))
        .unwrap();
    let Ok(ok_rem_resp) = api::build_router(state.clone()).oneshot(ok_rem).await;
    assert_eq!(ok_rem_resp.status(), StatusCode::OK);

    // 4. QA SSE events endpoint returns 200 text/event-stream
    let sse_req = Request::builder()
        .method("GET")
        .uri("/api/qa/events")
        .body(Body::empty())
        .unwrap();
    let Ok(sse_resp) = api::build_router(state.clone()).oneshot(sse_req).await;
    assert_eq!(sse_resp.status(), StatusCode::OK);
    let ctype = sse_resp
        .headers()
        .get("content-type")
        .and_then(|v| v.to_str().ok())
        .unwrap_or("");
    assert!(ctype.contains("text/event-stream"));

    qa_engine.qa_pool.close().await;
    pool.close().await;
    for f in [&test_db, &test_qa_db] {
        let _ = fs::remove_file(f);
        let _ = fs::remove_file(format!("{}-wal", f));
        let _ = fs::remove_file(format!("{}-shm", f));
    }
}





