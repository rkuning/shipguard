import { lazy, Suspense } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { AppShell } from "@/components/layout/AppShell";
import { LoadingState } from "@/components/ui/state-views";
import { useLanguage } from "@/i18n/LanguageContext";
import { BatchPage } from "@/pages/BatchPage";
import { HistoryPage } from "@/pages/HistoryPage";
import { PredictPage } from "@/pages/PredictPage";

// Lazy-load Recharts-heavy analytics views so initial / route stays lightweight.
const EdaPage = lazy(() =>
  import("@/pages/EdaPage").then((module) => ({ default: module.EdaPage })),
);
const EvaluationPage = lazy(() =>
  import("@/pages/EvaluationPage").then((module) => ({ default: module.EvaluationPage })),
);

export function App() {
  const { t } = useLanguage();

  return (
    <AppShell>
      <Suspense fallback={<LoadingState message={t.common.loading} />}>
        <Routes>
          <Route path="/" element={<PredictPage />} />
          <Route path="/batch" element={<BatchPage />} />
          <Route path="/history" element={<HistoryPage />} />
          <Route path="/eda" element={<EdaPage />} />
          <Route path="/evaluation" element={<EvaluationPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </AppShell>
  );
}
