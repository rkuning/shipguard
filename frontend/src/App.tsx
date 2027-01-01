import { lazy, Suspense, useEffect } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { AppShell } from "@/components/layout/AppShell";
import { LoadingState } from "@/components/ui/state-views";
import { useLanguage } from "@/i18n/LanguageContext";
import { PredictPage } from "@/pages/PredictPage";

// Lazy-load secondary routes so initial / load omits Recharts, dropzone, and table bundles.
const BatchPage = lazy(() =>
  import("@/pages/BatchPage").then((module) => ({ default: module.BatchPage })),
);
const HistoryPage = lazy(() =>
  import("@/pages/HistoryPage").then((module) => ({ default: module.HistoryPage })),
);
const EdaPage = lazy(() =>
  import("@/pages/EdaPage").then((module) => ({ default: module.EdaPage })),
);
const EvaluationPage = lazy(() =>
  import("@/pages/EvaluationPage").then((module) => ({ default: module.EvaluationPage })),
);
const TeamPage = lazy(() =>
  import("@/pages/TeamPage").then((module) => ({ default: module.TeamPage })),
);

export function App() {
  const { t } = useLanguage();
  const location = useLocation();

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [location.pathname]);

  return (
    <AppShell>
      <div key={location.pathname} className="sg-page-enter">
        <Suspense fallback={<LoadingState message={t.common.loading} />}>
          <Routes location={location}>
            <Route path="/" element={<PredictPage />} />
            <Route path="/batch" element={<BatchPage />} />
            <Route path="/history" element={<HistoryPage />} />
            <Route path="/eda" element={<EdaPage />} />
            <Route path="/evaluation" element={<EvaluationPage />} />
            <Route path="/team" element={<TeamPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </div>
    </AppShell>
  );
}
