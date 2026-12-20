import React, { useCallback, useEffect, useState } from 'react';
import { Sidebar, NavItemKey } from './components/Sidebar';
import { Header } from './components/Header';
import { ErrorBoundary } from './components/ErrorBoundary';
import { CommandPalette } from './components/CommandPalette';
import { ToastProvider } from './components/ToastProvider';
import { OverviewPage } from './pages/OverviewPage';
import { SyntheticLabPage } from './pages/SyntheticLabPage';
import { CustomerExplorerPage } from './pages/CustomerExplorerPage';
import { FeatureEngineeringPage } from './pages/FeatureEngineeringPage';
import { NlpIntelligencePage } from './pages/NlpIntelligencePage';
import { CreditAssessmentPage } from './pages/CreditAssessmentPage';
import { XaiWorkspacePage } from './pages/XaiWorkspacePage';
import { DynamicMonitoringPage } from './pages/DynamicMonitoringPage';
import { ModelLabPage } from './pages/ModelLabPage';
import { ModelComparisonPage } from './pages/ModelComparisonPage';
import { FairnessValidationPage } from './pages/FairnessValidationPage';
import { ExperimentHistoryPage } from './pages/ExperimentHistoryPage';
import { QaAuditDashboardPage } from './pages/QaAuditDashboardPage';
import { SettingsPage } from './pages/SettingsPage';

const NAV_PATHS: Record<NavItemKey, string> = {
  overview: '/overview',
  synthetic_lab: '/synthetic-lab',
  customer_explorer: '/customer-explorer',
  feature_engineering: '/feature-engineering',
  nlp_intelligence: '/nlp',
  credit_assessment: '/credit-assessment',
  xai_workspace: '/xai',
  dynamic_monitoring: '/monitoring',
  model_lab: '/model-lab',
  model_comparison: '/model-comparison',
  fairness_validation: '/fairness',
  experiments: '/experiments',
  qa_audit: '/qa-audit',
  settings: '/settings',
};

const PATH_TO_NAV: Record<string, NavItemKey> = Object.entries(NAV_PATHS).reduce(
  (acc, [key, path]) => {
    acc[path] = key as NavItemKey;
    return acc;
  },
  { '/': 'overview' } as Record<string, NavItemKey>
);

function resolveNavFromLocation(): NavItemKey {
  const clean = window.location.pathname.replace(/\/+$/, '') || '/';
  return PATH_TO_NAV[clean] || 'overview';
}

export const App: React.FC = () => {
  const [currentNav, setCurrentNav] = useState<NavItemKey>(resolveNavFromLocation);
  const [assessmentCustId, setAssessmentCustId] = useState<string>('');
  const [xaiAssessmentId, setXaiAssessmentId] = useState<string>('');
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(false);
  const [mobileNavOpen, setMobileNavOpen] = useState<boolean>(false);
  const [cmdOpen, setCmdOpen] = useState<boolean>(false);

  const navigateTo = useCallback((next: NavItemKey) => {
    setCurrentNav(next);
    const targetPath = NAV_PATHS[next] || '/overview';
    if (window.location.pathname !== targetPath) {
      window.history.pushState({ nav: next }, '', targetPath);
    }
  }, []);

  useEffect(() => {
    const onPopState = () => {
      setCurrentNav(resolveNavFromLocation());
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdOpen((prev) => !prev);
      }
    };
    window.addEventListener('popstate', onPopState);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('popstate', onPopState);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  const titles: Record<NavItemKey, { title: string; subtitle: string }> = {
    overview: {
      title: 'Research Overview',
      subtitle: 'Executive dashboard tracking synthetic portfolios, active model performance, and alerts.',
    },
    synthetic_lab: {
      title: 'Synthetic Data Laboratory',
      subtitle: 'Deterministic generation of academic credit datasets with strict leakage isolation.',
    },
    customer_explorer: {
      title: 'Synthetic Customer Explorer',
      subtitle: 'Deep profile inspection across 8 financial scenarios and longitudinal transaction series.',
    },
    feature_engineering: {
      title: 'Behavioral Feature Engineering',
      subtitle: 'Mathematical dictionary of 12 credit risk signals, profile distributions, and missing-value policies.',
    },
    nlp_intelligence: {
      title: 'Transaction NLP Intelligence',
      subtitle: 'Natural language classification of Indonesian & English banking transaction descriptions.',
    },
    credit_assessment: {
      title: 'Credit Risk Decision Support',
      subtitle: 'Multi-feature PD scoring, Split Conformal 90% CI, risk categorization, and underwriter review.',
    },
    xai_workspace: {
      title: 'Explainable AI (XAI) Workspace',
      subtitle: 'TreeSHAP waterfall attribution, Conformal intervals, and minimum actionable recourse.',
    },
    dynamic_monitoring: {
      title: 'Dynamic Risk Monitoring & Drift',
      subtitle: 'Append-only temporal stress surveillance, IFRS-9 ECL sensitivity, and PSI drift monitoring.',
    },
    model_lab: {
      title: 'Model Research Laboratory',
      subtitle: 'LightGBM, XGBoost, and LogReg training on Temporal OOT splits with Champion governance.',
    },
    model_comparison: {
      title: 'Model Benchmark Comparison',
      subtitle: 'Side-by-side discrimination and calibration trade-off analysis across model families.',
    },
    fairness_validation: {
      title: 'Fairness & Research Validation',
      subtitle: 'Demographic parity and error rate disparity auditing across synthetic research cohorts.',
    },
    experiments: {
      title: 'Experiment & Audit Trail',
      subtitle: 'Immutable record of model training runs, reassessment triggers, and committee overrides.',
    },
    qa_audit: {
      title: 'Autonomous QA & Empirical Audit Center',
      subtitle: 'Independent mathematical oracles, isolated database testing, live SSE progress, and RBAC remediation.',
    },
    settings: {
      title: 'System Settings & Diagnostics',
      subtitle: 'Port allocations, health endpoints, database schema integrity, and research governance.',
    },
  };

  const handleSelectCustomerForAssessment = (customerId: string) => {
    setAssessmentCustId(customerId);
    navigateTo('credit_assessment');
  };

  const handleNavigateToXai = (assessmentId: string) => {
    setXaiAssessmentId(assessmentId);
    navigateTo('xai_workspace');
  };

  return (
    <ErrorBoundary>
      <ToastProvider>
        <div className="flex h-screen w-screen overflow-hidden bg-slate-950 text-slate-100">
        {/* Sidebar */}
        <Sidebar
          currentNav={currentNav}
          onSelectNav={navigateTo}
          collapsed={sidebarCollapsed}
          onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
          mobileOpen={mobileNavOpen}
          onCloseMobile={() => setMobileNavOpen(false)}
        />

        {/* Main Content Area */}
        <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
          {/* Header */}
          <Header
            pageTitle={titles[currentNav].title}
            pageSubtitle={titles[currentNav].subtitle}
            onOpenCommandPalette={() => setCmdOpen(true)}
            onOpenMobileNav={() => setMobileNavOpen(true)}
          />

          {/* Scrollable Page Body */}
          <main className="flex-1 overflow-y-auto p-6 bg-slate-950">
            {currentNav === 'overview' && (
              <OverviewPage onNavigate={navigateTo} />
            )}
            {currentNav === 'synthetic_lab' && <SyntheticLabPage />}
            {currentNav === 'customer_explorer' && (
              <CustomerExplorerPage
                onSelectCustomerForAssessment={handleSelectCustomerForAssessment}
              />
            )}
            {currentNav === 'feature_engineering' && <FeatureEngineeringPage />}
            {currentNav === 'nlp_intelligence' && <NlpIntelligencePage />}
            {currentNav === 'credit_assessment' && (
              <CreditAssessmentPage
                initialCustomerId={assessmentCustId}
                onNavigateToXai={handleNavigateToXai}
              />
            )}
            {currentNav === 'xai_workspace' && (
              <XaiWorkspacePage initialAssessmentId={xaiAssessmentId} />
            )}
            {currentNav === 'dynamic_monitoring' && <DynamicMonitoringPage />}
            {currentNav === 'model_lab' && <ModelLabPage />}
            {currentNav === 'model_comparison' && <ModelComparisonPage />}
            {currentNav === 'fairness_validation' && <FairnessValidationPage />}
            {currentNav === 'experiments' && <ExperimentHistoryPage />}
            {currentNav === 'qa_audit' && <QaAuditDashboardPage />}
            {currentNav === 'settings' && <SettingsPage />}
          </main>
        </div>

        <CommandPalette
          open={cmdOpen}
          onClose={() => setCmdOpen(false)}
          onNavigate={navigateTo}
        />
        </div>
      </ToastProvider>
    </ErrorBoundary>
  );
};
